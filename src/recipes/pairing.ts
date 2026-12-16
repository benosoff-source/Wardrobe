/**
 * Deterministic wine pairing. No model and no network call.
 *
 * A dish profile is read from the title, categories, tags and ingredients:
 * the main protein, how rich it is, chilli heat, acidity (tomato in
 * particular), sweetness, the cooking method, and a cuisine when the
 * recipe names one. A bottle is read from the cellar fields that exist
 * today: colour, grape, and, when the file has them, region, style,
 * sweetness and body. Body is filled from the grape and appellation
 * tables below when the bottle does not say.
 *
 * The score is the usual table service:
 * match the weight of the wine to the weight of the dish,
 * put acid with acid, tannin with fat and red meat,
 * put sweetness with pudding or with chilli,
 * and give a regional wine a nudge when the dish has a cuisine.
 * A tannic red is pushed off delicate fish and off hot food.
 *
 * A bottle has to clear a fixed bar, and only bottles with stock above
 * zero are candidates. Anything weaker is dropped and the section shows
 * the ideal style instead of a poor match.
 *
 * A `winePairing` block lists up to three bottles. `options` is the
 * current shape: each entry has a cellar id, a price tier and its own
 * note. The older `wineIds` list is still read when `options` is absent.
 * Missing ids and empty bottles are skipped. The rules fill any gap, and
 * decide the whole list when nothing written is in stock. Tiers follow
 * the bottle price: under £20 everyday, £20 to £40 mid, £40 and over special.
 */

import { isIngredientHeading } from "../life/measure";
import { partyMenu } from "../life/menu";
import type { PairingRole, Party, Recipe, WineClash, WineSide, WineTier } from "../life/types";
import { priceLabel, type Wine, type WineColour } from "../wine/cellar";

export type Protein =
  | "red-meat"
  | "game"
  | "poultry"
  | "pork"
  | "oily-fish"
  | "white-fish"
  | "shellfish"
  | "veg"
  | "cheese"
  | "dessert";

export type CookMethod = "raw" | "smoke" | "steam" | "poach" | "fry" | "braise" | "grill" | "roast" | "bake" | "unknown";

export type DishProfile = {
  protein: Protein;
  /** Feathered game is medium. Venison and boar are full. */
  gameWeight: "full" | "medium";
  richness: number;
  spice: number;
  acidity: number;
  sweetness: number;
  tomato: boolean;
  method: CookMethod;
  cuisine: string | null;
  blueCheese: boolean;
  chocolate: boolean;
};

export type PairingWine = {
  id: string;
  name: string;
  tier: WineTier | "";
  /** "Everyday · £12", or whichever of those is known. */
  tierLabel: string;
  note: string;
  /** A side or sauce made this bottle a poor match. It is shown after the others. */
  demoted?: boolean;
};

export type Pairing = {
  wines: PairingWine[];
  /** A written style, or the ideal line when no bottle is shown. */
  style: string;
};

/** Red, and white (including rosé, sparkling and orange), for one dish or one meal. */
export type ColourPairings = {
  prefer: WineSide;
  red: Pairing;
  white: Pairing;
};

export type PartyWine = {
  course: string;
  /** One red and one white for a named course. Null when the course has nothing to pour. */
  pairing: ColourPairings | null;
  /** One entry per dish when the menu has no course names, in menu order. */
  byDish: ColourPairings[] | null;
};

type Body = "light" | "medium" | "full";
type Sweetness = "dry" | "off-dry" | "medium" | "sweet";

type Traits = {
  colour: WineColour | null;
  body: Body;
  sweetness: Sweetness;
  tannin: number;
  acid: number;
  oak: boolean;
  aromatic: boolean;
  sparkling: boolean;
  /** italy, france, spain, germany, portugal, greece, usa, australia, new-zealand, argentina, or null. */
  family: string | null;
  grapes: string[];
  regionLabel: string;
};

const MIN_SCORE = 40;
const DEFAULT_LIMIT = 3;

/** Courses that only show a bottle when one actually fits. A style line on the greens is noise next to the main. */
const QUIET_COURSES = new Set(["Side", "Sauce", "Baking"]);

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}

function clamp(value: number, max = 3): number {
  return Math.max(0, Math.min(max, value));
}

type ProteinRule = {
  protein: Protein;
  re: RegExp;
  game?: "full" | "medium";
  /** A small amount in the ingredient list does not make the dish. */
  garnish?: boolean;
};

const PROTEIN_RULES: ProteinRule[] = [
  { protein: "red-meat", re: /\b(beef|steaks?|ribeye|rib eye|sirloin|brisket|oxtail|short ribs?|lamb|mutton|veal|burger|meatballs?|bolognese|cottage pie|shepherds pie|chilli con carne|chili con carne)\b/ },
  { protein: "game", re: /\b(venison|wild boar|boar|hare)\b/, game: "full" },
  { protein: "game", re: /\b(pheasant|partridge|grouse|pigeon|squab|woodcock)\b/, game: "medium" },
  { protein: "game", re: /\bducks?\b(?!\s+eggs?\b)/, game: "medium" },
  { protein: "poultry", re: /\b(chicken|turkey|poussin|guinea fowl|quail|goose)\b/ },
  { protein: "pork", re: /\b(pork|sausages?|guanciale|chorizo|salami|lardons?|bacon|pancetta|prosciutto|ham)\b/ },
  { protein: "shellfish", re: /\b(prawns?|shrimps?|lobster|crab|mussels?|clams?|oysters?|scallops?|langoustines?|squid|calamari|octopus)\b/ },
  { protein: "oily-fish", re: /\b(salmon|tuna|mackerel|sardines?|trout|herring|swordfish)\b/ },
  { protein: "oily-fish", re: /\banchov(?:y|ies)\b/, garnish: true },
  { protein: "white-fish", re: /\b(cod|haddock|hake|pollock|coley|plaice|sole|sea bass|seabass|halibut|monkfish|turbot|whiting|tilapia|sea bream|bream)\b/ },
  { protein: "white-fish", re: /\bfish\b(?!\s+sauce\b)/ },
];

const METHODS: Array<{ id: CookMethod; re: RegExp }> = [
  { id: "raw", re: /\b(raw|crudo|tartare|ceviche|carpaccio|sashimi)\b/ },
  { id: "smoke", re: /\b(smoked|smoking)\b/ },
  { id: "steam", re: /\b(steamed|steaming|steam)\b/ },
  { id: "poach", re: /\b(poached|poaching|poach)\b/ },
  { id: "fry", re: /\b(deep fried|fried|pan fried|sauteed|saute|tempura|katsu|schnitzel|fish and chips)\b/ },
  { id: "braise", re: /\b(braised|braising|braise|stewed|stew|casserole|daube|ragu|tagine|cassoulet)\b/ },
  { id: "grill", re: /\b(grilled|grilling|grill|barbecue|barbeque|bbq|charred)\b/ },
  { id: "roast", re: /\b(roasted|roasting|roast)\b/ },
  { id: "bake", re: /\b(baked|baking|bake|gratin)\b/ },
];

const CUISINES: Array<{ id: string; re: RegExp }> = [
  { id: "thai", re: /\b(thai|green curry|red curry|pad thai|lemongrass|galangal)\b/ },
  { id: "chinese", re: /\b(chinese|szechuan|sichuan|kung pao|chow mein|hoisin|five spice|cantonese)\b/ },
  { id: "japanese", re: /\b(japanese|teriyaki|miso|ramen|sushi|sashimi|tonkatsu|katsu|dashi|ponzu)\b/ },
  { id: "mexican", re: /\b(mexican|tacos?|enchilada|chipotle|fajita|quesadilla|guacamole)\b/ },
  { id: "indian", re: /\b(indian|curry|masala|tandoori|tikka|korma|biryani|dal|dhal|garam|paneer)\b/ },
  { id: "middle-eastern", re: /\b(middle eastern|levantine|zaatar|tahini|sumac|shawarma|tagine|falafel|hummus)\b/ },
  { id: "greek", re: /\b(greek|greece|feta|souvlaki|moussaka|halloumi|tzatziki)\b/ },
  { id: "spanish", re: /\b(spanish|spain|paella|tapas|patatas bravas|gazpacho|manchego|romesco)\b/ },
  { id: "italian", re: /\b(italian|italy|pasta|risotto|lasagna|lasagne|bolognese|carbonara|pesto|parmesan|parmigiano|gnocchi|ossobuco|osso buco|marsala|mozzarella|pizza|polenta|tiramisu|panna cotta|ragu|tagliatelle|spaghetti|penne|rigatoni|fettuccine|linguine|ravioli)\b/ },
  { id: "french", re: /\b(french|france|coq au vin|boeuf bourguignon|bourguignon|cassoulet|ratatouille|confit|gratin|dijon|tarragon|bouillabaisse|nicoise|beurre|creme brulee)\b/ },
  { id: "german", re: /\b(german|schnitzel|sauerkraut|bratwurst|spatzle)\b/ },
  { id: "british", re: /\b(sunday roast|yorkshire|shepherds pie|cottage pie|toad in the hole|fish and chips|bangers and mash)\b/ },
];

