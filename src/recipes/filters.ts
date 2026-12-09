import type { Recipe } from "../life/types";

const COURSE_RULES: Array<[string, RegExp]> = [
  ["Sauce", /^(sauces?|gravy|dressings?|condiments?|chutneys?|relish|marinades?)$/i],
  ["Baking", /^(baking|bread|pastry|cakes?|biscuits?|cookies?|sourdough)$/i],
  ["Dessert", /^(desserts?|puddings?|sweets?|ice cream|tarts?)$/i],
  ["Side", /^(sides?|salads?|accompaniments?)$/i],
  ["Starter", /^(starters?|appetisers?|appetizers?|soups?|first course|canap[eé]s?)$/i],
  ["Main", /^(mains?|dinners?|suppers?|lunches?|main course)$/i],
];

const COURSE_ORDER = ["Starter", "Main", "Side", "Dessert", "Baking", "Sauce"];

const PROTEIN_RULES: Array<[string, RegExp]> = [
  ["Beef", /\bbeef\b|\bsteak\b|\bbrisket\b/i],
  ["Lamb", /\blamb\b/i],
  ["Pork", /\bpork\b|\bbacon\b|\bham\b|\bsausage\b/i],
  ["Poultry/Birds", /\bchicken\b|\bturkey\b|\bduck\b|\bpoultry\b|\bgoose\b|\bpheasant\b/i],
  ["Fish", /\bfish\b|\bsalmon\b|\bcod\b|\bprawn\b|\bseafood\b|\btuna\b|\bhaddock\b|\bcrab\b|\bmussel\b/i],
  ["Game", /\bvenison\b|\brabbit\b|\bgame\b/i],
];

const MAIN_ORDER = ["Beef", "Lamb", "Pork", "Poultry/Birds", "Fish", "Game", "Vegetable/Vegetarian"];

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function courseFromCategory(category: string): string | null {
  for (const [label, rule] of COURSE_RULES) {
    if (rule.test(category)) return label;
  }
  return null;
}

const BOOK_COURSE_RULES: Array<[string, RegExp]> = [
  ["Sauce", /^(sauces?|gravy|dressings?|condiments?|chutneys?|relish|marinades?)$/i],
  ["Baking", /^(baking|bread|pastry|cakes?|biscuits?|cookies?|sourdough)$/i],
  ["Dessert", /^(desserts?|puddings?|sweets?|ice cream|tarts?)$/i],
  ["Side", /^(sides?|side dish(?:es)?|salads?|accompaniments?)$/i],
  ["Starter", /^(starters?|appetisers?|appetizers?|soups?|first course|canap[eé]s?)$/i],
  ["Main", /^(mains?|dinners?|suppers?|lunches?|main course)$/i],
];

/** When a recipe carries more than one course, the earlier one wins. A side or a canapé loses to a more specific course. */
const BOOK_COURSE_PRIORITY = ["Main", "Dessert", "Baking", "Sauce", "Starter", "Side"];

function bookCourseFromCategory(category: string): string | null {
  const value = category.trim();
  for (const [label, rule] of BOOK_COURSE_RULES) {
    if (rule.test(value)) return label;
  }
  return null;
}

function inferBookChapter(recipe: Recipe): string {
  const name = recipe.name;
  const text = `${name} ${recipe.categories.join(" ")}`;
  const savouryTart = /tarte?\s+tatin/i.test(name) || (/\bbeetroot\b/i.test(name) && /\btartes?\b/i.test(name));
  if (/\bbrines?\b/i.test(name)) return "Components";
  if (
    !savouryTart &&
    /\b(puddings?|cakes?|tarts?|tartes?|meringues?|mousses?|cheesecakes?|crème anglaise|creme anglaise|custards?)\b/i.test(name)
  ) {
    return "Dessert";
  }
  if (savouryTart || /\b(bolognese|pastas?|tagliatelle|gnocchi|risotto|lasagnes?|lasagnas?)\b/i.test(name)) return "Main";
  if (/\b(sauces?|dressings?|pickles?)\b/i.test(text) || /\boil\b/i.test(name)) return "Sauce";
  if (/\b(soups?|gazpacho)\b/i.test(text)) return "Starter";
  if (/\b(salads?|mash)\b/i.test(name)) return "Side";
  return "Other";
}

/**
 * The one chapter for the book view. A course tag anywhere in the categories wins.
 * Non-course tags are ignored. Nothing is written back onto the recipe.
 */
