import { recipeFromFields } from "./importRecipe";
import type { Recipe } from "./types";

export const PHOTO_KEY = "life-photo-key";
export const PHOTO_UNREAD = "Could not read that photo. Try a clearer, straight-on photo, or paste the text.";

export type OcrWord = { text: string; x: number; y: number; h: number; confidence: number };
export type OrderedLine = { text: string; role: "banner" | "left" | "right" };

const VISION_PROMPT = `Read this cookbook page. Return only JSON with this shape: {"title":"","servings":null,"prepMinutes":null,"cookMinutes":null,"ingredients":[{"quantity":200,"unit":"g","item":"plain flour"}],"steps":["Heat the oven."]}. Put each ingredient's amount, unit, and name in those fields. Use null for a missing amount and "" for a missing unit. Write the method as clear imperative steps. Include servings and times when the page shows them. Leave out the introduction, photo captions, page numbers, and running heads. Correct misread letters so the recipe matches the page.`;

export function loadPhotoKey(): string {
  try {
    return localStorage.getItem(PHOTO_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function savePhotoKey(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return;
  localStorage.setItem(PHOTO_KEY, trimmed);
}

export function forgetPhotoKey() {
  localStorage.removeItem(PHOTO_KEY);
}

export function paperBounds(pixels: Uint8Array | Uint8ClampedArray, width: number, height: number): { x: number; y: number; width: number; height: number } | null {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let seen = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (width * y + x) * 4;
      const light = pixels[i] + pixels[i + 1] + pixels[i + 2];
      if (light < 520) continue;
      seen += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (seen < 40 || maxX <= minX || maxY <= minY) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** Stretch a grey page so printed type is darker than the paper. */
export function stretchContrast(gray: Uint8Array): void {
  const sample: number[] = [];
  for (let i = 0; i < gray.length; i += 24) sample.push(gray[i]);
  sample.sort((a, b) => a - b);
  const low = sample[Math.floor(sample.length * 0.02)] ?? 0;
  const high = sample[Math.floor(sample.length * 0.98)] ?? 255;
  const span = Math.max(1, high - low);
  for (let i = 0; i < gray.length; i += 1) {
    gray[i] = Math.max(0, Math.min(255, Math.round(((gray[i] - low) / span) * 255)));
  }
}

export function tidyOcrLine(line: string): string {
  return line
    .replace(/[|«»•◦·]/g, " ")
    .replace(/\b(?:thsp|tbps|tblsp|tbsps)\b/gi, "tbsp")
    .replace(/\bteaspns?\b/gi, "tsp")
    .replace(/(\d)[A-Z](?=[a-z])/g, "$1 ")
    .replace(/(\d)(?=[A-Za-z])/g, "$1 ")
    .replace(/^[A-Za-z]{1,2}\s+(?=\d)/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function furniture(line: string): boolean {
  if (/photograph|opposite|caption|copyright|all rights/i.test(line)) return true;
  if (/^[\W\d_]+$/.test(line)) return true;
  if (/^(?:page\s*)?\d{1,3}$/i.test(line)) return true;
  const letters = line.replace(/[^A-Za-z]/g, "");
  return letters.length < 3 || letters.length / line.length < 0.4;
}

function looksLikeTitle(line: string): boolean {
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 10) return false;
  if (line.length > 52 || /[.!?]$/.test(line)) return false;
  if (/ingredients|method|directions|serves|prep|cook/i.test(line)) return false;
  return /[aeiou]/i.test(line);
}

function metaOf(line: string): { servings?: string; prep?: string; cook?: string } | null {
  if (!/serves|prep|cook/i.test(line)) return null;
  const servings = line.match(/serves\s*:?\s*(\d+)/i)?.[1];
  const prep = line.match(/prep(?:aration)?(?:\s*time)?\s*:?\s*(\d+\s*(?:min(?:ute)?s?|hours?|hrs?)?)/i)?.[1];
  const cook = line.match(/cook(?:ing)?(?:\s*time)?\s*:?\s*(\d+\s*(?:min(?:ute)?s?|hours?|hrs?)?)/i)?.[1];
  if (!servings && !prep && !cook) return null;
  return { servings, prep, cook };
}

const STEP_VERB =
  /^(heat|bake|mix|stir|add|pour|cook|roast|fry|chop|slice|place|put|whisk|boil|simmer|preheat|serve|leave|rest|cover|season|fold|roll|grease|line|transfer|remove|set|bring|combine|spread|cut|wash|drain|toss|grill|steam|knead|prove|chill|cool|melt|brown|saute|sauté|rub|turn|tip|spoon|scatter|check|reduce|warm|beat|peel|zest|juice|squeeze|press|shape|divide|arrange|garnish|finish|return|take|make|brush|glaze|dust|sprinkle|lay|allow|let|work)\b/i;

function looksLikeStep(line: string): boolean {
  if (/story behind|started as|does not belong|photograph|opposite/i.test(line)) return false;
  return STEP_VERB.test(line) && line.length > 8 && line.length < 220;
}

const WEIGHT_FOOD = /\b(flour|butter|sugar|chocolate|cheese|mince|rice|pasta|oats?|cream cheese)\b/i;

function bothHeadings(line: string): boolean {
  return /ingredients/i.test(line) && /method|directions|instructions/i.test(line);
}

export function linesInReadingOrder(words: OcrWord[]): OrderedLine[] {
  const kept = words.filter((word) => word.text.trim() && word.confidence >= 40 && !/^[^A-Za-z0-9°]+$/.test(word.text) && !/^[eoc«»•*+»]$/i.test(word.text.trim()));
  if (!kept.length) return [];
  const heights = kept.map((word) => word.h).sort((a, b) => a - b);
  const band = Math.max(10, (heights[Math.floor(heights.length / 2)] ?? 12) * 0.8);
  const sorted = [...kept].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: OcrWord[][] = [];
  for (const word of sorted) {
    const row = rows.find((entry) => Math.abs(entry.reduce((sum, item) => sum + item.y, 0) / entry.length - word.y) <= band);
    if (row) row.push(word);
    else rows.push([word]);
  }
  const minX = Math.min(...kept.map((word) => word.x));
  const maxX = Math.max(...kept.map((word) => word.x));
  const pageWidth = Math.max(1, maxX - minX);
  const pieces: OcrWord[][] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    const gaps = row.slice(1).map((word, index) => word.x - row[index].x).sort((a, b) => a - b);
    const medianGap = gaps[Math.floor(gaps.length / 2)] ?? 24;
    const splitGap = Math.max(medianGap * 3.5, 72);
    let current: OcrWord[] = [];
    for (const word of row) {
      const previous = current[current.length - 1];
      if (previous && word.x - previous.x > splitGap) {
        pieces.push(current);
        current = [];
      }
      current.push(word);
    }
    if (current.length) pieces.push(current);
  }
  const textOf = (piece: OcrWord[]) => tidyOcrLine(piece.map((word) => word.text).join(" "));
  const meanX = (piece: OcrWord[]) => piece.reduce((sum, word) => sum + word.x, 0) / piece.length;
  const widthOf = (piece: OcrWord[]) => piece[piece.length - 1].x - piece[0].x;
  const narrow = pieces.filter((piece) => widthOf(piece) < pageWidth * 0.55);
  const centers = narrow.map(meanX).sort((a, b) => a - b);
  let split = 0;
  let gap = 0;
  for (let index = 1; index < centers.length; index += 1) {
    const size = centers[index] - centers[index - 1];
    if (size > gap) {
      gap = size;
      split = (centers[index] + centers[index - 1]) / 2;
    }
  }
  const columns = gap > pageWidth * 0.12;
  const ordered: Array<OrderedLine & { y: number }> = pieces.map((piece) => {
    const wide = widthOf(piece) >= pageWidth * 0.55;
    const role: OrderedLine["role"] = !columns || wide ? "banner" : meanX(piece) < split ? "left" : "right";
    return { text: textOf(piece), role, y: piece[0].y };
  }).filter((line) => line.text);
  const banners = ordered.filter((line) => line.role === "banner");
  const columnStart = Math.min(...ordered.filter((line) => line.role !== "banner").map((line) => line.y), Number.POSITIVE_INFINITY);
  const above = banners.filter((line) => line.y < columnStart).sort((a, b) => a.y - b.y);
  const below = banners.filter((line) => line.y >= columnStart).sort((a, b) => a.y - b.y);
  const left = ordered.filter((line) => line.role === "left").sort((a, b) => a.y - b.y);
  const right = ordered.filter((line) => line.role === "right").sort((a, b) => a.y - b.y);
  return [...above, ...left, ...right, ...below].map(({ text, role }) => ({ text, role }));
}

export function recipeFromCookbookLines(lines: OrderedLine[]): Recipe | null {
  let title = "";
  let servings = "";
  let prep = "";
  let cook = "";
  const ingredients: string[] = [];
  const steps: string[] = [];
  for (const entry of lines) {
    const line = tidyOcrLine(entry.text);
    if (!line || furniture(line) || bothHeadings(line)) continue;
    const heading = line.replace(/:$/, "");
    if (/^ingredients?$/i.test(heading) || /^(method|directions?|instructions?|steps?)$/i.test(heading)) continue;
    const meta = metaOf(line);
    if (meta) {
      servings = meta.servings ?? servings;
      prep = meta.prep ?? prep;
      cook = meta.cook ?? cook;
      continue;
    }
    const step = line.replace(/^\d+[.)]\s*/, "");
    if (looksLikeStep(step)) {
      steps.push(step);
      continue;
    }
    if (/^(\d|[¼½¾⅓⅔⅛])/.test(line) || /:$/.test(line)) {
      ingredients.push(line);
      continue;
    }
    if (!title && looksLikeTitle(line)) {
      title = line;
      continue;
    }
    if (title && !ingredients.length && !steps.length && line.split(/\s+/).length <= 2 && !/[.!?]$/.test(line) && !looksLikeStep(line)) {
      title = `${title} ${line}`.trim();
    }
  }
  if (!title) return null;
  const recipe = recipeFromFields({
    name: title,
    ingredients: ingredients.join("\n"),
    directions: steps.join("\n"),
    servings: servings || undefined,
    prep,
    cook,
  });
  for (const item of recipe.ingredients) {
    if (item.quantity != null && item.quantity >= 20 && !item.unit && WEIGHT_FOOD.test(item.item)) item.unit = "g";
  }
  return recipeUsable(recipe) ? recipe : null;
}

export function recipeUsable(recipe: Recipe | null): recipe is Recipe {
  if (!recipe) return false;
  if (!looksLikeTitle(recipe.name)) return false;
  const measured = recipe.ingredients.filter((item) => item.quantity != null && item.item.length > 1 && /[aeiou]/i.test(item.item));
  const clearSteps = recipe.steps.filter((step) => step.text.length > 12 && /[aeiou]/i.test(step.text) && !/photograph|opposite/i.test(step.text));
  return measured.length >= 3 && clearSteps.length >= 2;
}

type VisionIngredient = { quantity?: number | null; unit?: string; item?: string };
type VisionRecipe = {
  title?: string;
  servings?: number | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  ingredients?: VisionIngredient[];
  steps?: string[];
};

function modelJson(text: string): VisionRecipe {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The photo could not be read.");
  return JSON.parse(trimmed.slice(start, end + 1)) as VisionRecipe;
}

function fromVisionBody(body: VisionRecipe): Recipe | null {
  const ingredients = (body.ingredients ?? [])
    .map((item) => {
      const name = item.item?.trim() ?? "";
      if (!name) return "";
      if (item.quantity == null) return name;
      return [item.quantity, item.unit?.trim(), name].filter(Boolean).join(" ");
    })
    .filter(Boolean)
    .join("\n");
  const recipe = recipeFromFields({
    name: body.title?.trim() || "",
    ingredients,
    directions: (body.steps ?? []).join("\n"),
    servings: body.servings ?? undefined,
    prep: body.prepMinutes,
    cook: body.cookMinutes,
  });
  return recipeUsable(recipe) ? recipe : null;
}

async function readModel(response: Response): Promise<Recipe | null> {
  if (!response.ok) return null;
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    content?: Array<{ text?: string }>;
  };
  const text = payload.choices?.[0]?.message?.content
    ?? payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("")
    ?? payload.content?.map((part) => part.text ?? "").join("")
    ?? "";
  if (!text.trim()) return null;
  return fromVisionBody(modelJson(text));
}

export async function recipeFromVision(dataUrl: string, key: string, fetchImpl: typeof fetch = fetch): Promise<Recipe | null> {
  const trimmed = key.trim();
  if (!trimmed) return null;
  const mime = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);/i)?.[1] ?? "image/jpeg";
  const base64 = dataUrl.split(",")[1] ?? "";
  if (!base64) return null;
  if (trimmed.startsWith("AIza")) {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(trimmed)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: VISION_PROMPT }, { inline_data: { mime_type: mime, data: base64 } }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });
      const recipe = await readModel(response);
      if (recipe) return recipe;
    }
    return null;
  }
  for (const model of ["gpt-4.1-mini", "gpt-4o-mini"]) {
    const response = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${trimmed}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: [{ type: "text", text: VISION_PROMPT }, { type: "image_url", image_url: { url: dataUrl } }] }],
        response_format: { type: "json_object" },
      }),
    });
    const recipe = await readModel(response);
    if (recipe) return recipe;
  }
  return null;
}