/** When two cuisines tie, the more specific kitchen wins. Thai green curry is Thai, not a generic curry. */
const CUISINE_PREFERENCE = ["thai", "chinese", "japanese", "mexican", "indian", "middle-eastern", "greek", "spanish", "italian", "french", "german", "british"];

const CUISINE_FAMILIES: Record<string, string[]> = {
  italian: ["italy"],
  french: ["france"],
  spanish: ["spain"],
  german: ["germany"],
  portuguese: ["portugal"],
  greek: ["greece"],
};

/** Fruity reds that can stand a bit of chilli. Nebbiolo and Cabernet cannot. */
const CHILLI_OK = new Set(["grenache", "malbec", "zinfandel", "gamay", "syrah", "merlot", "pinot noir", "barbera"]);

type GrapeFact = {
  body: Body;
  tannin: number;
  acid: number;
  colour: "red" | "white";
  aromatic?: boolean;
  sparkling?: boolean;
  family?: string;
};

/** Body, tannin and acid when the bottle does not say, and the region does not define them. */
const GRAPES: Record<string, GrapeFact> = {
  nebbiolo: { body: "full", tannin: 3, acid: 3, colour: "red", family: "italy" },
  "cabernet sauvignon": { body: "full", tannin: 3, acid: 2, colour: "red" },
  "petite sirah": { body: "full", tannin: 3, acid: 2, colour: "red" },
  tannat: { body: "full", tannin: 3, acid: 2, colour: "red" },
  syrah: { body: "full", tannin: 2, acid: 2, colour: "red" },
  malbec: { body: "full", tannin: 2, acid: 2, colour: "red" },
  mourvedre: { body: "full", tannin: 2, acid: 1, colour: "red" },
  zinfandel: { body: "full", tannin: 2, acid: 1, colour: "red" },
  "touriga nacional": { body: "full", tannin: 2, acid: 2, colour: "red", family: "portugal" },
  sangiovese: { body: "medium", tannin: 2, acid: 3, colour: "red", family: "italy" },
  tempranillo: { body: "medium", tannin: 2, acid: 2, colour: "red", family: "spain" },
  merlot: { body: "medium", tannin: 2, acid: 1, colour: "red" },
  "cabernet franc": { body: "medium", tannin: 2, acid: 2, colour: "red" },
  "pinot noir": { body: "medium", tannin: 1, acid: 3, colour: "red" },
  barbera: { body: "medium", tannin: 1, acid: 3, colour: "red", family: "italy" },
  grenache: { body: "medium", tannin: 1, acid: 2, colour: "red" },
  dolcetto: { body: "medium", tannin: 1, acid: 2, colour: "red", family: "italy" },
  "nerello mascalese": { body: "medium", tannin: 1, acid: 3, colour: "red", family: "italy" },
  gamay: { body: "light", tannin: 1, acid: 2, colour: "red", family: "france" },
  chardonnay: { body: "medium", tannin: 0, acid: 2, colour: "white" },
  viognier: { body: "full", tannin: 0, acid: 1, colour: "white", aromatic: true },
  marsanne: { body: "full", tannin: 0, acid: 1, colour: "white" },
  roussanne: { body: "full", tannin: 0, acid: 2, colour: "white" },
  "chenin blanc": { body: "medium", tannin: 0, acid: 3, colour: "white" },
  "pinot gris": { body: "medium", tannin: 0, acid: 2, colour: "white", aromatic: true },
  gewurztraminer: { body: "medium", tannin: 0, acid: 1, colour: "white", aromatic: true },
  riesling: { body: "light", tannin: 0, acid: 3, colour: "white", aromatic: true },
  "sauvignon blanc": { body: "light", tannin: 0, acid: 3, colour: "white", aromatic: true },
  muscadet: { body: "light", tannin: 0, acid: 3, colour: "white", family: "france" },
  albarino: { body: "light", tannin: 0, acid: 3, colour: "white", family: "spain" },
  "pinot grigio": { body: "light", tannin: 0, acid: 2, colour: "white", family: "italy" },
  "gruner veltliner": { body: "light", tannin: 0, acid: 3, colour: "white" },
  assyrtiko: { body: "light", tannin: 0, acid: 3, colour: "white", family: "greece" },
  vermentino: { body: "light", tannin: 0, acid: 2, colour: "white", family: "italy" },
  garganega: { body: "light", tannin: 0, acid: 2, colour: "white", family: "italy" },
  muscat: { body: "light", tannin: 0, acid: 2, colour: "white", aromatic: true },
  palomino: { body: "light", tannin: 0, acid: 2, colour: "white", family: "spain" },
  "pedro ximenez": { body: "full", tannin: 0, acid: 1, colour: "white", family: "spain" },
  prosecco: { body: "light", tannin: 0, acid: 2, colour: "white", sparkling: true, family: "italy" },
};

const GRAPE_PHRASES: Array<{ phrase: string; id: string }> = [
  { phrase: "cabernet sauvignon", id: "cabernet sauvignon" },
  { phrase: "cabernet franc", id: "cabernet franc" },
  { phrase: "sauvignon blanc", id: "sauvignon blanc" },
  { phrase: "pinot grigio", id: "pinot grigio" },
  { phrase: "pinot gris", id: "pinot gris" },
  { phrase: "pinot noir", id: "pinot noir" },
  { phrase: "pinot nero", id: "pinot noir" },
  { phrase: "chenin blanc", id: "chenin blanc" },
  { phrase: "gewurztraminer", id: "gewurztraminer" },
  { phrase: "gruner veltliner", id: "gruner veltliner" },
  { phrase: "melon de bourgogne", id: "muscadet" },
  { phrase: "pedro ximenez", id: "pedro ximenez" },
  { phrase: "nerello mascalese", id: "nerello mascalese" },
  { phrase: "touriga nacional", id: "touriga nacional" },
  { phrase: "petite sirah", id: "petite sirah" },
  { phrase: "cabernet", id: "cabernet sauvignon" },
  { phrase: "shiraz", id: "syrah" },
  { phrase: "syrah", id: "syrah" },
  { phrase: "nebbiolo", id: "nebbiolo" },
  { phrase: "sangiovese", id: "sangiovese" },
  { phrase: "tempranillo", id: "tempranillo" },
  { phrase: "mourvedre", id: "mourvedre" },
  { phrase: "monastrell", id: "mourvedre" },
  { phrase: "malbec", id: "malbec" },
  { phrase: "merlot", id: "merlot" },
  { phrase: "zinfandel", id: "zinfandel" },
  { phrase: "primitivo", id: "zinfandel" },
  { phrase: "pinot noir", id: "pinot noir" },
  { phrase: "gamay", id: "gamay" },
  { phrase: "barbera", id: "barbera" },
  { phrase: "dolcetto", id: "dolcetto" },
  { phrase: "grenache", id: "grenache" },
  { phrase: "garnacha", id: "grenache" },
  { phrase: "chardonnay", id: "chardonnay" },
  { phrase: "viognier", id: "viognier" },
  { phrase: "marsanne", id: "marsanne" },
  { phrase: "roussanne", id: "roussanne" },
  { phrase: "riesling", id: "riesling" },
  { phrase: "chenin", id: "chenin blanc" },
  { phrase: "muscadet", id: "muscadet" },
  { phrase: "albarino", id: "albarino" },
  { phrase: "sauvignon", id: "sauvignon blanc" },
  { phrase: "gruner", id: "gruner veltliner" },
  { phrase: "assyrtiko", id: "assyrtiko" },
  { phrase: "vermentino", id: "vermentino" },
  { phrase: "garganega", id: "garganega" },
  { phrase: "gewurz", id: "gewurztraminer" },
  { phrase: "muscat", id: "muscat" },
  { phrase: "moscato", id: "muscat" },
  { phrase: "palomino", id: "palomino" },
  { phrase: "glera", id: "prosecco" },
  { phrase: "prosecco", id: "prosecco" },
  { phrase: "tannat", id: "tannat" },
  { phrase: "touriga", id: "touriga nacional" },
];

