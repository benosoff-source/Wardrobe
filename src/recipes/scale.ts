import { formatAmount } from "../life/measure";
import type { Recipe } from "../life/types";

export const SCALE_STEP = 0.5;
export const MIN_SCALE = 0.5;
export const DEFAULT_SCALE = 1;

/** Keep a chosen amount on the half-step ladder, never below ½×. */
export function clampScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SCALE;
  const stepped = Math.round(value / SCALE_STEP) * SCALE_STEP;
  return Math.max(MIN_SCALE, stepped);
}

export function stepScale(value: number, direction: 1 | -1): number {
  return clampScale(value + direction * SCALE_STEP);
}

/** 1×, 1 ½×, 2×, and so on. */
export function formatScale(scale: number): string {
  return `${formatAmount(clampScale(scale))}×`;
}

export function recipeMakesLine(notes: string | undefined): string {
  for (const line of (notes ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^makes\b/i.test(trimmed)) return trimmed;
  }
  return "";
}

export function recipeServingsLabel(servings: number | null | undefined): string {
  const count = Number(servings);
  if (!Number.isFinite(count) || count <= 0) return "";
  const shown = formatAmount(count);
  return count === 1 ? "1 serving" : `${shown} servings`;
}

/** Original yield: a Makes line when the recipe has one, otherwise the stored servings. */
export function recipeYieldLabel(recipe: Pick<Recipe, "notes"> & { servings?: number | null }): string {
  return recipeMakesLine(recipe.notes) || recipeServingsLabel(recipe.servings);
}

/** Yield, plus the multiplier when the batch is not the recipe as written. */
export function scaledYieldLabel(recipe: Pick<Recipe, "notes"> & { servings?: number | null }, scale: number): string {
  const yieldLabel = recipeYieldLabel(recipe);
  const amount = clampScale(scale);
  if (amount === DEFAULT_SCALE) return yieldLabel;
  const times = formatScale(amount);
  return yieldLabel ? `${yieldLabel} · ${times}` : times;
}
