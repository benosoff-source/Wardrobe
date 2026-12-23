import type { Recipe } from "../life/types";
import { recipeChef } from "./filters";

/**
 * Fold a string for recipe search: case, accents, compatibility forms, and ligatures.
 * Combining marks are stripped after NFKD so precomposed and decomposed text match.
 * œ and æ are letters, so they are expanded to oe and ae after lowercasing.
 */
export function foldRecipeSearch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

/** Fields the Recipes tab already searches: name, tags, categories, chef, and ingredient items. */
export function recipeSearchHaystack(recipe: Recipe): string {
  return `${recipe.name} ${recipe.tags.join(" ")} ${recipe.categories.join(" ")} ${recipeChef(recipe)} ${recipe.ingredients.map((item) => item.item).join(" ")}`;
}

/** Substring match after folding accents. An empty query still matches every recipe. */
export function recipeMatchesSearch(recipe: Recipe, query: string): boolean {
  const needle = foldRecipeSearch(query.trim());
  return foldRecipeSearch(recipeSearchHaystack(recipe)).includes(needle);
}