type Tone = {
  body?: Body;
  tannin?: number;
  acid?: number;
  oak?: boolean;
  aromatic?: boolean;
  sparkling?: boolean;
  sweetness?: Sweetness;
};

type RegionFact = {
  key: string;
  /** Higher wins when two names occur together. Crozes-Hermitage contains the word Hermitage. */
  rank: number;
  family: string;
  /**
   * A classic appellation replaces the grape's body and tannin.
   * A broad region (Napa, Barossa) only fills the gaps and sets the family.
   */
  defines: boolean;
  tone: Tone;
  red?: Tone;
  white?: Tone;
  aliases: Array<{ phrase: string; label: string }>;
};

const REGIONS: RegionFact[] = [
  fact("barolo", 8, "italy", true, { body: "full", tannin: 3, acid: 3 }, [["barolo", "Barolo"], ["barbaresco", "Barbaresco"]]),
  fact("brunello", 8, "italy", true, { body: "full", tannin: 3, acid: 2 }, [["brunello", "Brunello"], ["brunello di montalcino", "Brunello"]]),
  fact("amarone", 9, "italy", true, { body: "full", tannin: 2, acid: 1 }, [["amarone", "Amarone"]]),
  fact("valpolicella", 4, "italy", true, { body: "medium", tannin: 1, acid: 2 }, [["valpolicella", "Valpolicella"]]),
  fact("chianti", 5, "italy", true, { body: "medium", tannin: 2, acid: 3 }, [
    ["chianti classico", "Chianti Classico"],
    ["chianti", "Chianti"],
  ]),
  fact("barbera", 5, "italy", true, { body: "medium", tannin: 1, acid: 3 }, [
    ["barbera d asti", "Barbera d'Asti"],
    ["barbera d alba", "Barbera d'Alba"],
  ]),
  fact("etna", 5, "italy", true, { body: "medium", tannin: 1, acid: 3 }, [["etna", "Etna"]]),
  fact("bolgheri", 5, "italy", true, { body: "full", tannin: 2, acid: 2 }, [["bolgheri", "Bolgheri"]]),
  fact("prosecco", 5, "italy", true, { body: "light", acid: 2, sparkling: true, sweetness: "dry" }, [["prosecco", "Prosecco"]]),
  fact("soave", 4, "italy", true, { body: "light", acid: 2 }, [["soave", "Soave"]]),
  fact("chablis", 8, "france", true, { body: "light", acid: 3, oak: false }, [["chablis", "Chablis"]]),
  fact("white-burgundy", 7, "france", true, { body: "full", acid: 2, oak: true }, [
    ["meursault", "Meursault"],
    ["puligny montrachet", "Puligny-Montrachet"],
    ["chassagne montrachet", "Chassagne-Montrachet"],
    ["montrachet", "Montrachet"],
  ]),
  fact("red-burgundy", 6, "france", true, { body: "medium", tannin: 1, acid: 3 }, [
    ["gevrey chambertin", "Gevrey-Chambertin"],
    ["nuits saint georges", "Nuits-Saint-Georges"],
    ["vosne romanee", "Vosne-Romanée"],
    ["pommard", "Pommard"],
    ["volnay", "Volnay"],
  ]),
  fact("burgundy", 3, "france", true, {}, [["burgundy", "Burgundy"], ["bourgogne", "Burgundy"]], { body: "medium", tannin: 1, acid: 3 }, { body: "full", acid: 2, oak: true }),
  fact("left-bank", 7, "france", true, { body: "full", tannin: 3, acid: 2 }, [
    ["pauillac", "Pauillac"],
    ["margaux", "Margaux"],
    ["st julien", "St-Julien"],
    ["saint julien", "St-Julien"],
    ["st estephe", "St-Estèphe"],
    ["saint estephe", "St-Estèphe"],
  ]),
  fact("right-bank", 7, "france", true, { body: "full", tannin: 2, acid: 2 }, [
    ["st emilion", "St-Émilion"],
    ["saint emilion", "St-Émilion"],
    ["pomerol", "Pomerol"],
  ]),
  fact("haut-medoc", 6, "france", true, { body: "full", tannin: 3, acid: 2 }, [["haut medoc", "Haut-Médoc"]]),
  fact("medoc", 5, "france", true, { body: "full", tannin: 3, acid: 2 }, [["medoc", "Médoc"]]),
  fact("bordeaux", 4, "france", true, {}, [["bordeaux", "Bordeaux"], ["claret", "Bordeaux"]], { body: "full", tannin: 3, acid: 2 }, { body: "medium", acid: 2 }),
  fact("beaujolais-cru", 5, "france", true, { body: "medium", tannin: 1, acid: 2 }, [
    ["moulin a vent", "Moulin-à-Vent"],
    ["morgon", "Morgon"],
  ]),
  fact("beaujolais", 4, "france", true, { body: "light", tannin: 1, acid: 2 }, [
    ["beaujolais", "Beaujolais"],
    ["fleurie", "Fleurie"],
    ["brouilly", "Brouilly"],
  ]),
  fact("crozes", 8, "france", true, { body: "medium", tannin: 2, acid: 2 }, [["crozes hermitage", "Crozes-Hermitage"]]),
  fact("northern-rhone", 7, "france", true, { body: "full", tannin: 2, acid: 2 }, [
    ["hermitage", "Hermitage"],
    ["cote rotie", "Côte-Rôtie"],
    ["cornas", "Cornas"],
  ]),
  fact("southern-rhone", 6, "france", true, { body: "full", tannin: 2, acid: 2 }, [
    ["chateauneuf du pape", "Châteauneuf-du-Pape"],
    ["chateauneuf", "Châteauneuf-du-Pape"],
    ["gigondas", "Gigondas"],
  ]),
  fact("cotes-du-rhone", 3, "france", true, { body: "medium", tannin: 1, acid: 2 }, [["cotes du rhone", "Côtes du Rhône"]]),
  fact("sancerre", 6, "france", true, { body: "light", acid: 3, aromatic: true }, [
    ["sancerre", "Sancerre"],
    ["pouilly fume", "Pouilly-Fumé"],
  ]),
  fact("muscadet", 6, "france", true, { body: "light", acid: 3 }, [["muscadet", "Muscadet"]]),
  fact("vouvray", 5, "france", true, { body: "medium", acid: 3, sweetness: "off-dry" }, [["vouvray", "Vouvray"]]),
  fact("champagne", 7, "france", true, { body: "light", acid: 3, sparkling: true, sweetness: "dry" }, [["champagne", "Champagne"]]),
  fact("alsace", 4, "france", false, { aromatic: true, acid: 3 }, [["alsace", "Alsace"]]),
  fact("sauternes", 8, "france", true, { body: "full", sweetness: "sweet", acid: 2 }, [
    ["sauternes", "Sauternes"],
    ["barsac", "Barsac"],
  ]),
  fact("mosel", 5, "germany", true, { body: "light", acid: 3, sweetness: "off-dry", aromatic: true }, [
    ["mosel", "Mosel"],
    ["moselle", "Mosel"],
  ]),
  fact("rioja", 5, "spain", true, { body: "medium", tannin: 2, acid: 2, oak: true }, [["rioja", "Rioja"]]),
  fact("ribera", 6, "spain", true, { body: "full", tannin: 2, acid: 2 }, [
    ["ribera del duero", "Ribera del Duero"],
    ["priorat", "Priorat"],
    ["priorato", "Priorat"],
    ["toro", "Toro"],
  ]),
  fact("rias-baixas", 6, "spain", true, { body: "light", acid: 3 }, [
    ["rias baixas", "Rías Baixas"],
    ["rueda", "Rueda"],
  ]),
  fact("cava", 5, "spain", true, { body: "light", acid: 3, sparkling: true, sweetness: "dry" }, [["cava", "Cava"]]),
  fact("jerez", 4, "spain", true, { body: "light", acid: 2 }, [["jerez", "Jerez"]]),
  fact("vinho-verde", 5, "portugal", true, { body: "light", acid: 3 }, [["vinho verde", "Vinho Verde"]]),
  fact("douro", 5, "portugal", true, { body: "full", tannin: 2, acid: 2 }, [["douro", "Douro"]]),
  fact("port", 8, "portugal", true, { body: "full", tannin: 2, sweetness: "sweet" }, [
    ["vintage port", "Port"],
    ["porto", "Port"],
    ["port", "Port"],
  ]),
  fact("santorini", 5, "greece", true, { body: "light", acid: 3 }, [["santorini", "Santorini"]]),
  fact("napa", 3, "usa", false, {}, [["napa", "Napa"]], { body: "full", tannin: 3, acid: 2 }),
  fact("barossa", 3, "australia", false, {}, [["barossa", "Barossa"]], { body: "full", tannin: 2, acid: 2 }),
  fact("mendoza", 3, "argentina", false, {}, [["mendoza", "Mendoza"]], { body: "full", tannin: 2, acid: 2 }),
  fact("marlborough", 3, "new-zealand", false, { aromatic: true, acid: 3 }, [["marlborough", "Marlborough"]], undefined, { body: "light", acid: 3, aromatic: true }),
];

