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
    if (value && !/^https?:\/\//i.test(value)) return value;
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

/**
 * Chef for the filter. Uses author when the file has one.
 * Otherwise reads a "Source: Name" line in notes, then the source URL's domain.
 * This does not write anything back to life-data.
 */
export function recipeChef(recipe: Recipe): string {
  const author = recipe.author?.trim();
  if (author) return author;
  return chefFromNotes(recipe.notes ?? "") || chefFromUrl(recipe.sourceUrl ?? "");
}

export function chefOptions(recipes: Recipe[]): string[] {
  return unique(recipes.map(recipeChef)).sort((a, b) => a.localeCompare(b));
}
