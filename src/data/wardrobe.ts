/**
 * Ben's wardrobe, in one file.
 *
 * To add a piece, copy an entry in the right list and set a new id,
 * name, and true colour. Pairing rules live in src/logic/outfit.ts.
 *
 * Socks are the list most likely to grow. Copy a sock, then set:
 *   thickness: "thin" | "regular" | "thick"
 *   pop: when this sock is a strong colour (orange, rust, red, teal, yellow, green)
 *   texture: "fine-rib" (dress), "rib" (thick), "triangles", or "stripe"
 *   accent / accentAt: "foot" when the toe or foot is a second colour
 * The 3AM Latte bundle is owned. Each colour is its own sock.
 */

export type PopKind = "orange" | "rust" | "yellow" | "mustard" | "green" | "teal" | "red";

export type PairGroup = "work" | "off-duty";

export type Texture =
  | "herringbone"
  | "cords"
  | "denim"
  | "knit"
  | "fleece"
  | "wax"
  | "sheen"
  | "suede"
  | "sheepskin"
  | "leather"
  | "weave"
  | "jersey"
  | "plain"
  | "rib"
  | "fine-rib"
  | "triangles"
  | "stripe"
  | "check"
  | "cable";

export type Thickness = "thin" | "regular" | "thick";

export type Item = {
  id: string;
  name: string;
  /** True colour, as hex. The swatch paints this. */
  color: string;
  /** Second colour: a logo, trim, toe, or foot. */
  accent?: string;
  /** Where the second colour sits. Side is a stripe; foot is the toe band. */
  accentAt?: "side" | "foot";
  /** Texture drawn on the accent band. Defaults to plain. */
  accentTexture?: Texture;
  /** Motif colour for a patterned texture such as triangles. */
  motif?: string;
  colorName: string;
  texture: Texture;
  pop?: PopKind;
  /** A check, plaid, or other pattern. Its colour counts as a strong family. */
  patterned?: boolean;
  favourite?: boolean;
  note?: string;
  /** White or cream at work, only sometimes. */
  occasionalWork?: boolean;
  /** Ordered, not in the drawer yet. Still offered. */
  arriving?: boolean;
  /** Fleece worn in place of a knit. */
  fleece?: boolean;
  /** A jacket, worn instead of a fleece. One mid layer only. */
  jacket?: boolean;
};

export type CoatLength = "long" | "waist";

export type Coat = Item & {
  /** Long means an overcoat, below the hip. Waist means a normal jacket. */
  length: CoatLength;
};

export type Trouser = Item & {
  group: PairGroup;
  /** Dark green cords are work trousers that also go off duty. */
  alsoOffDuty?: boolean;
  /** Off-duty trousers that can also be worn to work. */
  alsoWork?: boolean;
  caption: string;
  /** Dark green or olive: a neutral base, used when scoring a pop against green. */
  greenMain?: boolean;
  /** No green cap, and no green tee, on this pair. */
  skipGreenCap?: boolean;
  /** Grey wool jumper would be grey on grey. */
  noGreyJumper?: boolean;
  lounge?: boolean;
};

export type Sock = Item & {
  thickness: Thickness;
};