function fact(
  key: string,
  rank: number,
  family: string,
  defines: boolean,
  tone: Tone,
  aliases: Array<[string, string]>,
  red?: Tone,
  white?: Tone,
): RegionFact {
  return {
    key,
    rank,
    family,
    defines,
    tone,
    red,
    white,
    aliases: aliases.map(([phrase, label]) => ({ phrase, label })),
  };
}

function matchPhrases(text: string, phrases: Array<{ phrase: string; id: string }>): string[] {
  const found: string[] = [];
  let rest = ` ${text} `;
  const ordered = [...phrases].sort((a, b) => b.phrase.length - a.phrase.length);
  for (const entry of ordered) {
    const needle = ` ${entry.phrase} `;
    if (!rest.includes(needle)) continue;
    found.push(entry.id);
    rest = rest.split(needle).join(" ");
  }
  return [...new Set(found)];
}

function findRegion(text: string): { fact: RegionFact; label: string } | null {
  let best: { fact: RegionFact; label: string; rank: number; length: number } | null = null;
  for (const region of REGIONS) {
    for (const alias of region.aliases) {
      if (!hasPhrase(text, alias.phrase)) continue;
      const length = alias.phrase.length;
      if (!best || region.rank > best.rank || (region.rank === best.rank && length > best.length)) {
        best = { fact: region, label: alias.label, rank: region.rank, length };
      }
    }
  }
  return best ? { fact: best.fact, label: best.label } : null;
}

function bodyWord(text: string): Body | null {
  if (/\bfull\b/.test(text)) return "full";
  if (/\b(medium|mid)\b/.test(text)) return "medium";
  if (/\blight\b/.test(text)) return "light";
  return null;
}

function sweetnessWord(text: string): Sweetness | null {
  if (!text) return null;
  if (/\b(extra brut|brut nature|bone dry)\b/.test(text)) return "dry";
  if (/\bextra dry\b/.test(text)) return "off-dry";
  if (/\b(off dry|semi dry|medium dry|demi sec|feinherb|kabinett|spatlese)\b/.test(text)) return "off-dry";
  if (/\b(beerenauslese|trockenbeerenauslese|eiswein|ice wine|sauternes|barsac|tokaji|tokay|pedro ximenez|cream sherry|vintage port|late harvest|vendange tardive|banyuls|maury|moscato|ruby port|tawny)\b/.test(text)) {
    return "sweet";
  }
  if (/\b(port|porto|madeira)\b/.test(text)) return "sweet";
  if (/\b(fino|manzanilla|amontillado)\b/.test(text)) return "dry";
  if (/\bauslese\b/.test(text)) return "medium";
  if (/\b(sweet|luscious|dessert|doux|dolce)\b/.test(text)) return "sweet";
  if (/\bmedium\b/.test(text)) return "medium";
  if (/\b(dry|brut|trocken|secco)\b/.test(text)) return "dry";
  return null;
}

function toneFor(region: RegionFact, colour: WineColour | null): Tone {
  const side = colour === "red" ? region.red : colour === "white" || colour === "sparkling" ? region.white : undefined;
  return { ...region.tone, ...side };
}

function traitsOf(wine: Wine): Traits {
  const grapeText = fold([wine.grape, wine.grapeDetail, wine.name].filter(Boolean).join(" "));
  const regionText = fold([wine.region, wine.name, wine.producer, wine.style].filter(Boolean).join(" "));
  const styleText = fold(wine.style);
  const nameText = fold([wine.name, wine.region, wine.style].filter(Boolean).join(" "));
  const grapes = matchPhrases(grapeText, GRAPE_PHRASES);
  const region = findRegion(regionText);

  let colour = wine.colour;
  const grapeSparkling = grapes.some((id) => GRAPES[id]?.sparkling);
  let sparkling =
    colour === "sparkling" ||
    grapeSparkling ||
    /\b(champagne|cava|prosecco|cremant|pet nat|sekt|sparkling)\b/.test(nameText);
  if (!colour && sparkling) colour = "sparkling";
  if (!colour && grapes.some((id) => GRAPES[id]?.colour === "red")) colour = "red";
  if (!colour && grapes.some((id) => GRAPES[id]?.colour === "white")) colour = "white";

  let body: Body = colour === "red" || colour === "dessert" ? "medium" : "light";
  let tannin = colour === "red" ? 2 : colour === "orange" ? 1 : 0;
  let acid = 2;
  let oak = false;
  let aromatic = false;
  let family: string | null = null;

  if (grapes.length) {
    const fullest = grapes.reduce<Body>((current, id) => {
      const next = GRAPES[id]?.body ?? "medium";
      return bodyRank(next) > bodyRank(current) ? next : current;
    }, "light");
    body = fullest;
    tannin = Math.max(...grapes.map((id) => GRAPES[id]?.tannin ?? 0));
    acid = Math.max(...grapes.map((id) => GRAPES[id]?.acid ?? 2));
    aromatic = grapes.some((id) => GRAPES[id]?.aromatic);
    family = grapes.map((id) => GRAPES[id]?.family).find(Boolean) ?? null;
  }

  let regionSweetness: Sweetness | null = null;
  if (region) {
    family = region.fact.family;
    const tone = toneFor(region.fact, colour);
    sparkling = sparkling || Boolean(tone.sparkling);
    const applyStructure = region.fact.defines || grapes.length === 0;
    if (applyStructure) {
      if (tone.body) body = tone.body;
      if (tone.tannin !== undefined) tannin = tone.tannin;
      if (tone.acid !== undefined) acid = tone.acid;
      if (tone.oak !== undefined) oak = tone.oak;
    } else {
      if (tone.oak) oak = true;
      if (tone.acid !== undefined) acid = Math.max(acid, tone.acid);
    }
    if (tone.aromatic) aromatic = true;
    if (tone.sweetness) regionSweetness = tone.sweetness;
  }

  const explicitBody = bodyWord(fold(wine.body)) ?? (wine.body.trim() ? null : bodyWord(styleText));
  if (explicitBody) body = explicitBody;

  if (/\b(unoaked|unwooded|stainless|no oak)\b/.test(`${styleText} ${fold(wine.name)}`)) oak = false;
  else if (/\b(oaked|oak|barrique|barrel|reserva|crianza)\b/.test(`${styleText} ${fold(wine.name)}`)) oak = true;
  if (region?.fact.key === "chablis" && !/\b(oaked|oak|barrique|barrel)\b/.test(styleText)) oak = false;
  if (/\bjoven\b/.test(fold(wine.name))) oak = false;
  if (oak && grapes.includes("chardonnay") && region?.fact.key !== "chablis" && body === "medium") body = "full";
  if (/\b(crisp|racy|high acid)\b/.test(styleText)) acid = clamp(acid + 1);
  if (/\b(aromatic|floral|perfumed)\b/.test(styleText)) aromatic = true;

  const explicitSweet = sweetnessWord(fold(wine.sweetness)) ?? sweetnessWord(styleText) ?? sweetnessWord(nameText);
  let sweetness: Sweetness = explicitSweet ?? regionSweetness ?? "dry";
  if (!explicitSweet && !regionSweetness && (colour === "dessert" || wine.colour === "dessert")) sweetness = "sweet";
  if (explicitSweet) sweetness = explicitSweet;

  if (sparkling && colour !== "red" && colour !== "rosé" && colour !== "orange" && colour !== "dessert") colour = colour ?? "sparkling";
  if (colour !== "red" && colour !== "orange") tannin = 0;
  if (colour === "orange") tannin = clamp(Math.max(tannin, 1), 2);
  if (colour === "sparkling" || sparkling) {
    if (body === "full" && sweetness !== "sweet") body = "medium";
  }

  return {
    colour: sparkling && colour !== "red" && colour !== "rosé" && colour !== "orange" && colour !== "dessert" ? "sparkling" : colour,
    body,
    sweetness,
    tannin,
    acid,
    oak,
    aromatic,
    sparkling: sparkling || colour === "sparkling",
    family,
    grapes,
    regionLabel: wine.region.trim() ? "" : region?.label ?? "",
  };
}

