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