export const TROUSERS: Trouser[] = [
  {
    id: "black-herringbone",
    name: "Black herringbone",
    color: "#111111",
    colorName: "Black",
    texture: "herringbone",
    group: "work",
    caption: "Service Works. Work only.",
  },
  {
    id: "grey-service-works",
    name: "Grey Service Works",
    color: "#8A8A8A",
    colorName: "Grey",
    texture: "weave",
    group: "work",
    caption: "Work only, sometimes.",
    noGreyJumper: true,
  },
  {
    id: "dark-green-cords",
    name: "Dark green cords",
    color: "#2F4F2F",
    colorName: "Dark green",
    texture: "cords",
    group: "work",
    alsoOffDuty: true,
    caption: "Service Works. Work, sometimes off duty.",
    greenMain: true,
  },
  {
    id: "banana-republic-aiden",
    name: "Banana Republic Aiden trousers",
    color: "#3C3C3C",
    motif: "#6E6E6E",
    colorName: "Charcoal grey",
    texture: "weave",
    group: "work",
    alsoOffDuty: true,
    caption: "Owned. Work, and smart casual.",
  },
  {
    id: "edwin-jeans",
    name: "Edwin fitted jeans",
    color: "#1A3658",
    colorName: "Dark blue",
    texture: "denim",
    group: "off-duty",
    alsoWork: true,
    occasionalWork: true,
    caption: "Dark blue. Off duty, sometimes work.",
  },
  {
    id: "edwin-wide-jeans",
    name: "Edwin wide jeans",
    color: "#1F2A44",
    colorName: "Dark blue",
    texture: "denim",
    group: "off-duty",
    alsoWork: true,
    occasionalWork: true,
    caption: "Dark rinsed indigo. Wide leg. Off duty, sometimes work.",
  },
  {
    id: "edwin-wide-light",
    name: "Edwin wide light jeans",
    color: "#8FB4D4",
    colorName: "Light blue",
    texture: "denim",
    group: "off-duty",
    caption: "Blue Light Used. Wide leg. Arriving soon.",
    arriving: true,
  },
  {
    id: "uniqlo-wide-navy",
    name: "Uniqlo wide sweats",
    color: "#1F2A44",
    colorName: "Navy",
    texture: "jersey",
    group: "off-duty",
    caption: "Owned. Off duty.",
  },
  {
    id: "uniqlo-jersey-barrel-olive",
    name: "Uniqlo jersey barrel-legs",
    color: "#5F6B45",
    colorName: "Olive",
    texture: "jersey",
    group: "off-duty",
    caption: "Owned. Off duty, smart casual.",
    skipGreenCap: true,
  },
  {
    id: "uniqlo-pleated-barrel-brown",
    name: "Uniqlo pleated barrel-legs",
    color: "#4A3428",
    colorName: "Dark brown",
    texture: "weave",
    group: "off-duty",
    caption: "Owned. Off duty, smart casual.",
  },
  {
    id: "uniqlo-barrel-natural",
    name: "Uniqlo natural barrel-legs",
    color: "#E6D5B8",
    colorName: "Stone",
    texture: "weave",
    group: "off-duty",
    caption: "Natural. Barrel leg. Arriving soon.",
    arriving: true,
  },
  {
    id: "uniqlo-wide-grey",
    name: "Uniqlo wide sweats",
    color: "#8A8A8A",
    colorName: "Grey",
    texture: "jersey",
    group: "off-duty",
    caption: "Owned. Off duty.",
  },
  {
    id: "uniqlo-pleated-wide-grey",
    name: "Uniqlo pleated wide trousers",
    color: "#3A3E42",
    colorName: "Dark grey",
    texture: "weave",
    group: "off-duty",
    caption: "Owned. Off duty, smart casual.",
  },
  {
    id: "vuori-joggers",
    name: "Vuori joggers",
    color: "#1F2A44",
    colorName: "Navy",
    texture: "jersey",
    group: "off-duty",
    caption: "Lounge.",
    lounge: true,
  },
];

export const TEES: Item[] = [
  { id: "tee-black", name: "Black tee", color: "#111111", colorName: "Black", texture: "jersey" },
  { id: "tee-blue", name: "Blue tee", color: "#3A5A8A", colorName: "Blue", texture: "jersey" },
  { id: "tee-green", name: "Green tee", color: "#2F4F2F", colorName: "Green", texture: "jersey", pop: "green" },
  { id: "tee-white", name: "White tee", color: "#FFFFFF", colorName: "White", texture: "jersey", occasionalWork: true },
  { id: "tee-cream", name: "Cream Percival tee", color: "#EFE6D2", colorName: "Cream", texture: "jersey", occasionalWork: true },
  {
    id: "tee-uniqlo-oxford-blue",
    name: "Uniqlo oxford shirt",
    color: "#3A5A8A",
    colorName: "Blue",
    texture: "weave",
    arriving: true,
  },
  {
    id: "tee-uniqlo-oxford-stripe",
    name: "Uniqlo striped oxford shirt",
    color: "#3A5A8A",
    colorName: "Blue",
    texture: "stripe",
    arriving: true,
  },
  {
    id: "tee-uniqlo-flannel-check",
    name: "Uniqlo checked flannel shirt",
    color: "#4A3428",
    colorName: "Dark brown",
    texture: "check",
    patterned: true,
    arriving: true,
  },
];