function bodyRank(body: Body): number {
  if (body === "full") return 2;
  if (body === "medium") return 1;
  return 0;
}

function ingredientLines(recipe: Recipe): string[] {
  return recipe.ingredients
    .filter((item) => item.item.trim() && !isIngredientHeading(item) && !/\b(stock|broth|bouillon)\b/i.test(item.item))
    .map((item) => fold(item.item));
}

function bestProtein(title: string, tags: string, ingredients: string[]): { protein: Protein; score: number; game: "full" | "medium" | null } {
  const scores = new Map<Protein, { score: number; game: "full" | "medium" | null }>();
  const add = (protein: Protein, points: number, game: "full" | "medium" | null) => {
    const current = scores.get(protein) ?? { score: 0, game: null };
    current.score += points;
    if (game === "full" || (game && current.game !== "full")) current.game = game;
    scores.set(protein, current);
  };
  for (const rule of PROTEIN_RULES) {
    const game = rule.game ?? null;
    if (rule.re.test(title)) add(rule.protein, 4, game);
    if (rule.re.test(tags)) add(rule.protein, 3, game);
    for (const item of ingredients) {
      if (rule.re.test(item)) add(rule.protein, rule.garnish ? 1 : 2, game);
    }
  }
  let best: { protein: Protein; score: number; game: "full" | "medium" | null } = { protein: "veg", score: 0, game: null };
  for (const [protein, hit] of scores) {
    if (hit.score > best.score) best = { protein, score: hit.score, game: hit.game };
  }
  return best;
}

function cuisineOf(title: string, tags: string, ingredients: string[]): string | null {
  const scores = new Map<string, number>();
  for (const cuisine of CUISINES) {
    let score = 0;
    if (cuisine.re.test(title)) score += 4;
    if (cuisine.re.test(tags)) score += 3;
    if (ingredients.some((item) => cuisine.re.test(item))) score += 2;
    if (score > 0) scores.set(cuisine.id, score);
  }
  let best: { id: string; score: number } | null = null;
  for (const [id, score] of scores) {
    if (!best || score > best.score) best = { id, score };
    else if (best && score === best.score && CUISINE_PREFERENCE.indexOf(id) < CUISINE_PREFERENCE.indexOf(best.id)) best = { id, score };
  }
  return best && best.score >= 2 ? best.id : null;
}

function methodOf(title: string, steps: string): CookMethod {
  for (const method of METHODS) {
    if (method.re.test(title)) return method.id;
  }
  for (const method of METHODS) {
    if (method.re.test(steps)) return method.id;
  }
  return "unknown";
}

function looksLikeDessert(name: string, categories: string): boolean {
  if (/\byorkshire pudding\b/.test(name)) return false;
  if (/\bmince pies?\b/.test(name)) return true;
  if (/\b(dessert|desserts|pudding|puddings)\b/.test(categories)) return true;
  if (/\b(ice cream|cheesecake|brownie|pavlova|panna cotta|tiramisu|creme brulee|sticky toffee|trifle|sorbet|chocolate cake|apple pie)\b/.test(name)) {
    return true;
  }
  if (/\btartare\b/.test(name)) return false;
  const savouryTart = /\b(onion|beetroot|tomato|courgette|savoury|savory)\b/.test(name);
  if (!savouryTart && /\b(tart|tarte|cake|brownie)\b/.test(name)) return true;
  return false;
}

function looksLikeCheese(name: string, categories: string): boolean {
  if (/\b(cheeseboard|cheese board|cheese course|fondue|raclette|welsh rarebit|baked camembert|baked brie)\b/.test(name)) return true;
  if (/\b(stilton|roquefort|gorgonzola)\b/.test(name)) return true;
  if (/\bcheese\b/.test(categories)) return true;
  return false;
}

/** The dish, read from its own words. Nothing is written back onto the recipe. */
export function profileOf(recipe: Recipe): DishProfile {
  const title = fold(recipe.name);
  const tags = fold([...(recipe.categories ?? []), ...(recipe.tags ?? [])].join(" "));
  const ingredients = ingredientLines(recipe);
  const steps = fold((recipe.steps ?? []).map((step) => step.text).join(" "));
  const blob = [title, tags, ...ingredients].join(" ");
  const fromTitle = bestProtein(title, "", []);
  const overall = bestProtein(title, tags, ingredients);

  let protein: Protein = "veg";
  let gameWeight: "full" | "medium" = "medium";
  if (looksLikeCheese(title, tags) && fromTitle.score < 4 && !looksLikeDessert(title, tags)) protein = "cheese";
  else if (looksLikeDessert(title, tags) && fromTitle.score < 4) protein = "dessert";
  else if (overall.score >= 2) {
    protein = overall.protein;
    if (overall.game) gameWeight = overall.game;
  } else if (looksLikeDessert(title, tags)) protein = "dessert";

  let richness = 0;
  const richBlob = blob.replace(/\bcream of tartar\b/g, " ");
  if (/\b(double cream|heavy cream|creme fraiche|coconut milk|coconut cream|duck fat|bone marrow|foie|confit)\b/.test(richBlob)) richness += 2;
  if (/\b(cream|butter|mornay|alfredo|carbonara|mayonnaise|aioli|hollandaise|cheese sauce)\b/.test(richBlob)) richness += 1;
  if (/\bcheese\b/.test(title)) richness += 1;

  let spice = 0;
  if (/\b(chilli|chili|chillies|chiles|fiery|vindaloo|jalapeno|habanero|sichuan|szechuan)\b/.test(title) || /\b(chilli|chili|fiery|vindaloo)\b/.test(tags)) {
    spice = 3;
  } else if (/\b(green curry|red curry|curry paste|gochujang|sriracha|harissa|nduja|jerk)\b/.test(`${title} ${tags}`)) spice = 2;
  for (const item of recipe.ingredients ?? []) {
    if (!item.item.trim() || isIngredientHeading(item) || item.unit === "pinch") continue;
    const name = fold(item.item);
    const tiny = item.quantity !== null && item.quantity > 0 && item.quantity < 1 && (item.unit === "tsp" || item.unit === "g");
    if (/\b(chilli|chili|chillies|cayenne|jalapeno|habanero|gochujang|sriracha|harissa|sichuan|nduja)\b/.test(name)) spice = Math.max(spice, tiny ? 1 : 2);
    else if (/\b(green curry|red curry|curry paste|chipotle)\b/.test(name)) spice = Math.max(spice, 2);
    else if (/\bpaprika\b/.test(name) && !/\bsmoked paprika\b/.test(name)) spice = Math.max(spice, 1);
  }

  let acidity = 0;
  const tomato = /\b(tomato|tomatoes|passata)\b/.test(blob);
  if (tomato) acidity += 2;
  if (/\b(lemon|lime|vinegar|capers|verjuice|ceviche|tamarind|pickled|cornichons|yogurt|yoghurt)\b/.test(blob)) acidity += 1;
  if (/\b(lemon|lime|vinegar)\b/.test(title)) acidity += 1;

  const method = methodOf(title, steps);
  if (method === "fry" || method === "smoke") richness += 1;

  let sweetness = 0;
  if (protein === "dessert") sweetness = 3;
  else if (/\b(honey|maple|brown sugar|hoisin|sweet and sour)\b/.test(blob)) sweetness = 2;
  else if (/\b(apricot|prune|fig|chutney)\b/.test(blob)) sweetness = 1;

  const blueCheese = protein === "cheese" && /\b(stilton|roquefort|gorgonzola|blue cheese)\b/.test(blob);
  const chocolate = protein === "dessert" && /\b(chocolate|cocoa|brownie)\b/.test(blob);

  return {
    protein,
    gameWeight,
    richness: clamp(richness),
    spice: clamp(spice),
    acidity: clamp(acidity),
    sweetness: clamp(sweetness),
    tomato,
    method,
    cuisine: cuisineOf(title, tags, ingredients),
    blueCheese,
    chocolate,
  };
}

