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

export type NamedFile = { name: string; bytes: Uint8Array };

type HtmlTag = {
  name: string;
  attrs: Record<string, string>;
  start: number;
  openEnd: number;
  selfClosing: boolean;
};

const VOID_TAGS = new Set(["img", "br", "meta", "link", "hr", "input"]);

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
}

function visibleText(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function nextTag(html: string, from: number): HtmlTag | null {
  const match = /<([a-zA-Z][\w:-]*)([^>]*)>/g;
  match.lastIndex = from;
  const found = match.exec(html);
  if (!found || found.index < from) return null;
  const attrs: Record<string, string> = {};
  const attrRe = /([:@\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const attr of found[2].matchAll(attrRe)) {
    attrs[attr[1].toLowerCase()] = decodeEntities(attr[2] ?? attr[3] ?? attr[4] ?? "");
  }
  const name = found[1].toLowerCase();
  return {
    name,
    attrs,
    start: found.index,
    openEnd: found.index + found[0].length,
    selfClosing: found[0].endsWith("/>") || VOID_TAGS.has(name),
  };
}

function readElement(html: string, tag: HtmlTag): { html: string; next: number } {
  if (tag.selfClosing) return { html: "", next: tag.openEnd };
  let depth = 1;
  let cursor = tag.openEnd;
  while (cursor < html.length && depth > 0) {
    const next = nextTag(html, cursor);
    if (!next) return { html: html.slice(tag.openEnd), next: html.length };
    const between = html.slice(cursor, next.start);
    const closeAt = between.search(new RegExp(`</${tag.name}\\s*>`, "i"));
    if (closeAt !== -1 && (next.start > cursor + closeAt)) {
      const abs = cursor + closeAt;
      depth -= 1;
      if (depth === 0) return { html: html.slice(tag.openEnd, abs), next: html.indexOf(">", abs) + 1 };
      cursor = html.indexOf(">", abs) + 1;
      continue;
    }
    if (next.name === tag.name && !next.selfClosing) depth += 1;
    cursor = next.openEnd;
  }
  return { html: html.slice(tag.openEnd), next: html.length };
}

function eachElement(html: string, pred: (tag: HtmlTag) => boolean): string[] {
  const found: string[] = [];
  let cursor = 0;
  while (cursor < html.length) {
    const tag = nextTag(html, cursor);
    if (!tag) break;
    if (pred(tag)) {
      const inner = readElement(html, tag);
      found.push(inner.html);
      cursor = Math.max(inner.next, tag.openEnd);
      continue;
    }
    cursor = tag.openEnd;
  }
  return found;
}

function hasClass(tag: HtmlTag, name: string): boolean {
  return (tag.attrs.class ?? "").split(/\s+/).includes(name);
}

function propValues(html: string, prop: string): string[] {
  const values: string[] = [];
  let cursor = 0;
  while (cursor < html.length) {
    const tag = nextTag(html, cursor);
    if (!tag) break;
    if ((tag.attrs.itemprop ?? "").toLowerCase() === prop.toLowerCase()) {
      if (tag.name === "a") {
        values.push(tag.attrs.href || visibleText(readElement(html, tag).html));
      } else if (tag.selfClosing) {
        values.push(tag.attrs.src || tag.attrs.content || tag.attrs.href || "");
      } else {
        values.push(visibleText(readElement(html, tag).html));
      }
      cursor = readElement(html, tag).next;
      continue;
    }
    cursor = tag.openEnd;
  }
  return values.map((value) => value.trim()).filter(Boolean);
}

function classInner(html: string, className: string): string {
  return eachElement(html, (tag) => hasClass(tag, className))[0] ?? "";
}

function parseRating(text: string): number {
  const stars = text.match(/★/g);
  if (stars?.length) return Math.max(0, Math.min(5, stars.length));
  const num = Number((text.match(/\d+(?:[.,]\d+)?/)?.[0] ?? "").replace(",", "."));
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(5, Math.round(num)));
}

function headingText(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.endsWith(":") && !/^\d/.test(trimmed);
}

function ingredientLines(box: string): string[] {
  const lines: string[] = [];
  let cursor = 0;
  while (cursor < box.length) {
    const tag = nextTag(box, cursor);
    if (!tag) break;
    const heading = tag.name === "h3" && hasClass(tag, "subhead");
    const line = tag.name === "p" && (hasClass(tag, "line") || tag.attrs.itemprop === "recipeIngredient");
    if (heading || line) {
      const inner = readElement(box, tag);
      let text = visibleText(inner.html);
      if (heading && text && !text.endsWith(":")) text = `${text}:`;
      if (text) lines.push(text);
      cursor = Math.max(inner.next, tag.openEnd);
      continue;
    }
    cursor = tag.openEnd;
  }
  if (lines.length > 0) return lines;
  return propValues(box, "recipeIngredient");
}

function directionLines(box: string): string[] {
  const lines = propValues(box, "recipeInstructions");
  if (lines.length > 0) return lines;
  return eachElement(box, (tag) => tag.name === "p")
    .map(visibleText)
    .filter(Boolean);
}

function boxBody(scope: string, className: string): string {
  const box = classInner(scope, className);
  if (!box) return "";
  return visibleText(box.replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, " "));
}

