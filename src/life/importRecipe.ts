import { gunzipSync, strFromU8, unzipSync } from "fflate";
import { parseIngredientLine, parseMinutes } from "./measure";
import { RECIPE_SCHEMA, newId, type Ingredient, type Recipe, type MethodStep } from "./types";

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "recipe";
}

export function blankRecipe(name = ""): Recipe {
  const now = new Date().toISOString();
  return {
    schema: RECIPE_SCHEMA,
    id: slugify(name || "recipe"),
    name,
    servings: 2,
    prepMinutes: null,
    cookMinutes: null,
    categories: [],
    tags: [],
    rating: 0,
    favourite: false,
    notes: "",
    sourceUrl: "",
    ingredients: [],
    steps: [],
    makeAhead: [],
    createdAt: now,
    updatedAt: now,
  };
}

function stepsFrom(text: string): MethodStep[] {
  return text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean)
    .map((line) => ({ id: newId("step"), text: stripTags(line) }));
}

function ingredientsFrom(text: string): Ingredient[] {
  return text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseIngredientLine);
}

function stripTags(value: string): string {
  return value.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();
}

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => asText(item)).filter(Boolean);
  if (typeof value === "string") return value.split(",").map((item) => item.trim()).filter(Boolean);
  return [];
}

export function normaliseKey(name: string, source: string): string {
  return `${name.trim().toLowerCase()}|${source.trim().toLowerCase()}`;
}

export function recipeFromFields(fields: {
  name: string;
  ingredients?: string;
  directions?: string;
  notes?: string;
  servings?: string | number;
  prep?: string | number | null;
  cook?: string | number | null;
  categories?: unknown;
  rating?: number;
  sourceUrl?: string;
  imageDataUrl?: string;
}): Recipe {
  const recipe = blankRecipe(fields.name.trim() || "Untitled");
  recipe.id = slugify(recipe.name);
  recipe.ingredients = fields.ingredients ? ingredientsFrom(fields.ingredients) : [];
  recipe.steps = fields.directions ? stepsFrom(fields.directions) : [];
  recipe.notes = fields.notes?.trim() ?? "";
  const servings = typeof fields.servings === "number" ? fields.servings : Number(fields.servings);
  recipe.servings = Number.isFinite(servings) && servings > 0 ? servings : 2;
  recipe.prepMinutes = parseMinutes(fields.prep);
  recipe.cookMinutes = parseMinutes(fields.cook);
  recipe.categories = asList(fields.categories);
  recipe.rating = Math.max(0, Math.min(5, Math.round(fields.rating ?? 0)));
  recipe.sourceUrl = fields.sourceUrl?.trim() ?? "";
  if (fields.imageDataUrl) recipe.imagePath = `recipes/images/${recipe.id}.jpg`;
  return recipe;
}

type JsonLd = Record<string, unknown>;

function isRecipeType(value: unknown): boolean {
  const types = Array.isArray(value) ? value : [value];
  return types.some((type) => String(type).toLowerCase().includes("recipe"));
}

function howToText(value: unknown): string {
  if (typeof value === "string") return stripTags(value);
  if (!value || typeof value !== "object") return "";
  const step = value as JsonLd;
  return stripTags(asText(step.text || step.name));
}

export function recipesFromJsonLd(data: unknown): Recipe[] {
  const found: JsonLd[] = [];
  const visit = (node: unknown) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node !== "object") return;
    const record = node as JsonLd;
    if (isRecipeType(record["@type"])) found.push(record);
    if (record["@graph"]) visit(record["@graph"]);
  };
  visit(data);
  return found.map((record) => {
    const ingredientText = (Array.isArray(record.recipeIngredient) ? record.recipeIngredient : [])
      .map((item) => asText(item))
      .join("\n");
    const instructionText = (Array.isArray(record.recipeInstructions) ? record.recipeInstructions : [record.recipeInstructions])
      .map(howToText)
      .filter(Boolean)
      .join("\n");
    const image = Array.isArray(record.image) ? record.image[0] : record.image;
    const imageUrl = typeof image === "string" ? image : asText((image as JsonLd | undefined)?.url);
    const recipe = recipeFromFields({
      name: asText(record.name) || "Imported recipe",
      ingredients: ingredientText,
      directions: instructionText,
      notes: asText(record.description),
      servings: asText(record.recipeYield).match(/\d+/)?.[0] ?? 2,
      prep: asText(record.prepTime),
      cook: asText(record.cookTime),
      categories: record.recipeCategory,
      rating: Number((record.aggregateRating as JsonLd | undefined)?.ratingValue ?? 0),
      sourceUrl: asText(record.url || record.mainEntityOfPage),
    });
    if (imageUrl) recipe.imageUrl = imageUrl;
    const keywords = asText(record.keywords);
    if (keywords) recipe.tags = keywords.split(",").map((tag) => tag.trim()).filter(Boolean);
    return recipe;
  });
}