export const KNITS: Item[] = [
  { id: "knit-grey", name: "Grey wool jumper", color: "#8A8A8A", colorName: "Grey", texture: "knit", favourite: true },
  {
    id: "knit-uniqlo-skipper-navy",
    name: "Uniqlo navy skipper polo",
    color: "#1F2A44",
    colorName: "Navy",
    texture: "knit",
    arriving: true,
  },
  { id: "knit-black-cardigan", name: "Black cardigan", color: "#111111", colorName: "Black", texture: "knit" },
  { id: "knit-olive-cardigan", name: "Olive shirt-collar cardigan", color: "#6B6B3A", colorName: "Olive", texture: "knit" },
  {
    id: "knit-oatmeal",
    name: "Next oatmeal knitted jacket",
    color: "#D8C7A3",
    colorName: "Sand flecked oatmeal",
    texture: "knit",
    occasionalWork: true,
  },
  { id: "knit-orange", name: "Orange jumper", color: "#D2691E", colorName: "Orange", texture: "knit", pop: "orange", favourite: true },
  { id: "knit-mustard", name: "Mustard jumper", color: "#C5A035", colorName: "Mustard", texture: "knit", pop: "mustard" },
  {
    id: "knit-charcoal-cardigan",
    name: "Charcoal flecked cardigan",
    color: "#3C3C3C",
    motif: "#6E6E6E",
    colorName: "Charcoal grey",
    texture: "knit",
  },
  {
    id: "knit-blue-melange-cardigan",
    name: "Blue melange zip cardigan",
    color: "#5A7090",
    accent: "#1A2744",
    colorName: "Blue, navy piping",
    texture: "knit",
  },
  {
    id: "knit-passenger",
    name: "Blue Passenger jumper",
    color: "#3A5A8A",
    accent: "#E3C44B",
    colorName: "Blue with yellow",
    texture: "knit",
    pop: "yellow",
  },
  {
    id: "knit-cream-cable",
    name: "Cream cable roll neck",
    color: "#EFE6D2",
    colorName: "Cream",
    texture: "cable",
    occasionalWork: true,
  },
];

export const FLEECES: Item[] = [
  {
    id: "fleece-cream",
    name: "Cream Passenger fleece",
    color: "#EFE6D2",
    accent: "#6B6B3A",
    colorName: "Cream, olive trim",
    texture: "fleece",
    occasionalWork: true,
    fleece: true,
  },
  { id: "fleece-columbia", name: "Blue Columbia fleece", color: "#3A5A8A", colorName: "Blue", texture: "fleece", fleece: true },
  { id: "fleece-rust", name: "Rust Carhartt fleece", color: "#B85C38", colorName: "Rust", texture: "fleece", pop: "rust", fleece: true },
  {
    id: "fleece-burgundy-boucle",
    name: "Burgundy boucle overshirt",
    color: "#6B2C3E",
    colorName: "Burgundy",
    texture: "fleece",
    pop: "red",
    fleece: true,
  },
  {
    id: "fleece-gold-fatigue",
    name: "Gold fatigue overshirt",
    color: "#C4A15A",
    colorName: "Gold",
    texture: "fleece",
    pop: "mustard",
    fleece: true,
    arriving: true,
    note: "Brushed Boban",
  },
];

/**
 * One mid layer: a fleece or one of these jackets, never both.
 * The blouson and the navy shirt jacket are the short outer layer: over a knit, under a coat.
 * The blazer and the chore jacket share that same choice, so they do not stack.
 */