function targetRank(profile: DishProfile): number {
  let rank = 1;
  switch (profile.protein) {
    case "red-meat":
      rank = 2;
      break;
    case "game":
      rank = profile.gameWeight === "full" ? 2 : 1;
      break;
    case "pork":
    case "poultry":
    case "oily-fish":
    case "cheese":
    case "dessert":
      rank = 1;
      break;
    default:
      rank = 0;
  }
  if (profile.richness >= 2 && rank < 2 && profile.protein !== "white-fish" && profile.protein !== "shellfish") rank += 1;
  if (profile.method === "braise" && (profile.protein === "red-meat" || profile.protein === "game" || profile.protein === "pork")) rank = 2;
  if ((profile.method === "poach" || profile.method === "steam" || profile.method === "raw") && rank > 0) rank -= 1;
  if (profile.spice >= 2 && rank > 0 && profile.protein !== "red-meat" && profile.protein !== "game") rank -= 1;
  return clamp(rank, 2);
}

function delicate(profile: DishProfile): boolean {
  if (profile.protein === "white-fish" || profile.protein === "shellfish") return true;
  return profile.protein === "oily-fish" && profile.method !== "grill" && profile.richness < 2;
}

function bodyPoints(profile: DishProfile, wine: Traits): number {
  const dist = Math.abs(bodyRank(wine.body) - targetRank(profile));
  if (dist === 0) return 18;
  const white =
    wine.colour === "white" || wine.colour === "sparkling" || wine.sparkling;
  if (
    dist === 1 &&
    white &&
    (profile.protein === "poultry" ||
      profile.protein === "pork" ||
      profile.protein === "white-fish" ||
      profile.protein === "shellfish" ||
      profile.protein === "oily-fish" ||
      profile.protein === "veg")
  ) {
    return 14;
  }
  if (dist === 1 && profile.protein === "pork" && wine.colour === "red" && wine.tannin <= 2) return 16;
  if (dist === 1 && profile.protein === "oily-fish" && wine.colour === "red" && wine.tannin <= 1) return 14;
  if (dist === 1) return 8;
  return -16;
}

function colourPoints(profile: DishProfile, wine: Traits): number {
  const colour = wine.colour;
  switch (profile.protein) {
    case "red-meat":
      if (colour === "red") return 20;
      if (colour === "white" || colour === "sparkling") return -12;
      return 0;
    case "game":
      if (colour === "red") return profile.gameWeight === "medium" ? 16 : 20;
      if (colour === "white" || colour === "sparkling") return -10;
      return 0;
    case "poultry":
      if (colour === "white" || colour === "sparkling") return 16;
      if (colour === "red" && wine.tannin <= 1) return 12;
      if (colour === "red") return -8;
      return 0;
    case "pork":
      if ((colour === "red" && wine.tannin <= 2) || colour === "white" || colour === "sparkling") return 12;
      return 0;
    case "oily-fish":
      if (colour === "white") return 16;
      if (colour === "sparkling" || colour === "rosé") return 10;
      if (colour === "red" && wine.tannin <= 1) return 4;
      return -8;
    case "white-fish":
    case "shellfish":
      if (colour === "white" || colour === "sparkling") return 18;
      if (colour === "rosé") return 6;
      if (colour === "red") return -8;
      return 0;
    case "veg":
      if (profile.tomato && colour === "red" && wine.acid >= 2) return 14;
      if (colour === "white" || colour === "sparkling") return 12;
      if (colour === "red" && wine.tannin <= 1) return 4;
      return 0;
    case "cheese":
      if (profile.blueCheese && (wine.sweetness === "sweet" || colour === "dessert")) return 16;
      if (colour === "white" || colour === "red" || colour === "sparkling") return 8;
      return 0;
    case "dessert":
      if (wine.sweetness === "sweet" || colour === "dessert") return 14;
      if (colour === "sparkling" && wine.sweetness !== "dry") return 8;
      return -8;
    default:
      return 0;
  }
}

function fightsChilli(wine: Traits): boolean {
  if (wine.colour !== "red") return false;
  if (wine.tannin >= 3) return true;
  return wine.tannin >= 2 && !wine.grapes.some((grape) => CHILLI_OK.has(grape));
}

/**
 * Higher is a better match. The bar is MIN_SCORE: below that, the bottle
 * is not shown and the ideal style is used instead.
 */
function scoreWine(profile: DishProfile, wine: Traits): number {
  let score = 10 + bodyPoints(profile, wine);

  if (delicate(profile) && wine.colour === "red" && wine.tannin >= 2) score -= 55;
  else if (delicate(profile) && wine.colour === "red") score -= 18;

  if (profile.spice >= 2 && wine.colour === "red" && profile.protein !== "dessert") {
    // Tomato and tannin points would otherwise keep a Barolo on a chilli pot.
    score += fightsChilli(wine) ? -50 : 8;
  }

  score += colourPoints(profile, wine);

  if (profile.acidity >= 2 && wine.acid >= 2) score += 14;
  else if (profile.acidity >= 2 && wine.acid <= 1) score -= 10;

  const hearty = profile.protein === "red-meat" || (profile.protein === "game" && profile.gameWeight === "full");
  if (hearty && wine.colour === "red" && wine.tannin >= 2) score += 14;
  if (profile.richness >= 2 && hearty && wine.tannin >= 2) score += 6;
  if (profile.protein === "game" && profile.gameWeight === "medium" && wine.colour === "red" && wine.tannin <= 1) score += 10;
  if (profile.protein === "oily-fish" && wine.colour === "red" && wine.tannin <= 1) score += 8;

  const wantsSweet = profile.protein === "dessert" || profile.sweetness >= 2 || profile.blueCheese;
  if (wantsSweet) {
    if (wine.sweetness === "sweet") score += 26;
    else if (wine.sweetness === "medium" || wine.sweetness === "off-dry") score += 10;
    else score -= 18;
  } else if (profile.sweetness === 1 && (wine.sweetness === "off-dry" || wine.sweetness === "medium")) score += 6;
  else if (wine.sweetness === "sweet") score -= 14;

  if (profile.spice >= 2 && !wantsSweet && (wine.aromatic || wine.sweetness === "off-dry" || wine.sweetness === "medium")) score += 14;
  if (profile.protein === "pork" && (wine.sweetness === "off-dry" || wine.sweetness === "medium") && !wantsSweet) score += 8;

  const families = profile.cuisine ? CUISINE_FAMILIES[profile.cuisine] : undefined;
  if (families && wine.family && families.includes(wine.family)) score += 16;

  if (profile.tomato && wine.colour === "red" && wine.acid >= 2 && profile.protein !== "white-fish" && profile.protein !== "shellfish") {
    score += 10;
  }

  if (wine.sparkling && (profile.method === "fry" || profile.method === "raw" || profile.protein === "shellfish")) score += 12;
  if (profile.blueCheese && wine.sweetness === "sweet") score += 12;

  return score;
}

function idealStyle(profile: DishProfile): string {
  if (profile.protein === "dessert") {
    return profile.chocolate ? "Sweet fortified, e.g. port or Banyuls" : "Sweet white, e.g. Sauternes or Tokaji";
  }
  if (profile.blueCheese) return "Sweet wine, e.g. port or Sauternes";
  if (profile.spice >= 2 && (profile.protein === "red-meat" || (profile.protein === "game" && profile.gameWeight === "full"))) {
    return "Juicy red, e.g. Grenache or Malbec";
  }
  if (profile.spice >= 2) return "Off-dry aromatic white, e.g. Riesling or Gewürztraminer";
  if (profile.protein === "shellfish") return "Crisp white or sparkling, e.g. Champagne or Muscadet";
  if (profile.protein === "white-fish") {
    return profile.method === "fry" ? "Sparkling or crisp white, e.g. Champagne or Muscadet" : "Crisp white, e.g. Chablis or Muscadet";
  }
  if (profile.protein === "oily-fish") return "Medium white, e.g. Chardonnay or Albariño";
  if (profile.protein === "red-meat" || (profile.protein === "game" && profile.gameWeight === "full")) {
    return "Full-bodied red, e.g. Barolo or Syrah";
  }
  if (profile.protein === "game") return "Medium red, e.g. Pinot Noir";
  if (profile.tomato && profile.acidity >= 2) return "High-acid red, e.g. Chianti or Barbera";
  if (profile.protein === "poultry") return "Medium white or light red, e.g. Chardonnay or Pinot Noir";
  if (profile.protein === "pork") return "Medium red or off-dry white, e.g. Pinot Noir or Riesling";
  if (profile.protein === "cheese") return "Medium red or white, e.g. Rioja or Chardonnay";
  if (profile.richness >= 2) return "Medium white, e.g. Chardonnay or Viognier";
  return "Crisp white, e.g. Sauvignon Blanc or Pinot Grigio";
}

