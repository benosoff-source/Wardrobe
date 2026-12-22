import { menuBlurb } from "../life/menu";
import { formatMeasure, isIngredientHeading, tidyMeasure } from "../life/measure";
import type { Recipe } from "../life/types";
import { recipeChef } from "./filters";
import { DEFAULT_SCALE, clampScale, formatScale, recipeMakesLine, recipeYieldLabel, scaledYieldLabel } from "./scale";

export type ShareFormat = "png" | "a4" | "a5";
export type ShareResult = "shared" | "cancelled" | "downloaded" | "copied";

const PAPER = "#f7f3ea";
const INK = "#1b2433";
const MUTED = "#5c6572";
const BRASS = "#8d7044";

const PAGE_PT = {
  a4: { width: 595.28, height: 841.89, pxWidth: 1240, pxHeight: 1754 },
  a5: { width: 419.53, height: 595.28, pxWidth: 874, pxHeight: 1240 },
};

function formatMinutes(value: number | null): string {
  if (value == null || value <= 0) return "";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  if (!minutes) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${minutes} min`;
}

/** Drop a step whose text is the same as the step before it. */
export function distinctSteps<T extends { text: string }>(steps: T[]): T[] {
  const kept: T[] = [];
  for (const step of steps) {
    const text = step.text.replace(/\s+/g, " ").trim();
    const previous = kept.length ? kept[kept.length - 1].text.replace(/\s+/g, " ").trim() : "";
    if (text && text === previous) continue;
    kept.push(step);
  }
  return kept;
}

/** Notes split so a yield line and a source line can be drawn on the card. */
export function cardFootnotes(notes: string): { makes: string[]; source: string[]; notes: string[] } {
  const makes: string[] = [];
  const source: string[] = [];
  const rest: string[] = [];
  for (const line of (notes ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^makes\b/i.test(trimmed)) makes.push(trimmed);
    else if (/^source\s*:/i.test(trimmed)) source.push(trimmed);
    else rest.push(trimmed);
  }
  return { makes, source, notes: rest };
}

const CAPTION_MAX = 280;

/** Short enough for a WhatsApp image caption. The card and the clipboard keep the rest. */
export function recipeShareCaption(recipe: Recipe, scale: number): string {
  const name = recipe.name.trim() || "Recipe";
  const chef = recipeChef(recipe);
  const yieldLabel = scaledYieldLabel(recipe, scale);
  const lines = [name];
  if (chef) lines.push(chef);
  if (yieldLabel) lines.push(yieldLabel);
  if (!recipeMakesLine(recipe.notes)) {
    const extra = menuBlurb(recipe);
    if (extra && extra !== yieldLabel) lines.push(extra);
  }
  let caption = lines.join("\n");
  if (caption.length > CAPTION_MAX) caption = `${caption.slice(0, CAPTION_MAX - 1).trimEnd()}…`;
  return caption;
}

export function recipeShareText(recipe: Recipe, scale: number): string {
  const factor = clampScale(scale);
  const lines = [recipe.name.trim() || "Recipe"];
  const chef = recipeChef(recipe);
  if (chef) lines.push(chef);
  const yieldLabel = scaledYieldLabel(recipe, factor);
  if (yieldLabel) lines.push("", yieldLabel);
  const prep = formatMinutes(recipe.prepMinutes);
  const cook = formatMinutes(recipe.cookMinutes);
  if (prep) lines.push(`Prep ${prep}`);
  if (cook) lines.push(`Cook ${cook}`);
  lines.push("", "Ingredients");
  for (const ingredient of recipe.ingredients) {
    if (isIngredientHeading(ingredient)) {
      lines.push(ingredient.item.trim());
      continue;
    }
    const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
    const measure = formatMeasure(scaled.quantity, scaled.unit);
    lines.push(measure ? `${measure} ${ingredient.item}` : ingredient.item);
  }
  lines.push("", "Method");
  distinctSteps(recipe.steps).forEach((step, index) => {
    lines.push(`${index + 1}. ${step.text.trim()}`);
  });
  const notes = recipe.notes?.trim();
  if (notes) lines.push("", notes);
  return lines.join("\n");
}

/** A real PDF whose pages are the card images. Built on the device. Nothing is uploaded. */
export function buildPdf(images: Uint8Array[], widthPt: number, heightPt: number, pxWidth: number, pxHeight: number): Uint8Array {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const encoder = new TextEncoder();
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes);
    size += bytes.length;
  };
  const offsets = [0];
  const startObj = () => offsets.push(size);
  const pageObj = (index: number) => 3 + index * 3;
  const contentObj = (index: number) => 4 + index * 3;
  const imageObj = (index: number) => 5 + index * 3;

  push("%PDF-1.4\n");
  startObj();
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  startObj();
  const kids = images.map((_, index) => `${pageObj(index)} 0 R`).join(" ");
  push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${images.length} >>\nendobj\n`);

  images.forEach((image, index) => {
    startObj();
    push(
      `${pageObj(index)} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Contents ${contentObj(index)} 0 R /Resources << /XObject << /Im ${imageObj(index)} 0 R >> >> >>\nendobj\n`,
    );
    const content = `q\n${widthPt} 0 0 ${heightPt} 0 0 cm\n/Im Do\nQ\n`;
    startObj();
    push(`${contentObj(index)} 0 obj\n<< /Length ${encoder.encode(content).length} >>\nstream\n${content}endstream\nendobj\n`);
    startObj();
    push(
      `${imageObj(index)} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxWidth} /Height ${pxHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
    );
    push(image);
    push("\nendstream\nendobj\n");
  });

  const xrefAt = size;
  const last = 2 + images.length * 3;
  let xref = `xref\n0 ${last + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= last; index += 1) xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${last + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  push(xref);

  const out = new Uint8Array(size);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

function fileSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "recipe";
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    const next = `${line} ${word}`;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  return lines;
}

type Block = { height: number; draw: (ctx: CanvasRenderingContext2D, y: number) => void };

function cardBlocks(recipe: Recipe, amount: number, photo: CanvasImageSource | null, width: number): Block[] {
  const scale = width / 1080;
  const factor = clampScale(amount);
  const margin = Math.round(72 * scale);
  const content = width - margin * 2;
  const pen = document.createElement("canvas").getContext("2d");
  if (!pen) return [];
  const serif = (size: number, italic = false) => `${italic ? "italic " : ""}${italic ? 500 : 560} ${size}px "Bodoni Moda Variable", Georgia, serif`;
  const sans = (size: number, weight = 450) => `${weight} ${size}px "Outfit Variable", Outfit, sans-serif`;
  const blocks: Block[] = [];
  const gap = (height: number) => blocks.push({ height, draw: () => undefined });

  if (photo) {
    const height = Math.round(width * 0.62);
    blocks.push({
      height,
      draw: (ctx, y) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y, width, height);
        ctx.clip();
        const image = photo as CanvasImageSource & { width?: number; height?: number };
        const sourceWidth = image.width || width;
        const sourceHeight = image.height || height;
        const scaleCover = Math.max(width / sourceWidth, height / sourceHeight);
        const drawnWidth = sourceWidth * scaleCover;
        const drawnHeight = sourceHeight * scaleCover;
        ctx.drawImage(photo, (width - drawnWidth) / 2, y + (height - drawnHeight) / 2, drawnWidth, drawnHeight);
        ctx.restore();
      },
    });
  }

  gap(Math.round(36 * scale));
  const kicker = Math.round(18 * scale);
  pen.font = sans(kicker, 650);
  blocks.push({
    height: kicker + Math.round(16 * scale),
    draw: (ctx, y) => {
      ctx.fillStyle = BRASS;
      ctx.font = sans(kicker, 650);
      ctx.fillText("RECIPE", margin, y + kicker);
    },
  });

  const titleSize = Math.round(64 * scale);
  pen.font = serif(titleSize);
  const titleLines = wrap(pen, recipe.name.trim() || "Recipe", content);
  blocks.push({
    height: titleLines.length * titleSize * 1.05,
    draw: (ctx, y) => {
      ctx.fillStyle = INK;
      ctx.font = serif(titleSize);
      titleLines.forEach((line, index) => ctx.fillText(line, margin, y + titleSize * (index + 0.9)));
    },
  });

  const chef = recipeChef(recipe);
  if (chef) {
    const chefSize = Math.round(32 * scale);
    gap(Math.round(8 * scale));
    blocks.push({
      height: chefSize * 1.2,
      draw: (ctx, y) => {
        ctx.fillStyle = BRASS;
        ctx.font = serif(chefSize, true);
        ctx.fillText(chef, margin, y + chefSize);
      },
    });
  }

  const metaBits: string[] = [];
  const yieldLabel = recipeYieldLabel(recipe);
  if (yieldLabel) metaBits.push(yieldLabel);
  if (factor !== DEFAULT_SCALE) metaBits.push(formatScale(factor));
  const prep = formatMinutes(recipe.prepMinutes);
  const cook = formatMinutes(recipe.cookMinutes);
  if (prep) metaBits.push(`Prep ${prep}`);
  if (cook) metaBits.push(`Cook ${cook}`);
  const metaSize = Math.round(24 * scale);
  if (metaBits.length) {
    gap(Math.round(14 * scale));
    blocks.push({
      height: metaSize * 1.3,
      draw: (ctx, y) => {
        ctx.fillStyle = MUTED;
        ctx.font = sans(metaSize);
        ctx.fillText(metaBits.join("   ·   "), margin, y + metaSize);
      },
    });
  }

  const rule = () => {
    gap(Math.round(18 * scale));
    blocks.push({
      height: 2,
      draw: (ctx, y) => {
        ctx.fillStyle = BRASS;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(margin, y, Math.round(72 * scale), 2);
        ctx.globalAlpha = 1;
      },
    });
    gap(Math.round(18 * scale));
  };

  const heading = (label: string) => {
    const size = Math.round(16 * scale);
    blocks.push({
      height: size + Math.round(12 * scale),
      draw: (ctx, y) => {
        ctx.fillStyle = BRASS;
        ctx.font = sans(size, 650);
        ctx.fillText(label.toUpperCase(), margin, y + size);
      },
    });
  };

  const footnotes = cardFootnotes(recipe.notes ?? "");
  const makesAlreadyShown = Boolean(recipeMakesLine(recipe.notes) && recipeYieldLabel(recipe) === recipeMakesLine(recipe.notes));
  if (footnotes.makes.length && !makesAlreadyShown) {
    gap(Math.round(10 * scale));
    for (const line of footnotes.makes) {
      pen.font = sans(metaSize, 560);
      const lines = wrap(pen, line, content);
      const lineHeight = metaSize * 1.35;
      blocks.push({
        height: lines.length * lineHeight,
        draw: (ctx, y) => {
          ctx.fillStyle = INK;
          ctx.font = sans(metaSize, 560);
          lines.forEach((row, index) => ctx.fillText(row, margin, y + metaSize + index * lineHeight));
        },
      });
    }
  }

  rule();
  heading("Ingredients");
  const body = Math.round(28 * scale);
  for (const ingredient of recipe.ingredients) {
    const headingLine = isIngredientHeading(ingredient);
    const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
    const measure = formatMeasure(scaled.quantity, scaled.unit);
    const text = headingLine ? ingredient.item.trim() : measure ? `${measure}  ${ingredient.item}` : ingredient.item;
    pen.font = headingLine ? serif(body - 2, true) : sans(body);
    const lines = wrap(pen, text, content);
    const lineHeight = body * 1.35;
    blocks.push({
      height: lines.length * lineHeight,
      draw: (ctx, y) => {
        ctx.fillStyle = INK;
        ctx.font = headingLine ? serif(body - 2, true) : sans(body);
        lines.forEach((line, index) => ctx.fillText(line, margin, y + body + index * lineHeight));
      },
    });
  }

  rule();
  heading("Method");
  distinctSteps(recipe.steps).forEach((step, index) => {
    const number = `${index + 1}`;
    pen.font = sans(body);
    const lines = wrap(pen, step.text.trim(), content - Math.round(48 * scale));
    const lineHeight = body * 1.35;
    blocks.push({
      height: lines.length * lineHeight + Math.round(6 * scale),
      draw: (ctx, y) => {
        ctx.fillStyle = BRASS;
        ctx.font = serif(body);
        ctx.fillText(number, margin, y + body);
        ctx.fillStyle = INK;
        ctx.font = sans(body);
        lines.forEach((line, lineIndex) => ctx.fillText(line, margin + Math.round(40 * scale), y + body + lineIndex * lineHeight));
      },
    });
  });

  const prose = (label: string, paragraphs: string[]) => {
    if (!paragraphs.length) return;
    rule();
    heading(label);
    for (const paragraph of paragraphs) {
      pen.font = sans(body);
      const lines = wrap(pen, paragraph, content);
      const lineHeight = body * 1.35;
      blocks.push({
        height: lines.length * lineHeight + Math.round(8 * scale),
        draw: (ctx, y) => {
          ctx.fillStyle = INK;
          ctx.font = sans(body);
          lines.forEach((row, index) => ctx.fillText(row, margin, y + body + index * lineHeight));
        },
      });
    }
  };
  prose("Notes", footnotes.notes);
  prose("Source", footnotes.source);
  gap(Math.round(36 * scale));
  return blocks;
}

function paint(blocks: Block[], width: number, height: number, continued: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  let y = continued ? Math.round(48 * (width / 1080)) : 0;
  for (const block of blocks) {
    block.draw(ctx, y);
    y += block.height;
  }
  return canvas;
}

function paginate(blocks: Block[], width: number, height: number): HTMLCanvasElement[] {
  const margin = Math.round(56 * (width / 1080));
  const pages: Block[][] = [];
  let current: Block[] = [];
  let used = margin;
  for (const block of blocks) {
    if (current.length > 0 && used + block.height > height - margin) {
      pages.push(current);
      current = [];
      used = margin;
    }
    current.push(block);
    used += block.height;
  }
  if (current.length) pages.push(current);
  return pages.map((page, index) => paint(page, width, height, index > 0));
}

async function loadPhoto(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    const image = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) image.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("photo"));
      image.src = src;
    });
    return image;
  } catch {
    return null;
  }
}