export const JACKETS: Item[] = [
  {
    id: "jacket-blouson",
    name: "Olive Uniqlo blouson",
    color: "#6B6B3A",
    colorName: "Olive",
    texture: "weave",
    jacket: true,
  },
  {
    id: "jacket-navy-cpo",
    name: "Navy wool shirt jacket",
    color: "#1A2744",
    accent: "#B7BDC4",
    colorName: "Navy, grey lining",
    texture: "weave",
    jacket: true,
  },
  {
    id: "jacket-navy-blazer",
    name: "Navy textured blazer",
    color: "#243044",
    colorName: "Navy",
    texture: "weave",
    jacket: true,
  },
  {
    id: "jacket-navy-chore",
    name: "Navy chore jacket",
    color: "#1E3348",
    colorName: "Navy",
    texture: "weave",
    jacket: true,
  },
  {
    id: "jacket-light-blue-denim",
    name: "Light blue denim jacket",
    color: "#8FB4D4",
    colorName: "Light blue",
    texture: "denim",
    jacket: true,
  },
];

/** One choice: a fleece or a jacket, never both. */
export const MID_LAYERS: Item[] = [...FLEECES, ...JACKETS];

export const COATS: Coat[] = [
  { id: "coat-barbour", name: "Black Barbour", color: "#111111", colorName: "Black", texture: "wax", length: "waist" },
  { id: "coat-reiss", name: "Navy Reiss coat", color: "#1F2A44", colorName: "Navy", texture: "sheen", length: "long" },
  { id: "coat-sheepskin", name: "Sheepskin bomber", color: "#6B4A32", colorName: "Brown", texture: "sheepskin", length: "waist" },
  {
    id: "coat-navy-mac",
    name: "Navy smart spring/autumn jacket",
    color: "#1C3048",
    colorName: "Navy",
    texture: "sheen",
    length: "waist",
  },
];

export const HATS: Item[] = [
  { id: "hat-black-beanie", name: "Black beanie", color: "#111111", colorName: "Black", texture: "knit" },
  { id: "hat-offwhite", name: "Off-white beanie", color: "#C9C6BE", colorName: "Off-white, greyish", texture: "knit" },
  {
    id: "hat-noproblemo",
    name: "No Problemo cap",
    color: "#111111",
    accent: "#EFE6D2",
    colorName: "Black, cream logo",
    texture: "fleece",
  },
  { id: "hat-teal", name: "Teal beanie", color: "#1F7A7A", colorName: "Teal", texture: "knit", pop: "teal" },
  { id: "hat-orange", name: "Orange cap", color: "#D2691E", colorName: "Orange", texture: "plain", pop: "orange" },
  { id: "hat-green", name: "Green cap", color: "#2F4F2F", colorName: "Green", texture: "plain", pop: "green" },
  {
    id: "hat-yankees",
    name: "Yankees cap",
    color: "#EFE6D2",
    accent: "#9B2D2D",
    colorName: "Cream, red logo",
    texture: "plain",
    pop: "red",
  },
];

export const SHOES: Item[] = [
  { id: "shoes-vivos", name: "Black Vivos", color: "#111111", colorName: "Black", texture: "plain" },
  { id: "shoes-boots", name: "Brown boots", color: "#6B4A32", colorName: "Brown", texture: "leather" },
  {
    id: "shoes-galaxy",
    name: "White Galaxy trainers",
    color: "#FFFFFF",
    colorName: "White",
    texture: "plain",
  },
  {
    id: "shoes-brisbane",
    name: "Chocolate Brisbane loafers",
    color: "#5C3A24",
    colorName: "Chocolate suede",
    texture: "suede",
  },
];

/**
 * Socks Ben actually has.
 * M&S regular-weight triangle pairs are neutral (the pattern is dark).
 * Thin socks are the dress pairs. Thick socks are the 3AM Latte ribs
 * and the Paul Smith pairs. Orange is two identical pairs, so one tile.
 * Add the next colour by copying any object below.
 */
