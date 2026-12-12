import { slugify } from "../life/importRecipe";
import { dayLabel } from "../life/plan";
import { formatMeasure, isIngredientHeading, tidyMeasure } from "../life/measure";
import type { Recipe } from "../life/types";
import { menuBlurb } from "../life/menu";
import { distinctSteps, type ShareResult } from "./shareCard";

/** Paprika 3 recipe JSON, the document inside a gzipped `.paprikarecipe` entry. */
export type PaprikaRecipe = {
  uid: string;
  name: string;
  ingredients: string;
  directions: string;
  description: string;
  notes: string;
  nutritional_info: string;
  servings: string;
  difficulty: string;
  prep_time: string;
  cook_time: string;
  total_time: string;
  source: string;
  source_url: string;
  image_url: string;
  photo: string;
  photo_hash: string;
  photo_large: null;
  scale: null;
  hash: string;
  categories: string[];
  rating: number;
  created: string;
};

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  CRC_TABLE[index] = crc >>> 0;
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Gzip via stored deflate blocks. Valid gzip where `CompressionStream` is missing (older Safari). */
export function gzipStored(data: Uint8Array): Uint8Array {
  const blocks: Uint8Array[] = [new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff])];
  let cursor = 0;
  do {
    const take = Math.min(65535, data.length - cursor);
    const header = new Uint8Array(5 + take);
    header[0] = cursor + take >= data.length ? 0x01 : 0x00;
    header[1] = take & 0xff;
    header[2] = (take >> 8) & 0xff;
    const complement = take ^ 0xffff;
    header[3] = complement & 0xff;
    header[4] = (complement >> 8) & 0xff;
    header.set(data.subarray(cursor, cursor + take), 5);
    blocks.push(header);
    cursor += take;
  } while (cursor < data.length);
  const trailer = new Uint8Array(8);
  const view = new DataView(trailer.buffer);
  view.setUint32(0, crc32(data), true);
  view.setUint32(4, data.length >>> 0, true);
  blocks.push(trailer);
  return concat(blocks);
}

function bytesCopy(data: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  return copy;
}

async function gzipWithStreams(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytesCopy(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gzipUtf8(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text);
  if (typeof CompressionStream === "function") {
    try {
      return await gzipWithStreams(data);
    } catch {
      return gzipStored(data);
    }
  }
  return gzipStored(data);
}

/** One stored ZIP entry. Paprika reads the `.paprikarecipe` bytes and gunzips them. */
function zipStore(name: string, data: Uint8Array): Uint8Array {
  const crc = crc32(data);
  const nameBytes = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nameBytes.length + data.length);
  const localView = new DataView(local.buffer);
  localView.setUint32(0, 0x04034b50, true);
  localView.setUint16(4, 20, true);
  localView.setUint16(6, 0x0800, true);
  localView.setUint16(8, 0, true);
  localView.setUint16(10, 0, true);
  localView.setUint16(12, 33, true);
  localView.setUint32(14, crc, true);
  localView.setUint32(18, data.length, true);
  localView.setUint32(22, data.length, true);
  localView.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  local.set(data, 30 + nameBytes.length);

  const central = new Uint8Array(46 + nameBytes.length);
  const centralView = new DataView(central.buffer);
  centralView.setUint32(0, 0x02014b50, true);
  centralView.setUint16(4, 20, true);
  centralView.setUint16(6, 20, true);
  centralView.setUint16(8, 0x0800, true);
  centralView.setUint16(10, 0, true);
  centralView.setUint16(12, 0, true);
  centralView.setUint16(14, 33, true);
  centralView.setUint32(16, crc, true);
  centralView.setUint32(20, data.length, true);
  centralView.setUint32(24, data.length, true);
  centralView.setUint16(28, nameBytes.length, true);
  central.set(nameBytes, 46);

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, 1, true);
  endView.setUint16(10, 1, true);
  endView.setUint32(12, central.length, true);
  endView.setUint32(16, local.length, true);
  return concat([local, central, end]);
}

function mixHex(text: string): string {
  let a = 0x6d2b79f5;
  let b = 0x1b873593;
  let c = 0x85ebca6b;
  let d = 0xc2b2ae35;
  const source = text || "recipe";
  for (let index = 0; index < source.length; index += 1) {
    const code = source.charCodeAt(index);
    a = Math.imul(a ^ code, 0x9e3779b1);
    b = Math.imul(b ^ code, 0x85ebca6b);
    c = Math.imul(c ^ code, 0xc2b2ae35);
    d = Math.imul(d ^ (code + index), 0x27d4eb2f);
  }
  return [a, b, c, d].map((word) => (word >>> 0).toString(16).padStart(8, "0")).join("");
}

