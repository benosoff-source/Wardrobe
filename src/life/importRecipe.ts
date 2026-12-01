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

const STEP_START =
  /^(heat|bake|mix|stir|add|pour|cook|roast|fry|chop|slice|place|put|whisk|boil|simmer|preheat|serve|leave|rest|cover|season|fold|roll|grease|line|transfer|remove|set|bring|combine|spread|cut|wash|drain|toss|grill|steam|knead|prove|chill|cool|melt|brown|saute|sauté)\b/i;

function cleanImportLines(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((line) => line && !/^(https?:\/\/\S+)$/i.test(line) && !/^\d{1,2}:\d{2}(?::\d{2})?\b/.test(line));
}

function headingKind(line: string): "ingredients" | "steps" | "notes" | null {
  const bare = line.replace(/:$/, "").trim();
  if (/^(ingredients?|you(?:'|’)ll need)$/i.test(bare)) return "ingredients";
  if (/^(method|directions?|instructions?|steps?|how to(?: make)?)$/i.test(bare)) return "steps";
  if (/^(notes?|tips?)$/i.test(bare)) return "notes";
  return null;
}

function headingText(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.endsWith(":") && !/^\d/.test(trimmed);
}

function looksLikeIngredient(line: string): boolean {
  if (headingText(line)) return true;
  if (STEP_START.test(line)) return false;
  if (/^(\d|[¼½¾⅓⅔⅛])/.test(line)) return true;
  return line.length < 48 && !/[.!?]$/.test(line);
}

/**
 * One parser for pasted text, a video description, and words read from a photo.
 * Headings win when they are present. Otherwise a quantity line is an ingredient and a sentence is a step.
 */
export function recipeFromText(
  text: string,
  extras: { name?: string; sourceUrl?: string; imageUrl?: string; notes?: string } = {},
): Recipe | null {
  const lines = cleanImportLines(text);
  let name = extras.name?.trim() ?? "";
  let servings = "";
  let prep = "";
  let cook = "";
  const buckets: Record<"ingredients" | "steps" | "notes" | "body", string[]> = {
    ingredients: [],
    steps: [],
    notes: [],
    body: [],
  };
  let section: "ingredients" | "steps" | "notes" | "body" = "body";
  let seenHeading = false;
  for (const line of lines) {
    const kind = headingKind(line);
    if (kind) {
      section = kind;
      seenHeading = true;
      continue;
    }
    if (name && line.toLowerCase() === name.toLowerCase()) continue;
    const serve = line.match(/^(?:serves|servings?|yield)\s*:?\s*(\d+)/i);
    if (serve) {
      servings = serve[1];
      continue;
    }
    const prepMatch = line.match(/^prep(?:\s*time)?\s*:?\s*(.+)$/i);
    if (prepMatch) {
      prep = prepMatch[1];
      continue;
    }
    const cookMatch = line.match(/^cook(?:\s*time)?\s*:?\s*(.+)$/i);
    if (cookMatch) {
      cook = cookMatch[1];
      continue;
    }
    if (!name && section === "body") {
      name = line;
      continue;
    }
    buckets[section].push(line);
  }
  if (!seenHeading) {
    for (const line of buckets.body) {
      (looksLikeIngredient(line) ? buckets.ingredients : buckets.steps).push(line);
    }
    buckets.body = [];
  }
  if (!name) return null;
  const recipe = recipeFromFields({
    name,
    ingredients: buckets.ingredients.join("\n"),
    directions: buckets.steps.join("\n"),
    notes: [extras.notes, buckets.notes.join("\n")].filter(Boolean).join("\n\n"),
    servings: servings || undefined,
    prep,
    cook,
    sourceUrl: extras.sourceUrl,
  });
  if (extras.imageUrl) recipe.imageUrl = extras.imageUrl;
  return recipe;
}

export function recipeFromPasted(text: string): Recipe | null {
  const fromMarkup = recipesFromHtml(text);
  if (fromMarkup.length > 0) return fromMarkup[0];
  return recipeFromText(text);
}

export function draftFromPage(body: string, pageUrl: string): Recipe | null {
  const found = recipesFromHtml(body)[0] ?? recipeFromText(body, { sourceUrl: pageUrl });
  if (!found) return null;
  if (!found.sourceUrl) found.sourceUrl = pageUrl;
  return found;
}

async function tryFetch(fetchImpl: typeof fetch, url: string, init?: RequestInit): Promise<string | null> {
  try {
    const response = await fetchImpl(url, init);
    if (!response.ok) return null;
    const text = await response.text();
    return text.trim() ? text : null;
  } catch {
    return null;
  }
}

/** Direct fetch first. If the browser is blocked, ask the public reader at r.jina.ai. */
export async function readRecipePage(url: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const direct = await tryFetch(fetchImpl, url);
  if (direct) return direct;
  const reader = `https://r.jina.ai/${url}`;
  const html = await tryFetch(fetchImpl, reader, { headers: { Accept: "text/html", "X-Return-Format": "html" } });
  if (html) return html;
  const markdown = await tryFetch(fetchImpl, reader);
  if (markdown) return markdown;
  throw new Error("Could not read that page. The site blocked the browser, and the backup reader failed too.");
}

export function youtubeVideoUrl(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be" && parsed.pathname.length > 1) return parsed.toString();
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.searchParams.get("v")) return parsed.toString();
      if (/^\/(shorts|embed)\//.test(parsed.pathname)) return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export async function draftFromYouTube(url: string, fetchImpl: typeof fetch = fetch): Promise<Recipe> {
  const video = youtubeVideoUrl(url) ?? url.trim();
  const oembed = await tryFetch(fetchImpl, `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(video)}`);
  let title = "";
  let thumbnail = "";
  if (oembed) {
    try {
      const data = JSON.parse(oembed) as { title?: string; thumbnail_url?: string };
      title = data.title?.trim() ?? "";
      thumbnail = data.thumbnail_url?.trim() ?? "";
    } catch {
      title = "";
    }
  }
  let description = "";
  try {
    description = await readRecipePage(video, fetchImpl);
  } catch {
    description = "";
  }
  const recipe = recipeFromText(description, { name: title || undefined, sourceUrl: video, imageUrl: thumbnail || undefined });
  if (!recipe) throw new Error("Could not read that video.");
  recipe.sourceUrl = video;
  if (thumbnail) recipe.imageUrl = thumbnail;
  if (title) recipe.name = title;
  recipe.id = slugify(recipe.name);
  return recipe;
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