const TIER_RANK: Record<WineTier | "", number> = { everyday: 0, mid: 1, special: 2, "": 3 };

/** Under £20, £20 to £40, £40 and over. Same bands as the written tiers. */
function tierFromPrice(wine: Wine): WineTier | "" {
  const price = wine.pricePounds;
  if (price === null || !Number.isFinite(price)) return "";
  if (price < 20) return "everyday";
  if (price < 40) return "mid";
  return "special";
}

function tierWord(tier: WineTier | ""): string {
  if (tier === "everyday") return "Everyday";
  if (tier === "mid") return "Mid";
  if (tier === "special") return "Special";
  return "";
}

function labelFor(tier: WineTier | "", wine: Wine): string {
  const price = wine.pricePounds !== null && Number.isFinite(wine.pricePounds) ? priceLabel(wine) : "";
  return [tierWord(tier), price].filter(Boolean).join(" · ");
}

function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

type WrittenOption = { wineId: string; tier: WineTier | ""; note: string; colour: WineSide | "" };

function asTier(value: unknown): WineTier | "" {
  return value === "everyday" || value === "mid" || value === "special" ? value : "";
}

function readOptionList(value: unknown, colour: WineSide | ""): WrittenOption[] {
  if (!Array.isArray(value)) return [];
  const options: WrittenOption[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const wineId = oneLine((item as { wineId?: unknown }).wineId);
    if (!wineId || options.some((option) => option.wineId === wineId)) continue;
    const record = item as { tier?: unknown; note?: unknown };
    options.push({ wineId, tier: asTier(record.tier), note: oneLine(record.note), colour });
  }
  return options;
}

function readOverride(recipe: Recipe): { styles: Partial<Record<WineSide, string>>; options: WrittenOption[]; prefer?: WineSide } | null {
  const raw = recipe.winePairing;
  if (!raw || typeof raw !== "object") return null;
  const styles: Partial<Record<WineSide, string>> = {};
  if (typeof raw.style === "string") {
    const style = oneLine(raw.style);
    if (style) {
      styles.red = style;
      styles.white = style;
    }
  } else if (raw.style && typeof raw.style === "object") {
    const red = oneLine(raw.style.red);
    const white = oneLine(raw.style.white);
    if (red) styles.red = red;
    if (white) styles.white = white;
  }
  const legacyNote = oneLine(raw.note);
  let options: WrittenOption[] = [];
  if (Array.isArray(raw.options)) options = readOptionList(raw.options, "");
  else if (raw.options && typeof raw.options === "object") {
    options = [...readOptionList(raw.options.red, "red"), ...readOptionList(raw.options.white, "white")];
  }
  if (options.length === 0 && Array.isArray(raw.wineIds)) {
    for (const id of raw.wineIds) {
      const wineId = oneLine(id);
      if (!wineId || options.some((option) => option.wineId === wineId)) continue;
      options.push({ wineId, tier: "", note: options.length === 0 ? legacyNote : "", colour: "" });
    }
  }
  const prefer = raw.prefer === "red" || raw.prefer === "white" ? raw.prefer : undefined;
  if (!styles.red && !styles.white && options.length === 0 && !prefer && !raw.role) return null;
  return { styles, options, prefer };
}

/** Red stays red. Rosé, sparkling, orange, white and sweet whites count as white. */
export function wineSide(wine: Wine, traits?: Traits): WineSide {
  if (wine.colour === "red") return "red";
  if (wine.colour === "white" || wine.colour === "sparkling" || wine.colour === "rosé" || wine.colour === "orange" || wine.colour === "dessert") {
    return "white";
  }
  return traits?.colour === "red" ? "red" : "white";
}

const ROLE_RANK: Record<PairingRole, number> = { main: 5, dessert: 4, starter: 3, side: 2, sauce: 1, other: 0 };

/** The dish's role. A stored role wins. Otherwise it is read from the categories and the name. */
export function pairingRole(recipe: Recipe): PairingRole {
  const stored = recipe.winePairing?.role;
  if (stored === "main" || stored === "side" || stored === "sauce" || stored === "starter" || stored === "dessert" || stored === "other") {
    return stored;
  }
  const blob = fold([recipe.name, ...(recipe.categories ?? []), ...(recipe.tags ?? [])].join(" "));
  if (/\b(dressing|sauce|condiment|gravy|brine|pickle liquor|dill oil|creme anglaise)\b/.test(blob)) return "sauce";
  if (/\b(side dish|sides?)\b/.test(blob)) return "side";
  if (/\b(dessert|pudding|cake|cheesecake|meringue)\b/.test(blob) || (/\b(tart|tarte)\b/.test(blob) && !/beetroot|onion|savoury|savory/.test(blob))) {
    return "dessert";
  }
  if (/\b(starter|canape|soup|gazpacho)\b/.test(blob)) return "starter";
  if (/\b(component|baking|bread)\b/.test(blob)) return "other";
  return "main";
}

function dishWeight(recipe: Recipe): number {
  const weight = recipe.winePairing?.weight;
  if (weight === 1 || weight === 2 || weight === 3) return weight;
  const role = pairingRole(recipe);
  if (role === "main" || role === "dessert") return 2;
  return 1;
}

function preferredSide(recipe: Recipe, profile: DishProfile): WineSide {
  const stored = recipe.winePairing?.prefer;
  if (stored === "red" || stored === "white") return stored;
  if (profile.protein === "dessert" || profile.sweetness >= 2 || profile.blueCheese) return "white";
  if (profile.protein === "white-fish" || profile.protein === "shellfish" || profile.protein === "oily-fish") return "white";
  if (profile.spice >= 2 && profile.protein !== "red-meat" && profile.protein !== "game") return "white";
  if (profile.protein === "red-meat" || profile.protein === "game") return "red";
  if (profile.protein === "poultry" || profile.protein === "pork") return "white";
  return "red";
}

/** A short line for a bottle the rules added, so the row matches a written one. */
function engineNote(profile: DishProfile, wine: Traits): string {
  if (profile.protein === "dessert" || profile.sweetness >= 2 || profile.blueCheese) {
    return wine.sweetness === "sweet"
      ? "Sweetness to meet the pudding, with acidity to finish clean."
      : "A lighter bottle beside the pudding.";
  }
  if (profile.spice >= 2 && (wine.sparkling || wine.aromatic || wine.sweetness === "off-dry")) {
    return "Fruit and freshness to cool the chilli.";
  }
  if (delicate(profile) && (wine.colour === "white" || wine.colour === "sparkling" || wine.sparkling)) {
    return "Acidity and freshness for the fish.";
  }
  if ((profile.protein === "red-meat" || (profile.protein === "game" && profile.gameWeight === "full")) && wine.colour === "red" && wine.tannin >= 2) {
    return "Tannin and weight for the meat.";
  }
  if (wine.sparkling) return "Acidity and bubbles to cut the richness.";
  if (wine.colour === "red") return "Red fruit and a savoury finish for the dish.";
  return "A fresh white that will not cover the food.";
}

function inStock(wines: Wine[]): Wine[] {
  return wines.filter((wine) => wine.bottles > 0);
}

type Row = { wine: Wine; tier: WineTier | ""; note: string; traits: Traits; demoted: boolean };

function asWine(row: Row): PairingWine {
  return {
    id: row.wine.id,
    name: row.wine.name,
    tier: row.tier,
    tierLabel: labelFor(row.tier, row.wine),
    note: row.note,
  };
}

function clashes(traits: Traits, flags: WineClash[]): boolean {
  if (flags.includes("sweet") && traits.sweetness === "sweet") return true;
  if (flags.includes("heavy-red") && traits.colour === "red" && (traits.body === "full" || traits.tannin >= 3)) return true;
  if (flags.includes("tannic-red") && traits.colour === "red" && traits.tannin >= 2) return true;
  return false;
}