async function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error("Could not draw the card");
  return blob;
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

async function readyFonts() {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load('560 64px "Bodoni Moda Variable"'),
    document.fonts.load('italic 500 32px "Bodoni Moda Variable"'),
    document.fonts.load('450 28px "Outfit Variable"'),
  ]);
}

export async function shareRecipeCard(args: { recipe: Recipe; scale: number; photo?: string; format: ShareFormat }): Promise<ShareResult> {
  await readyFonts();
  const caption = recipeShareCaption(args.recipe, args.scale);
  const fullText = recipeShareText(args.recipe, args.scale);
  const photo = await loadPhoto(args.photo);
  const slug = fileSlug(args.recipe.name);
  let file: File;
  if (args.format === "png") {
    const blocks = cardBlocks(args.recipe, args.scale, photo, 1080);
    const height = Math.max(1080, blocks.reduce((sum, block) => sum + block.height, 0));
    const canvas = paint(blocks, 1080, height, false);
    file = new File([await canvasBlob(canvas, "image/png")], `${slug}.png`, { type: "image/png" });
  } else {
    const page = PAGE_PT[args.format];
    const blocks = cardBlocks(args.recipe, args.scale, photo, page.pxWidth);
    const canvases = paginate(blocks, page.pxWidth, page.pxHeight);
    const jpegs = await Promise.all(canvases.map(async (canvas) => new Uint8Array(await (await canvasBlob(canvas, "image/jpeg", 0.9)).arrayBuffer())));
    const pdf = buildPdf(jpegs, page.width, page.height, page.pxWidth, page.pxHeight);
    const copy = new ArrayBuffer(pdf.byteLength);
    new Uint8Array(copy).set(pdf);
    file = new File([copy], `${slug}.pdf`, { type: "application/pdf" });
  }

  const payload = { files: [file], title: args.recipe.name, text: caption };
  if (typeof navigator.share === "function" && navigator.canShare?.(payload)) {
    try {
      await navigator.share(payload);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  downloadFile(file);
  try {
    await navigator.clipboard.writeText(fullText);
    return "copied";
  } catch {
    return "downloaded";
  }
}