function imageSource(scope: string): string {
  let cursor = 0;
  while (cursor < scope.length) {
    const tag = nextTag(scope, cursor);
    if (!tag) break;
    if (tag.name === "img" && (tag.attrs.itemprop === "image" || hasClass(tag, "photo"))) return tag.attrs.src ?? "";
    cursor = tag.openEnd;
  }
  return "";
}

function bytesToDataUrl(bytes: Uint8Array, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "jpg";
  const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "webp" ? "image/webp" : "image/jpeg";
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function normalPath(value: string): string {
  return decodeURIComponent(value.split("?")[0] ?? value)
    .replace(/\\/g, "/")
    .replace(/^\.?\//, "")
    .replace(/\/+/g, "/")
    .toLowerCase();
}

function findPhoto(htmlPath: string, src: string, files: NamedFile[]): Uint8Array | null {
  if (!src) return null;
  if (src.startsWith("data:")) {
    const payload = src.slice(src.indexOf(",") + 1).replace(/\s/g, "");
    const binary = atob(payload);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }
  const images = files.filter((file) => /\.(jpe?g|png|gif|webp)$/i.test(file.name));
  const clean = normalPath(src);
  const dir = normalPath(htmlPath).split("/").slice(0, -1).join("/");
  const joined = dir ? `${dir}/${clean}` : clean;
  const base = clean.split("/").pop() ?? "";
  const byPath = new Map(images.map((file) => [normalPath(file.name), file.bytes]));
  const direct = byPath.get(joined) ?? byPath.get(clean);
  if (direct) return direct;
  const tail = [...byPath.entries()].find(([path]) => path.endsWith(`/${clean}`) || path.endsWith(clean));
  if (tail) return tail[1];
  const sameName = images.filter((file) => normalPath(file.name).split("/").pop() === base);
  return sameName.length === 1 ? sameName[0].bytes : null;
}

function recipeFromPaprikaHtml(html: string, htmlPath: string, files: NamedFile[]): { recipe: Recipe; photo?: { id: string; dataUrl: string } } | null {
  const scope = classInner(html, "recipe") || html;
  const name = visibleText(eachElement(scope, (tag) => tag.name === "h1")[0] ?? "") || propValues(scope, "name")[0] || "";
  if (!name) return null;
  const info = classInner(scope, "infobox") || scope;
  const author = propValues(info, "author")[0] ?? "";
  const url = propValues(info, "url")[0] ?? "";
  const prep = propValues(info, "prepTime")[0] ?? "";
  const cook = propValues(info, "cookTime")[0] ?? "";
  const total = propValues(info, "totalTime")[0] ?? "";
  const difficulty = propValues(info, "difficulty")[0] ?? "";
  const yieldText = propValues(info, "recipeYield")[0] ?? "";
  const categories = propValues(scope, "recipeCategory").flatMap((item) => item.split(",").map((part) => part.trim()).filter(Boolean));
  const ratingBox = classInner(scope, "rating");
  const rating = parseRating(propValues(ratingBox || scope, "ratingValue")[0] ?? ratingBox);
  const lines = ingredientLines(classInner(scope, "ingredients") || classInner(scope, "ingredientsbox") || scope);
  const steps = directionLines(classInner(scope, "directions") || classInner(scope, "directionsbox") || "");
  const notes = boxBody(scope, "notes");
  const nutrition = boxBody(scope, "nutrition");
  const extra = [
    author && url ? `Source: ${author}` : "",
    difficulty ? `Difficulty: ${difficulty}` : "",
    total ? `Total time: ${total}` : "",
    nutrition ? `Nutrition: ${nutrition}` : "",
  ].filter(Boolean);
  const recipe = recipeFromFields({
    name,
    ingredients: lines.join("\n"),
    directions: steps.join("\n"),
    notes: [notes, ...extra].filter(Boolean).join("\n\n"),
    servings: yieldText.match(/\d+/)?.[0] ?? 2,
    prep,
    cook,
    categories,
    rating,
    sourceUrl: url || author,
  });
  lines.forEach((line, index) => {
    if (!headingText(line)) return;
    const ingredient = recipe.ingredients[index];
    if (ingredient) ingredient.aisle = "";
  });
  const src = imageSource(scope);
  const bytes = findPhoto(htmlPath, src, files);
  if (bytes && src) {
    const ext = src.startsWith("data:image/png") || /\.png($|\?)/i.test(src) ? "png" : src.startsWith("data:image/webp") || /\.webp($|\?)/i.test(src) ? "webp" : src.startsWith("data:image/gif") || /\.gif($|\?)/i.test(src) ? "gif" : "jpg";
    recipe.imagePath = `recipes/images/${recipe.id}.${ext}`;
    return { recipe, photo: { id: recipe.imagePath, dataUrl: src.startsWith("data:") ? src : bytesToDataUrl(bytes, src) } };
  }
  return { recipe };
}

function knownSources(existing: Recipe[]): Set<string> {
  return new Set(existing.map((recipe) => normaliseKey(recipe.name, recipe.sourceUrl)));
}

export function importPaprikaHtml(files: NamedFile[], existing: Recipe[]): PaprikaSummary {
  const known = knownSources(existing);
  const summary: PaprikaSummary = { imported: [], photos: [], skipped: 0, failed: 0 };
  const htmlFiles = files.filter((file) => /\.html?$/i.test(file.name) && !file.name.includes("__MACOSX"));
  for (const file of htmlFiles) {
    let text = "";
    try {
      text = strFromU8(file.bytes);
    } catch {
      summary.failed += 1;
      continue;
    }
    const scopes = eachElement(text, (tag) => tag.name === "div" && hasClass(tag, "recipe"));
    const documents = scopes.length > 0 ? scopes.map((scope) => `<div class="recipe">${scope}</div>`) : [text];
    for (const document of documents) {
      const parsed = recipeFromPaprikaHtml(document, file.name, files);
      if (!parsed) {
        summary.failed += 1;
        continue;
      }
      const source = parsed.recipe.sourceUrl;
      const author = parsed.recipe.notes.match(/^Source: (.+)$/m)?.[1] ?? "";
      const keys = [source, author].map((item) => item.trim()).filter(Boolean);
      if (keys.some((item) => known.has(normaliseKey(parsed.recipe.name, item)))) {
        summary.skipped += 1;
        continue;
      }
      known.add(normaliseKey(parsed.recipe.name, source));
      if (author) known.add(normaliseKey(parsed.recipe.name, author));
      summary.imported.push(parsed.recipe);
      if (parsed.photo) summary.photos.push(parsed.photo);
    }
  }
  return summary;
}

export function expandImportFiles(name: string, bytes: Uint8Array): NamedFile[] {
  if (/\.zip$/i.test(name)) {
    try {
      return Object.entries(unzipSync(bytes))
        .filter(([path]) => !path.endsWith("/") && !path.includes("__MACOSX"))
        .map(([path, data]) => ({ name: path, bytes: data }));
    } catch {
      return [];
    }
  }
  return [{ name, bytes }];
}

export function uniqueId(name: string, taken: Set<string>): string {
  const base = slugify(name);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