function colourRows(
  recipe: Recipe,
  stock: Wine[],
  colour: WineSide,
  avoid: ReadonlySet<string>,
  reuse: boolean,
  limit: number,
  profile: DishProfile,
  written: Row[],
): Row[] {
  const role = pairingRole(recipe);
  const quiet = role === "side" || role === "sauce" || role === "other";
  if (quiet && written.length === 0) return [];
  const lead = written.filter((row) => !avoid.has(row.wine.id));
  const leadIds = new Set(lead.map((row) => row.wine.id));
  const ranked = stock
    .filter((wine) => !leadIds.has(wine.id) && wineSide(wine, traitsOf(wine)) === colour)
    .map((wine) => {
      const traits = traitsOf(wine);
      return { wine, traits, score: scoreWine(profile, traits) };
    })
    .filter((item) => item.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.wine.name.localeCompare(b.wine.name, "en") || a.wine.id.localeCompare(b.wine.id));
  const fresh = ranked.filter((item) => !avoid.has(item.wine.id));
  const pool = fresh.length > 0 ? fresh : reuse ? ranked : [];
  const room = Math.max(0, limit - lead.length);
  const fills: Row[] = pool.slice(0, room).map((item) => ({
    wine: item.wine,
    traits: item.traits,
    tier: tierFromPrice(item.wine),
    note: engineNote(profile, item.traits),
    demoted: false,
  }));
  let rows = [...lead, ...fills].sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier]);
  if (rows.length > limit) {
    const spread: Row[] = [];
    for (const tier of ["everyday", "mid", "special", ""] as const) {
      const found = rows.find((row) => row.tier === tier);
      if (found) spread.push(found);
    }
    for (const row of rows) {
      if (spread.length >= limit) break;
      if (!spread.includes(row)) spread.push(row);
    }
    rows = spread.sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier]).slice(0, limit);
  }
  return rows;
}

function finish(rows: Row[], style: string, profile: DishProfile, colour: WineSide, prefer: WineSide, quiet: boolean): Pairing {
  if (rows.length === 0) {
    if (quiet && !style) return { wines: [], style: "" };
    return { wines: [], style: style || (colour === prefer ? idealStyle(profile) : "") };
  }
  return { wines: rows.map(asWine), style: style || (colour === prefer ? idealStyle(profile) : "") };
}

/**
 * Both colours for one recipe. Written bottles stay on their own colour.
 * The rules fill a colour only up to three, and never with the other colour.
 * A side, sauce or other dish with no written bottles is left empty.
 */
export function pairColours(
  recipe: Recipe,
  wines: Wine[],
  options?: { avoid?: ReadonlySet<string>; reuse?: boolean },
): ColourPairings {
  const reuse = options?.reuse !== false;
  const stock = inStock(wines);
  const avoid = options?.avoid ?? new Set<string>();
  const override = readOverride(recipe);
  const profile = profileOf(recipe);
  const prefer = override?.prefer ?? preferredSide(recipe, profile);
  const pinned: Record<WineSide, Row[]> = { red: [], white: [] };
  if (override) {
    for (const option of override.options) {
      const wine = stock.find((item) => item.id === option.wineId);
      if (!wine) continue;
      const traits = traitsOf(wine);
      const colour = wineSide(wine, traits);
      if (pinned[colour].some((row) => row.wine.id === wine.id)) continue;
      pinned[colour].push({
        wine,
        traits,
        tier: option.tier || tierFromPrice(wine),
        note: option.note || engineNote(profile, traits),
        demoted: false,
      });
    }
  }
  const quiet = pairingRole(recipe) === "side" || pairingRole(recipe) === "sauce" || pairingRole(recipe) === "other";
  const red = colourRows(recipe, stock, "red", avoid, reuse, DEFAULT_LIMIT, profile, pinned.red);
  const white = colourRows(recipe, stock, "white", avoid, reuse, DEFAULT_LIMIT, profile, pinned.white);
  return {
    prefer,
    red: finish(red, override?.styles.red ?? "", profile, "red", prefer, quiet),
    white: finish(white, override?.styles.white ?? "", profile, "white", prefer, quiet),
  };
}

/** The colour that suits the dish, for callers that want a single list. */
export function pairRecipe(recipe: Recipe, wines: Wine[], options?: { avoid?: ReadonlySet<string>; reuse?: boolean }): Pairing {
  const both = pairColours(recipe, wines, options);
  return both[both.prefer];
}

function dominant(recipes: Recipe[]): Recipe {
  const ranked = recipes.map((recipe) => ({ recipe, role: pairingRole(recipe), weight: dishWeight(recipe) }));
  const mains = ranked.filter((item) => item.role === "main");
  const pool = mains.length > 0 ? mains : ranked.filter((item) => item.role !== "other");
  const list = pool.length > 0 ? pool : ranked;
  list.sort((a, b) => b.weight - a.weight || ROLE_RANK[b.role] - ROLE_RANK[a.role] || a.recipe.name.localeCompare(b.recipe.name));
  return list[0]?.recipe ?? recipes[0];
}

function demote(pairing: Pairing, flags: WineClash[], cellar: Wine[]): Pairing {
  if (!flags.length || pairing.wines.length === 0) return pairing;
  const marked = pairing.wines.map((item) => {
    const wine = cellar.find((bottle) => bottle.id === item.id);
    const bad = wine ? clashes(traitsOf(wine), flags) : false;
    return { ...item, demoted: bad };
  });
  const ok = marked.filter((item) => !item.demoted);
  const bad = marked.filter((item) => item.demoted);
  return { ...pairing, wines: [...ok, ...bad] };
}

/** The main's bottles, for each colour. Sides and sauces only push a clashing bottle down. */
export function pairMeal(recipes: Recipe[], cellar: Wine[], options?: { avoid?: ReadonlySet<string>; reuse?: boolean }): ColourPairings {
  const present = recipes.filter((recipe) => recipe?.id);
  if (present.length === 0) return { prefer: "white", red: { wines: [], style: "" }, white: { wines: [], style: "" } };
  const lead = dominant(present);
  const both = pairColours(lead, cellar, options);
  const flags = present
    .filter((recipe) => recipe.id !== lead.id)
    .filter((recipe) => {
      const role = pairingRole(recipe);
      return role === "side" || role === "sauce";
    })
    .flatMap((recipe) => recipe.winePairing?.clash ?? []);
  return { prefer: both.prefer, red: demote(both.red, flags, cellar), white: demote(both.white, flags, cellar) };
}

/** The bottle to pour: the best tier that a side has not pushed down. */
export function leadBottle(pairing: Pairing): PairingWine | undefined {
  const open = pairing.wines.filter((wine) => !wine.demoted);
  const pool = open.length > 0 ? open : pairing.wines;
  return pool.find((wine) => wine.tier === "special") ?? pool.find((wine) => wine.tier === "mid") ?? pool[0];
}

function oneEach(meal: ColourPairings): ColourPairings {
  const red = leadBottle(meal.red);
  const white = leadBottle(meal.white);
  return {
    prefer: meal.prefer,
    red: { wines: red ? [red] : [], style: meal.red.style },
    white: { wines: white ? [white] : [], style: meal.white.style },
  };
}

function dishesOf(ids: Array<{ id: string }>, recipes: Recipe[]): Recipe[] {
  return ids.map((dish) => recipes.find((recipe) => recipe.id === dish.id)).filter((recipe): recipe is Recipe => !!recipe);
}

/**
 * One red and one white for a course. The main drives the choice.
 * A later course skips a bottle already chosen.
 */
export function pairParty(party: Party, recipes: Recipe[], cellar: Wine[]): PartyWine[] {
  const groups = partyMenu(party, recipes);
  const avoid = new Set<string>();
  const results: PartyWine[] = groups.map((group) => ({ course: group.course, pairing: null, byDish: null }));
  const order = groups.map((group, index) => ({ group, index }));
  order.sort((a, b) => Number(QUIET_COURSES.has(a.group.course)) - Number(QUIET_COURSES.has(b.group.course)) || a.index - b.index);

  for (const { group, index } of order) {
    if (!group.course) {
      results[index] = {
        course: "",
        pairing: null,
        byDish: group.dishes.map((dish) => {
          const meal = oneEach(pairMeal(dishesOf([dish], recipes), cellar, { avoid }));
          if (meal.red.wines[0]) avoid.add(meal.red.wines[0].id);
          if (meal.white.wines[0]) avoid.add(meal.white.wines[0].id);
          return meal;
        }),
      };
      continue;
    }
    const meal = oneEach(pairMeal(dishesOf(group.dishes, recipes), cellar, { avoid }));
    if (meal.red.wines[0]) avoid.add(meal.red.wines[0].id);
    if (meal.white.wines[0]) avoid.add(meal.white.wines[0].id);
    const empty = meal.red.wines.length === 0 && meal.white.wines.length === 0 && !meal.red.style && !meal.white.style;
    if (empty) continue;
    results[index] = { course: group.course, pairing: meal, byDish: null };
  }
  return results;
}
