import { addDays } from "./dates";

export type IdeaRecipe = {
  id: string;
  name: string;
  favourite?: boolean;
};

export type IdeaLog = {
  date: string;
  name: string;
  recipeId?: string;
};

export type MealIdea = {
  recipeId: string;
  name: string;
  servings: number;
  kcalPerServing: number;
  kcal: number;
  gramsPerServing?: number;
  grams?: number;
  daysSince: number | null;
};

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function daysBetween(earlier: string, later: string): number {
  const [ay, am, ad] = earlier.split("-").map(Number);
  const [by, bm, bd] = later.split("-").map(Number);
  const a = Date.UTC(ay ?? 1970, (am ?? 1) - 1, ad ?? 1);
  const b = Date.UTC(by ?? 1970, (bm ?? 1) - 1, bd ?? 1);
  return Math.round((b - a) / 86_400_000);
}

function lastEaten(recipe: IdeaRecipe, entries: IdeaLog[], today: string): number | null {
  const name = normalise(recipe.name);
  let latest: string | null = null;
  for (const entry of entries) {
    if (entry.date > today) continue;
    const same = entry.recipeId === recipe.id || normalise(entry.name) === name;
    if (!same) continue;
    if (!latest || entry.date > latest) latest = entry.date;
  }
  if (!latest) return null;
  return daysBetween(latest, today);
}

function portion(kcalPerServing: number, remaining: number): number | null {
  if (kcalPerServing <= 0 || remaining <= 0) return null;
  if (kcalPerServing <= remaining) return 1;
  const fit = Math.floor((remaining / kcalPerServing) * 10) / 10;
  return fit >= 0.5 ? fit : null;
}

/**
 * Recipes that fit today's remaining kcal.
 * Anything eaten in the last few days drops out while another idea still fits.
 */
export function mealIdeas(input: {
  recipes: IdeaRecipe[];
  kcal: Record<string, number>;
  grams?: Record<string, number>;
  entries: IdeaLog[];
  today: string;
  remaining: number;
  limit?: number;
}): MealIdea[] {
  const window = [4, 1, 0];
  for (const quietDays of window) {
    const ideas = rank(input, quietDays);
    if (ideas.length > 0 || quietDays === 0) return ideas.slice(0, input.limit ?? 6);
  }
  return [];
}

function rank(
  input: {
    recipes: IdeaRecipe[];
    kcal: Record<string, number>;
    grams?: Record<string, number>;
    entries: IdeaLog[];
    today: string;
    remaining: number;
  },
  quietDays: number,
): MealIdea[] {
  const ideas: Array<MealIdea & { score: number }> = [];
  for (const recipe of input.recipes) {
    const kcalPerServing = input.kcal[recipe.id] ?? 0;
    const servings = portion(kcalPerServing, input.remaining);
    if (servings === null) continue;
    const daysSince = lastEaten(recipe, input.entries, input.today);
    if (daysSince !== null && daysSince < quietDays) continue;
    const gramsPerServing = input.grams?.[recipe.id];
    const freshness = Math.min(daysSince ?? 30, 30);
    const score = freshness * 2 + (recipe.favourite ? 4 : 0) + (servings === 1 ? 2 : 0);
    ideas.push({
      recipeId: recipe.id,
      name: recipe.name,
      servings,
      kcalPerServing,
      kcal: Math.round(kcalPerServing * servings),
      gramsPerServing,
      grams: gramsPerServing ? Math.round(gramsPerServing * servings) : undefined,
      daysSince,
      score,
    });
  }
  ideas.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "en-GB"));
  return ideas;
}

/** Used by tests that want a date a few days before today without importing the clock. */
export function daysAgo(today: string, days: number): string {
  return addDays(today, -days);
}