/** Stable uppercase UUID so importing the same recipe again updates one Paprika record. */
export function paprikaUid(id: string): string {
  const hex = mixHex(id).toUpperCase();
  const variant = (Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant.toString(16).toUpperCase()}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

function formatMinutes(value: number | null): string {
  if (value == null || value <= 0) return "";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  if (!minutes) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${minutes} min`;
}

function httpUrl(value: string | undefined): string {
  const text = value?.trim() ?? "";
  return /^https?:\/\//i.test(text) ? text : "";
}

function scaledCount(recipe: Recipe, servings: number): number {
  if (Number.isFinite(servings) && servings > 0) return servings;
  return recipe.servings > 0 ? recipe.servings : 1;
}

function servingsLabel(count: number): string {
  const shown = Number.isInteger(count) ? String(count) : String(Math.round(count * 100) / 100);
  return count === 1 ? "1 serving" : `${shown} servings`;
}

function sourceOf(recipe: Recipe): string {
  const author = recipe.author?.trim();
  if (author) return author;
  for (const line of (recipe.notes ?? "").split(/\r?\n/)) {
    const match = line.trim().match(/^source\s*:\s*(.+)$/i);
    if (match?.[1].trim()) return match[1].trim();
  }
  return httpUrl(recipe.sourceUrl).replace(/^https?:\/\/(?:www\.)?/i, "").split("/")[0] ?? "";
}

function categoriesOf(recipe: Recipe): string[] {
  const seen = new Set<string>();
  const categories: string[] = [];
  for (const value of [...recipe.categories, ...recipe.tags]) {
    const trimmed = value.trim();
    const key = trimmed.toLocaleLowerCase("en");
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    categories.push(trimmed);
  }
  return categories;
}

function notesOf(recipe: Recipe): string {
  const notes = (recipe.notes ?? "").trim();
  const ahead = (recipe.makeAhead ?? [])
    .map((item) => {
      const text = item.text.trim();
      return text ? `${dayLabel(item.dayOffset)}: ${text}` : "";
    })
    .filter(Boolean);
  if (!ahead.length) return notes;
  const tips = ahead.join("\n");
  return notes ? `${notes}\n\n${tips}` : tips;
}

function ingredientsOf(recipe: Recipe, servings: number): string {
  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const lines: string[] = [];
  for (const ingredient of recipe.ingredients) {
    if (isIngredientHeading(ingredient)) {
      const heading = ingredient.item.trim();
      if (heading) lines.push(heading);
      continue;
    }
    const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
    const measure = formatMeasure(scaled.quantity, scaled.unit);
    const item = ingredient.item.trim();
    if (!measure && !item) continue;
    lines.push(measure ? `${measure} ${item}`.trim() : item);
  }
  return lines.join("\n");
}

function directionsOf(recipe: Recipe): string {
  return distinctSteps(recipe.steps)
    .map((step) => step.text.trim())
    .filter(Boolean)
    .join("\n");
}

function createdOf(iso: string): string {
  const parsed = new Date(iso);
  const date = Number.isFinite(parsed.getTime()) ? parsed : new Date(0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export function paprikaRecipeDocument(recipe: Recipe, servings: number, hash = "", imageUrl?: string): PaprikaRecipe {
  const count = scaledCount(recipe, servings);
  const prep = recipe.prepMinutes;
  const cook = recipe.cookMinutes;
  const prepMinutes = prep != null && prep > 0 ? prep : 0;
  const cookMinutes = cook != null && cook > 0 ? cook : 0;
  const rating = Math.max(0, Math.min(5, Math.round(Number.isFinite(recipe.rating) ? recipe.rating : 0)));
  return {
    uid: paprikaUid(recipe.id),
    name: recipe.name.trim() || "Recipe",
    ingredients: ingredientsOf(recipe, count),
    directions: directionsOf(recipe),
    description: menuBlurb(recipe),
    notes: notesOf(recipe),
    nutritional_info: "",
    servings: servingsLabel(count),
    difficulty: "",
    prep_time: formatMinutes(prep),
    cook_time: formatMinutes(cook),
    total_time: formatMinutes(prepMinutes + cookMinutes > 0 ? prepMinutes + cookMinutes : null),
    source: sourceOf(recipe),
    source_url: httpUrl(recipe.sourceUrl),
    image_url: httpUrl(imageUrl) || httpUrl(recipe.imageUrl),
    photo: "",
    photo_hash: "",
    photo_large: null,
    scale: null,
    hash,
    categories: categoriesOf(recipe),
    rating,
    created: createdOf(recipe.createdAt),
  };
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function buildPaprikaArchive(
  recipe: Recipe,
  servings: number,
  imageUrl?: string,
): Promise<{ bytes: Uint8Array; filename: string; entryName: string }> {
  const slug = slugify(recipe.name);
  const document = paprikaRecipeDocument(recipe, servings, "", imageUrl);
  document.hash = await sha256Hex(document.uid);
  const gzipped = await gzipUtf8(JSON.stringify(document));
  const entryName = `${slug}.paprikarecipe`;
  return { bytes: zipStore(entryName, gzipped), filename: `${slug}.paprikarecipes`, entryName };
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

export async function sharePaprikaRecipe(args: { recipe: Recipe; servings: number; imageUrl?: string }): Promise<ShareResult> {
  const { bytes, filename } = await buildPaprikaArchive(args.recipe, args.servings, args.imageUrl);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const file = new File([buffer], filename, { type: "application/octet-stream" });
  const payload = { files: [file] };
  if (typeof navigator.share === "function" && navigator.canShare?.(payload)) {
    try {
      await navigator.share({ files: [file], title: args.recipe.name.trim() || "Recipe" });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  downloadFile(file);
  return "downloaded";
}