export function bookChapter(recipe: Recipe): { chapter: string; inferred: boolean } {
  const found = new Set<string>();
  for (const category of recipe.categories) {
    const course = bookCourseFromCategory(category);
    if (course) found.add(course);
  }
  const tagged = BOOK_COURSE_PRIORITY.find((label) => found.has(label));
  if (tagged) return { chapter: tagged, inferred: false };
  return { chapter: inferBookChapter(recipe), inferred: true };
}

/** Course labels that appear in this library, mapped from each recipe's categories. */
export function recipeCourses(recipe: Recipe): string[] {
  const mapped: string[] = [];
  const extra: string[] = [];
  for (const category of recipe.categories) {
    const course = courseFromCategory(category);
    if (course) mapped.push(course);
    else extra.push(category.trim());
  }
  return unique([...mapped, ...extra]);
}

export function courseOptions(recipes: Recipe[]): string[] {
  const found = unique(recipes.flatMap(recipeCourses));
  const known = COURSE_ORDER.filter((label) => found.includes(label));
  const rest = found.filter((label) => !COURSE_ORDER.includes(label)).sort((a, b) => a.localeCompare(b));
  return [...known, ...rest];
}

/** Main-ingredient groups found in the name, categories, or ingredient lines. */
export function recipeMains(recipe: Recipe): string[] {
  const haystack = [recipe.name, ...recipe.categories, ...recipe.ingredients.map((item) => item.item)].join("\n");
  const nameAndCategories = [recipe.name, ...recipe.categories].join("\n");
  const found = PROTEIN_RULES.filter(([, rule]) => rule.test(haystack)).map(([label]) => label);
  if (/\bvegetarian\b|\bvegan\b|\bvegetable\b/i.test(nameAndCategories)) found.push("Vegetable/Vegetarian");
  return unique(found);
}

export function mainOptions(recipes: Recipe[]): string[] {
  const found = unique(recipes.flatMap(recipeMains));
  const known = MAIN_ORDER.filter((label) => found.includes(label));
  const rest = found.filter((label) => !MAIN_ORDER.includes(label)).sort((a, b) => a.localeCompare(b));
  return [...known, ...rest];
}

function chefFromNotes(notes: string): string {
  for (const line of notes.split(/\r?\n/)) {
    const match = line.trim().match(/^source\s*:\s*(.+)$/i);
    if (!match) continue;
    const value = match[1].trim();
    if (value) return value;
  }
  return "";
}

function chefFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const SITE_NAMES: Record<string, string> = {
  "allrecipes.com": "Allrecipes",
  "bbcgoodfood.com": "BBC Good Food",
  "bbc.co.uk": "BBC",
  "bbc.com": "BBC",
  "foodnetwork.com": "Food Network",
  "foodnetwork.co.uk": "Food Network",
  "seriouseats.com": "Serious Eats",
  "bonappetit.com": "Bon Appétit",
  "cooking.nytimes.com": "NYT Cooking",
  "nytimes.com": "New York Times",
  "theguardian.com": "The Guardian",
  "guardian.co.uk": "The Guardian",
  "jamieoliver.com": "Jamie Oliver",
  "ottolenghi.co.uk": "Ottolenghi",
  "deliaonline.com": "Delia Online",
  "nigella.com": "Nigella",
  "deliciousmagazine.co.uk": "Delicious",
  "olivemagazine.com": "Olive",
  "greatbritishchefs.com": "Great British Chefs",
  "waitrose.com": "Waitrose",
  "tesco.com": "Tesco",
  "sainsburys.co.uk": "Sainsbury's",
  "mob.co.uk": "Mob",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "rickstein.com": "Rick Stein",
  "channel4.com": "Channel 4",
  "epicurious.com": "Epicurious",
  "simplyrecipes.com": "Simply Recipes",
  "recipetineats.com": "RecipeTin Eats",
  "thekitchn.com": "The Kitchn",
  "food52.com": "Food52",
  "halfbakedharvest.com": "Half Baked Harvest",
  "budgetbytes.com": "Budget Bytes",
  "skinnytaste.com": "Skinnytaste",
  "minimalistbaker.com": "Minimalist Baker",
  "cookieandkate.com": "Cookie and Kate",
  "goodhousekeeping.com": "Good Housekeeping",
  "delish.com": "Delish",
  "taste.com.au": "Taste",
};

