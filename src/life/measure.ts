import { newId, type Ingredient } from "./types";

const UNIT_WORDS: Record<string, string> = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilo: "kg",
  kilos: "kg",
  ml: "ml",
  millilitre: "ml",
  millilitres: "ml",
  l: "l",
  litre: "l",
  litres: "l",
  liter: "l",
  liters: "l",
  tsp: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tbsp: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  cup: "cup",
  cups: "cup",
  pinch: "pinch",
  pinches: "pinch",
};

const AISLE_RULES: Array<[string, RegExp]> = [
  ["Produce", /tomato|onion|garlic|lemon|lime|herb|lettuce|potato|carrot|apple|ginger|chilli|pepper|cucumber|salad|spinach|mushroom|courgette|avocado|banana|berry|berries|fruit|vegetable/i],
  ["Dairy & eggs", /milk|butter|cheese|yogh?urt|cream|egg|crème|creme/i],
  ["Meat & fish", /chicken|beef|pork|lamb|mince|fish|salmon|prawn|bacon|sausage|steak|tofu/i],
  ["Bakery", /bread|flour|bun|pastry|tortilla|pitta|bagel/i],
  ["Tins & jars", /\btin\b|passata|bean|chickpea|tomato passata|coconut milk|stock/i],
  ["Dry goods", /pasta|rice|oat|sugar|lentil|noodle|couscous|quinoa|cereal/i],
  ["Spices", /salt|pepper|cumin|paprika|cinnamon|spice|oregano|thyme|bay|chilli flake/i],
  ["Oils & condiments", /oil|vinegar|sauce|mustard|honey|soy|ketchup|mayonnaise/i],
  ["Frozen", /frozen/i],
  ["Drink", /wine|beer|juice|water/i],
];

export function guessAisle(item: string): string {
  for (const [aisle, rule] of AISLE_RULES) {
    if (rule.test(item)) return aisle;
  }
  return "Other";
}

export function parseQuantity(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  const mixed = text.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = text.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const num = Number(text.replace(",", "."));
  return Number.isFinite(num) ? num : null;
}

/** A Paprika group heading, such as "For the pastry:", kept in the ingredient list. */
export function isIngredientHeading(ingredient: Pick<Ingredient, "quantity" | "unit" | "item">): boolean {
  return ingredient.quantity == null && ingredient.unit === "" && ingredient.item.trim().endsWith(":");
}

export function parseIngredientLine(line: string): Ingredient {
  const trimmed = line.trim().replace(/^[-*•]\s*/, "");
  const match = trimmed.match(/^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)?(?:\s+(.+))?$/);
  if (!match) {
    return { id: newId("ing"), quantity: null, unit: "", item: trimmed, aisle: guessAisle(trimmed) };
  }
  const quantity = parseQuantity(match[1].replace(/\s+/g, " "));
  const word = (match[2] ?? "").toLowerCase();
  const known = UNIT_WORDS[word] ?? "";
  const item = (known ? match[3] : [match[2], match[3]].filter(Boolean).join(" ")).trim();
  return { id: newId("ing"), quantity, unit: known, item, aisle: guessAisle(item) };
}

export function parseMinutes(value: string | number | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (!value) return null;
  const text = String(value);
  const iso = text.toUpperCase().match(/^PT(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?$/);
  if (iso && (iso[1] || iso[2] || iso[3])) {
    const hours = Number((iso[1] ?? "0").replace(",", "."));
    const mins = Number((iso[2] ?? "0").replace(",", "."));
    return Math.round(hours * 60 + mins);
  }
  const lower = text.toLowerCase();
  let minutes = 0;
  const hours = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?)/);
  const mins = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:minutes?|mins?)/);
  if (hours) minutes += Math.round(Number(hours[1].replace(",", ".")) * 60);
  if (mins) minutes += Math.round(Number(mins[1].replace(",", ".")));
  if (!hours && !mins) {
    const bare = lower.match(/(\d+)/);
    if (bare && lower.trim() === bare[1]) return Number(bare[1]);
  }
  return minutes > 0 ? minutes : null;
}