type BlockLine = { text?: string; confidence?: number; bbox?: { x0: number; y0: number; x1: number; y1: number }; words?: Array<{ text?: string; confidence?: number; bbox?: { x0: number; y0: number; x1: number; y1: number } }> };
type Block = { paragraphs?: Array<{ lines?: BlockLine[] }> };

export function wordsFromBlocks(blocks: Block[] | null | undefined): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        for (const word of line.words ?? []) {
          if (!word.text || !word.bbox) continue;
          words.push({
            text: word.text,
            x: word.bbox.x0,
            y: word.bbox.y0,
            h: Math.max(8, word.bbox.y1 - word.bbox.y0),
            confidence: word.confidence ?? line.confidence ?? 0,
          });
        }
      }
    }
  }
  return words;
}

export async function prepareCookbookImage(dataUrl: string): Promise<string> {
  const image = await loadHtmlImage(dataUrl);
  const scale = image.width < 1600 ? Math.min(2, 2000 / Math.max(1, image.width)) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return dataUrl;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const bounds = paperBounds(frame.data, canvas.width, canvas.height) ?? { x: 0, y: 0, width: canvas.width, height: canvas.height };
  const cropped = context.getImageData(bounds.x, bounds.y, bounds.width, bounds.height);
  const gray = new Uint8Array(cropped.width * cropped.height);
  for (let i = 0; i < gray.length; i += 1) {
    const p = i * 4;
    gray[i] = Math.round(cropped.data[p] * 0.299 + cropped.data[p + 1] * 0.587 + cropped.data[p + 2] * 0.114);
  }
  stretchContrast(gray);
  for (let i = 0; i < gray.length; i += 1) {
    const p = i * 4;
    cropped.data[p] = cropped.data[p + 1] = cropped.data[p + 2] = gray[i];
  }
  canvas.width = bounds.width;
  canvas.height = bounds.height;
  context.putImageData(cropped, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.92);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(PHOTO_UNREAD));
    image.src = src;
  });
}

export async function recipeFromOcrImage(dataUrl: string): Promise<Recipe | null> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "4" as never, preserve_interword_spaces: "1" });
    const result = await worker.recognize(dataUrl, {}, { blocks: true });
    const lines = linesInReadingOrder(wordsFromBlocks(result.data.blocks as Block[]));
    return recipeFromCookbookLines(lines);
  } finally {
    await worker.terminate();
  }
}

export async function recipeFromPhoto(original: string, prepared: string, key = ""): Promise<Recipe | null> {
  if (key.trim()) {
    try {
      const read = await recipeFromVision(original, key);
      if (read) return read;
    } catch {
      /* The on-device read is the backup. */
    }
  }
  return recipeFromOcrImage(prepared);
}