const CHEF_STOP = /^(n\/?a|none|unknown|source|recipe|adapted|notes?|ingredients?|method|serves|servings|prep|cook|http|https|www)$/i;
const NAME_WORD = /^(?:[A-ZÀ-ÖØ-Þ][\p{L}'’.-]*|de|da|di|du|van|von|la|le|of|and|&)$/u;

function looksLikeDomain(value: string): boolean {
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(value);
}

function looksLikeName(value: string): boolean {
  const words = value.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 4 && words.every((word) => NAME_WORD.test(word)) && !CHEF_STOP.test(value);
}

function tidyDomain(host: string): string {
  const cleaned = host.toLowerCase().replace(/^www\./, "").split("/")[0];
  if (SITE_NAMES[cleaned]) return SITE_NAMES[cleaned];
  const label = cleaned.replace(/\.(co|com|org|net|uk|au|nz)\.[a-z]{2}$/i, "").replace(/\.[a-z]{2,}$/i, "");
  const stem = label.split(".").pop() ?? label;
  if (SITE_NAMES[stem]) return SITE_NAMES[stem];
  if (SITE_NAMES[`${stem}.com`]) return SITE_NAMES[`${stem}.com`];
  if (!stem || stem.length > 28) return "";
  return stem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function presentChef(value: string): string {
  const letters = [...value].filter((char) => /\p{L}/u.test(char));
  const uppers = letters.filter((char) => char !== char.toLowerCase() && char === char.toUpperCase());
  if (letters.length > 0 && uppers.length === 0) {
    return value
      .split(/\s+/)
      .map((word, index) => (index > 0 && /^(de|da|di|du|van|von|la|le|of|and)$/i.test(word) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
      .join(" ");
  }
  return value;
}

function keepChef(value: string): boolean {
  if (!value || value.length > 40) return false;
  if (!/\p{L}/u.test(value)) return false;
  if (/https?:|www\.|@/i.test(value)) return false;
  const words = value.split(/\s+/);
  if (words.length > 5) return false;
  if (CHEF_STOP.test(value)) return false;
  if (/^\d/.test(value)) return false;
  if (/\b(tbsp|tsp|grams?|minutes?|ingredients?|method|adapted)\b/i.test(value)) return false;
  return true;
}

/** Person or site name only. Cuts a source line down, tidies domains, and drops leftovers. */
export function normaliseChef(raw: string): string {
  let text = raw.replace(/https?:\/\/\S+/gi, " ").replace(/\bwww\.\S+/gi, " ");
  text = text.replace(/\s+/g, " ").trim().replace(/[\s|–—-]+$/g, "").trim();
  const cut = text.split(/\s+[–—]\s+|\s+-\s+|\s*\|\s*/)[0]?.trim() ?? "";
  if (cut) text = cut;
  const colon = text.indexOf(":");
  if (colon > 0) {
    const left = text.slice(0, colon).trim();
    if (!looksLikeName(left)) return "";
    text = left;
  }
  text = text.replace(/^[\s,;–—|.-]+|[\s,;–—|.-]+$/g, "").trim();
  if (looksLikeDomain(text)) text = tidyDomain(text);
  if (!keepChef(text)) return "";
  return presentChef(text);
}

function preferChefCasing(current: string, next: string): string {
  const rank = (value: string) => {
    const letters = [...value].filter((char) => /\p{L}/u.test(char));
    const uppers = letters.filter((char) => char !== char.toLowerCase() && char === char.toUpperCase()).length;
    if (letters.length > 1 && uppers === letters.length) return 1;
    if (uppers === 0) return 0;
    return 2;
  };
  return rank(next) > rank(current) ? next : current;
}

/**
 * Chef for the filter. Uses author when the file has one.
 * Otherwise reads a "Source:" line in notes, then the source URL's domain.
 * The name is normalised on the phone. Nothing is written back to life-data.
 */
export function recipeChef(recipe: Recipe): string {
  const author = recipe.author?.trim();
  const named = author ? normaliseChef(author) : "";
  if (named) return named;
  return normaliseChef(chefFromNotes(recipe.notes ?? "")) || normaliseChef(chefFromUrl(recipe.sourceUrl ?? ""));
}

export function sameChef(a: string, b: string): boolean {
  return a.localeCompare(b, "en", { sensitivity: "accent" }) === 0;
}

export type ChefOption = { name: string; count: number };

export function chefOptions(recipes: Recipe[]): ChefOption[] {
  const groups = new Map<string, ChefOption>();
  for (const recipe of recipes) {
    const name = recipeChef(recipe);
    if (!name) continue;
    const key = name.toLocaleLowerCase("en");
    const existing = groups.get(key);
    if (!existing) groups.set(key, { name, count: 1 });
    else {
      existing.count += 1;
      existing.name = preferChefCasing(existing.name, name);
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}