const FRACTIONS: Array<[number, string]> = [
  [0.25, "¼"],
  [1 / 3, "⅓"],
  [0.5, "½"],
  [2 / 3, "⅔"],
  [0.75, "¾"],
];

export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return "";
  const negative = value < 0;
  const abs = Math.abs(value);
  const rounded = Math.round(abs * 100) / 100;
  const whole = Math.floor(rounded + 1e-9);
  const frac = rounded - whole;
  let fraction = "";
  for (const [amount, label] of FRACTIONS) {
    if (Math.abs(frac - amount) < 0.04) {
      fraction = label;
      break;
    }
  }
  const body = fraction ? `${whole > 0 ? `${whole} ` : ""}${fraction}` : stripZeros(rounded);
  return `${negative ? "-" : ""}${body}`;
}

function stripZeros(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Scale a quantity, then fold grams and millilitres into kg and litres when it reads better. */
export function tidyMeasure(quantity: number | null, unit: string, factor: number): { quantity: number | null; unit: string } {
  if (quantity == null) return { quantity: null, unit };
  let next = quantity * factor;
  let u = unit;
  if (u === "g" && next >= 1000) {
    next /= 1000;
    u = "kg";
  } else if (u === "kg" && next > 0 && next < 1) {
    next *= 1000;
    u = "g";
  } else if (u === "ml" && next >= 1000) {
    next /= 1000;
    u = "l";
  } else if (u === "l" && next > 0 && next < 1) {
    next *= 1000;
    u = "ml";
  }
  return { quantity: Math.round(next * 100) / 100, unit: u };
}

export function formatMeasure(quantity: number | null, unit: string): string {
  if (quantity == null) return "";
  const amount = formatAmount(quantity);
  return unit ? `${amount} ${unit}` : amount;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  "¼": 0.25,
  "½": 0.5,
  "¾": 0.75,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
};

/** Mixed numbers, slash fractions, unicode fractions, then plain numbers. */
const AMOUNT_TOKEN = String.raw`(?:\d+\s+\d+\s*\/\s*\d+|\d+\s*[¼½¾⅓⅔]|[¼½¾⅓⅔]|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)`;

const NOT_A_COUNT =
  /^(?:(?:kg|g|grams?|ml|l|litres?|liters?|tsp|tbsp|teaspoons?|tablespoons?|cups?|oz|ounces?|lbs?|pints?|cm|mm|m|inches|inch|mins?|minutes?|hrs?|hours?|secs?|seconds?)\b|%|°|")/i;

function parseAmountToken(raw: string): number | null {
  const text = raw.trim();
  const mixedUnicode = text.match(/^(\d+)\s*([¼½¾⅓⅔])$/);
  if (mixedUnicode) return Number(mixedUnicode[1]) + (UNICODE_FRACTIONS[mixedUnicode[2] ?? ""] ?? 0);
  if (UNICODE_FRACTIONS[text] != null) return UNICODE_FRACTIONS[text] ?? null;
  return parseQuantity(text);
}

function followedByMeasureOrSize(rest: string): boolean {
  return NOT_A_COUNT.test(rest) || /^[cf]\b/i.test(rest) || /^degrees?\b/i.test(rest);
}

function isIngredientCount(text: string, start: number, token: string): boolean {
  const before = text.slice(0, start);
  const after = text.slice(start + token.length);
  if (/[A-Za-z0-9]$/.test(before)) return false;
  if (/^\d/.test(after)) return false;
  if (/\b(?:gas(?:\s+mark)?|no\.?|type)\s*$/i.test(before)) return false;
  if (/°\s*$/.test(before)) return false;

  const rest = after.replace(/^\s+/, "");
  if (!rest) return true;
  if (followedByMeasureOrSize(rest)) return false;

  const range = rest.match(new RegExp(String.raw`^[-–]\s*(${AMOUNT_TOKEN})`));
  if (range) {
    const afterRange = rest.slice(range[0].length).replace(/^\s+/, "");
    if (afterRange && followedByMeasureOrSize(afterRange)) return false;
  }

  // Pan sizes such as 8 x 21cm stay put. A count of tins, 2 x 400g, still scales.
  if (/^[x×]\s*\d/i.test(rest)) {
    const next = rest.replace(/^[x×]\s*/i, "");
    if (/^\d+(?:\s+\d+\s*\/\s*\d+|[.,]\d+)?\s*(?:cm|mm|m\b|inches|inch|")/i.test(next)) return false;
  }
  return true;
}

const COUNT_ADJECTIVES = new Set([
  "baby",
  "big",
  "black",
  "boneless",
  "brown",
  "chopped",
  "cooked",
  "crushed",
  "dried",
  "fresh",
  "frozen",
  "green",
  "ground",
  "large",
  "little",
  "med",
  "medium",
  "organic",
  "peeled",
  "raw",
  "red",
  "ripe",
  "skinless",
  "sliced",
  "small",
  "thick",
  "thin",
  "white",
  "whole",
  "young",
]);

const COUNT_MODIFIERS = new Set(["bay", "celery", "cherry", "plum", "spring", "vine"]);

const UNCOUNTABLE_NOUNS = new Set([
  "asparagus",
  "basil",
  "bread",
  "broccoli",
  "butter",
  "cabbage",
  "cheese",
  "chives",
  "chocolate",
  "citrus",
  "coriander",
  "couscous",
  "cream",
  "cress",
  "dill",
  "fish",
  "flour",
  "fruit",
  "garlic",
  "ginger",
  "honey",
  "hummus",
  "juice",
  "kale",
  "lettuce",
  "meat",
  "milk",
  "mint",
  "molasses",
  "mustard",
  "oats",
  "oil",
  "parsley",
  "pasta",
  "pepper",
  "quinoa",
  "rice",
  "salmon",
  "salt",
  "sauce",
  "spinach",
  "stock",
  "sugar",
  "trout",
  "vinegar",
  "water",
  "wine",
  "yeast",
  "yoghurt",
  "yogurt",
  "zest",
]);

const IRREGULAR_PLURALS: Record<string, string> = {
  anchovy: "anchovies",
  berry: "berries",
  cherry: "cherries",
  chilli: "chillies",
  chili: "chilies",
  half: "halves",
  knife: "knives",
  leaf: "leaves",
  loaf: "loaves",
  potato: "potatoes",
  tomato: "tomatoes",
};

const IRREGULAR_SINGULARS: Record<string, string> = Object.fromEntries(
  Object.entries(IRREGULAR_PLURALS).map(([singular, plural]) => [plural, singular]),
);

function matchCase(original: string, next: string): string {
  if (original === original.toUpperCase()) return next.toUpperCase();
  if (original[0] === original[0]?.toUpperCase()) return `${next[0]?.toUpperCase() ?? ""}${next.slice(1)}`;
  return next;
}

function looksPlural(word: string): boolean {
  const lower = word.toLowerCase();
  if (UNCOUNTABLE_NOUNS.has(lower) || IRREGULAR_PLURALS[lower]) return false;
  if (IRREGULAR_SINGULARS[lower]) return true;
  if (lower.endsWith("ss") || lower.endsWith("us") || lower.endsWith("is")) return false;
  return lower.endsWith("s");
}

function pluralizeNoun(word: string): string {
  const lower = word.toLowerCase();
  if (UNCOUNTABLE_NOUNS.has(lower) || looksPlural(word)) return word;
  const irregular = IRREGULAR_PLURALS[lower];
  if (irregular) return matchCase(word, irregular);
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(?:s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  return `${word}s`;
}

function singularizeNoun(word: string): string {
  const lower = word.toLowerCase();
  if (UNCOUNTABLE_NOUNS.has(lower) || !looksPlural(word)) return word;
  const irregular = IRREGULAR_SINGULARS[lower];
  if (irregular) return matchCase(word, irregular);
  if (/ies$/i.test(word) && word.length > 3) return `${word.slice(0, -3)}y`;
  if (/(?:ches|shes|xes|zes|oes|sses)$/i.test(word)) return word.slice(0, -2);
  if (/s$/i.test(word)) return word.slice(0, -1);
  return word;
}

function agreeNoun(word: string, count: number): string {
  return count > 1 ? pluralizeNoun(word) : singularizeNoun(word);
}

/** Make the counted noun agree with the scaled amount, leaving the rest of the phrase alone. */
function agreeCountedNoun(after: string, count: number): { text: string; consumed: number } {
  if (/^\s*[x×]\b/i.test(after)) return { text: "", consumed: 0 };

  const phrase = after.match(/^(\s+)((?:[A-Za-z]+(?:-[A-Za-z]+)?\s+)*)([A-Za-z]+(?:-[A-Za-z]+)?)/);
  if (!phrase) return { text: "", consumed: 0 };

  const leading = phrase[1] ?? "";
  const middle = phrase[2] ?? "";
  const first = phrase[3] ?? "";
  const words = `${middle}${first}`.trim().split(/\s+/);
  let nounIndex = 0;
  while (nounIndex < words.length - 1 && COUNT_ADJECTIVES.has(words[nounIndex]?.toLowerCase() ?? "")) nounIndex += 1;
  const head = words[nounIndex]?.toLowerCase() ?? "";
  if (nounIndex < words.length - 1 && (COUNT_MODIFIERS.has(head) || UNCOUNTABLE_NOUNS.has(head))) nounIndex += 1;

  const noun = words[nounIndex];
  if (!noun) return { text: "", consumed: 0 };
  words[nounIndex] = agreeNoun(noun, count);
  const rebuilt = `${leading}${words.join(" ")}`;
  return { text: rebuilt, consumed: phrase[0].length };
}

/**
 * Scale a count written in the ingredient name, such as "juice of 1 lemon".
 * Amounts already stored on the ingredient, group headings, and numbers that
 * are sizes, times, temperatures, or tin weights stay as written.
 */
export function scaleItemText(ingredient: Pick<Ingredient, "quantity" | "unit" | "item">, factor: number): string {
  const item = ingredient.item;
  if (ingredient.quantity != null) return item;
  if (!Number.isFinite(factor) || factor === 1) return item;
  if (isIngredientHeading(ingredient) || item.trim().endsWith(":")) return item;

  const pattern = new RegExp(AMOUNT_TOKEN, "g");
  let result = "";
  let last = 0;
  for (const match of item.matchAll(pattern)) {
    const token = match[0];
    const offset = match.index ?? 0;
    if (offset < last) continue;
    result += item.slice(last, offset);
    if (!isIngredientCount(item, offset, token)) {
      result += token;
      last = offset + token.length;
      continue;
    }
    const value = parseAmountToken(token);
    if (value == null || value <= 0) {
      result += token;
      last = offset + token.length;
      continue;
    }
    const scaled = Math.round(value * factor * 100) / 100;
    result += formatAmount(scaled);
    last = offset + token.length;
    const agreed = agreeCountedNoun(item.slice(last), scaled);
    result += agreed.text;
    last += agreed.consumed;
  }
  return result + item.slice(last);
}

/** Scale the stored measure and any count written in the item text. */
export function scaleIngredient(
  ingredient: Pick<Ingredient, "quantity" | "unit" | "item">,
  factor: number,
): { quantity: number | null; unit: string; item: string } {
  const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
  return { quantity: scaled.quantity, unit: scaled.unit, item: scaleItemText(ingredient, factor) };
}

export type FoundTimer = { label: string; seconds: number };

export function timersIn(text: string): FoundTimer[] {
  const found: FoundTimer[] = [];
  const pattern = /(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)/gi;
  for (const match of text.matchAll(pattern)) {
    const amount = Number(match[1].replace(",", "."));
    const unit = match[2].toLowerCase();
    const seconds = unit.startsWith("h") ? amount * 3600 : unit.startsWith("m") ? amount * 60 : amount;
    if (seconds > 0 && seconds < 24 * 3600) found.push({ label: match[0], seconds: Math.round(seconds) });
  }
  return found;
}