export const SOCKS: Sock[] = [
  {
    id: "sock-ms-navy-triangle",
    name: "M&S navy triangle",
    color: "#121a30",
    motif: "#d0d4da",
    accent: "#16305a",
    accentAt: "foot",
    colorName: "Black-navy, grey triangles",
    texture: "triangles",
    thickness: "regular",
  },
  {
    id: "sock-ms-navy",
    name: "M&S navy",
    color: "#16305a",
    colorName: "Dark navy",
    texture: "fine-rib",
    thickness: "regular",
  },
  {
    id: "sock-ms-dark-green",
    name: "M&S dark green",
    color: "#2F4A35",
    colorName: "Dark green",
    texture: "fine-rib",
    thickness: "regular",
    note: "Everyday",
  },
  {
    id: "sock-ms-black-triangle",
    name: "M&S black triangle",
    color: "#141414",
    motif: "#c8c8c8",
    accent: "#6f97a8",
    accentAt: "foot",
    colorName: "Black, grey triangles",
    texture: "triangles",
    thickness: "regular",
  },
  {
    id: "sock-ms-thick-black",
    name: "M&S thick black",
    color: "#141414",
    colorName: "Black",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-turquoise",
    name: "Turquoise",
    color: "#1fa8d6",
    colorName: "Turquoise",
    texture: "fine-rib",
    thickness: "thin",
    pop: "teal",
  },
  {
    id: "sock-orange",
    name: "Orange",
    color: "#f26a1b",
    colorName: "Orange",
    texture: "fine-rib",
    thickness: "thin",
    pop: "orange",
    note: "Two pairs",
  },
  {
    id: "sock-mint",
    name: "Mint",
    color: "#d6ecd2",
    colorName: "Mint",
    texture: "fine-rib",
    thickness: "thin",
    pop: "green",
  },
  {
    id: "sock-rust-red",
    name: "Rust-red with orange toe",
    color: "#c8432a",
    accent: "#f39a1e",
    accentAt: "foot",
    colorName: "Rust-red, orange toe",
    texture: "fine-rib",
    thickness: "thin",
    pop: "rust",
  },
  {
    id: "sock-navy",
    name: "Navy M&S",
    color: "#141c3a",
    colorName: "Dark navy",
    texture: "fine-rib",
    thickness: "thin",
  },
  {
    id: "sock-burgundy-blue",
    name: "Burgundy and blue",
    color: "#7a1f3d",
    accent: "#2a4d8f",
    accentAt: "foot",
    colorName: "Burgundy, blue foot",
    texture: "fine-rib",
    thickness: "thin",
    pop: "red",
  },
  {
    id: "sock-ps-teal",
    name: "Paul Smith teal",
    color: "#2f6f78",
    accent: "#9eb0c0",
    accentAt: "foot",
    accentTexture: "stripe",
    colorName: "Teal, grey-blue foot",
    texture: "rib",
    thickness: "thick",
    pop: "teal",
  },
  {
    id: "sock-ps-blue-red",
    name: "Paul Smith blue/red",
    color: "#3a4fc4",
    accent: "#c0392b",
    accentAt: "foot",
    accentTexture: "stripe",
    colorName: "Royal blue, red toe",
    texture: "rib",
    thickness: "thick",
    pop: "red",
  },
  {
    id: "sock-matcha",
    name: "Matcha",
    color: "#556b2f",
    colorName: "Olive green",
    texture: "rib",
    thickness: "thick",
    pop: "green",
  },
  {
    id: "sock-mocha",
    name: "Mocha",
    color: "#5a3e30",
    colorName: "Dark brown",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-latte",
    name: "Latte",
    color: "#c49a63",
    colorName: "Tan",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-vanilla",
    name: "Vanilla",
    color: "#efe3c8",
    colorName: "Cream",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-earl-grey",
    name: "Earl Grey",
    color: "#b9c6d6",
    colorName: "Pale blue-grey",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-americano",
    name: "Americano",
    color: "#151515",
    colorName: "Black",
    texture: "rib",
    thickness: "thick",
  },
  {
    id: "sock-milk",
    name: "Milk",
    color: "#f4f4f2",
    colorName: "White",
    texture: "rib",
    thickness: "thick",
  },
];

export const LATTE_SOCK_IDS = [
  "sock-matcha",
  "sock-mocha",
  "sock-latte",
  "sock-vanilla",
  "sock-earl-grey",
  "sock-americano",
  "sock-milk",
] as const;

export function isTrouser(item: Item): item is Trouser {
  return "group" in item;
}

export function isCoat(item: Item): item is Coat {
  return "length" in item;
}

export function isSock(item: Item): item is Sock {
  return "thickness" in item;
}