export function recipesFromHtml(html: string): Recipe[] {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const recipes: Recipe[] = [];
  for (const block of blocks) {
    try {
      recipes.push(...recipesFromJsonLd(JSON.parse(block[1])));
    } catch {
      /* A page can carry broken JSON-LD beside a real recipe. */
    }
  }
  return recipes;
}

export function recipeFromPasted(text: string): Recipe | null {
  const fromMarkup = recipesFromHtml(text);
  if (fromMarkup.length > 0) return fromMarkup[0];
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const name = lines.find(Boolean);
  if (!name) return null;
  const blank = lines.findIndex((line, index) => index > 0 && line === "");
  const head = lines.slice(1, blank === -1 ? 1 : blank).filter(Boolean);
  const rest = blank === -1 ? lines.slice(1) : lines.slice(blank + 1);
  const ingredientLines = rest.length > head.length ? head : rest.filter((line) => /\d/.test(line)).slice(0, 40);
  const stepLines = rest.filter((line) => line && !ingredientLines.includes(line));
  return recipeFromFields({
    name,
    ingredients: (ingredientLines.length ? ingredientLines : head).join("\n"),
    directions: (stepLines.length ? stepLines : rest).join("\n"),
  });
}

type PaprikaRaw = {
  name?: string;
  ingredients?: string;
  directions?: string;
  notes?: string;
  servings?: string | number;
  prep_time?: string;
  cook_time?: string;
  categories?: unknown;
  rating?: number;
  photo_data?: string;
  source_url?: string;
  source?: string;
};

function photoUrl(photo: string | undefined): string | undefined {
  if (!photo) return undefined;
  if (photo.startsWith("data:")) return photo;
  return `data:image/jpeg;base64,${photo.replace(/\s/g, "")}`;
}

export type PaprikaSummary = {
  imported: Recipe[];
  photos: Array<{ id: string; dataUrl: string }>;
  skipped: number;
  failed: number;
};

function decodeEntry(bytes: Uint8Array): PaprikaRaw | null {
  const asText = (value: Uint8Array) => {
    const text = strFromU8(value);
    return JSON.parse(text) as PaprikaRaw;
  };
  try {
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) return asText(gunzipSync(bytes));
    return asText(bytes);
  } catch {
    try {
      return asText(gunzipSync(bytes));
    } catch {
      return null;
    }
  }
}

export function importPaprika(bytes: Uint8Array, existing: Recipe[]): PaprikaSummary {
  const known = new Set(existing.map((recipe) => normaliseKey(recipe.name, recipe.sourceUrl)));
  const summary: PaprikaSummary = { imported: [], photos: [], skipped: 0, failed: 0 };
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    summary.failed += 1;
    return summary;
  }
  for (const [name, data] of Object.entries(entries)) {
    if (name.endsWith("/") || name.startsWith("__MACOSX")) continue;
    const raw = decodeEntry(data);
    if (!raw?.name) {
      summary.failed += 1;
      continue;
    }
    const sourceUrl = raw.source_url || raw.source || "";
    const key = normaliseKey(raw.name, sourceUrl);
    if (known.has(key)) {
      summary.skipped += 1;
      continue;
    }
    known.add(key);
    const dataUrl = photoUrl(raw.photo_data);
    const recipe = recipeFromFields({
      name: raw.name,
      ingredients: raw.ingredients,
      directions: raw.directions,
      notes: raw.notes,
      servings: raw.servings,
      prep: raw.prep_time,
      cook: raw.cook_time,
      categories: raw.categories,
      rating: raw.rating,
      sourceUrl,
      imageDataUrl: dataUrl,
    });
    summary.imported.push(recipe);
    if (dataUrl && recipe.imagePath) summary.photos.push({ id: recipe.imagePath, dataUrl });
  }
  return summary;
}

export function uniqueId(name: string, taken: Set<string>): string {
  const base = slugify(name);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
