import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import type { Recipe } from "../life/types";
import { foldRecipeSearch, recipeMatchesSearch } from "./search";

function recipe(name: string, extras: Partial<Recipe> = {}): Recipe {
  return { ...blankRecipe(name), ...extras, name };
}

describe("recipe search", () => {
  it("matches an unaccented query against an accented title", () => {
    const gougeres = recipe("Gougères");
    expect(recipeMatchesSearch(gougeres, "gougeres")).toBe(true);
    expect(recipeMatchesSearch(gougeres, "Gougeres")).toBe(true);
  });

  it("matches a multi-word unaccented query against accented text", () => {
    const cream = recipe("Sauce with crème fraîche");
    expect(recipeMatchesSearch(cream, "creme fraiche")).toBe(true);
    expect(recipeMatchesSearch(cream, "CREME FRAICHE")).toBe(true);
  });

  it("matches an accented query against unaccented text", () => {
    const plain = recipe("Gougeres");
    expect(recipeMatchesSearch(plain, "gougères")).toBe(true);
    expect(recipeMatchesSearch(recipe("creme fraiche"), "crème fraîche")).toBe(true);
  });

  it("still matches accented queries against accented text", () => {
    expect(recipeMatchesSearch(recipe("Gougères"), "Gougères")).toBe(true);
    expect(recipeMatchesSearch(recipe("crème fraîche"), "crème fraîche")).toBe(true);
  });

  it("supports partial matches after folding accents", () => {
    const gougeres = recipe("Gougères");
    expect(recipeMatchesSearch(gougeres, "goug")).toBe(true);
    expect(recipeMatchesSearch(gougeres, "gere")).toBe(true);
    expect(recipeMatchesSearch(gougeres, "xyz")).toBe(false);
  });

  it("folds mixed case, decomposed characters, and ligatures", () => {
    const decomposed = recipe("Gouge\u0300res");
    expect(recipeMatchesSearch(decomposed, "GOUGERES")).toBe(true);
    expect(foldRecipeSearch("Gouge\u0300res")).toBe("gougeres");
    expect(recipeMatchesSearch(recipe("Bœuf bourguignon"), "boeuf")).toBe(true);
    expect(recipeMatchesSearch(recipe("Boeuf bourguignon"), "bœuf")).toBe(true);
  });

  it("searches the same fields as before: tags, categories, chef, and ingredients", () => {
    const tagged = recipe("Pastry", { tags: ["canapé"] });
    expect(recipeMatchesSearch(tagged, "canape")).toBe(true);

    const categorised = recipe("Bites", { categories: ["Hors-d'œuvre"] });
    expect(recipeMatchesSearch(categorised, "oeuvre")).toBe(true);

    const authored = recipe("Tart", { author: "Émile" });
    expect(recipeMatchesSearch(authored, "emile")).toBe(true);

    const withIngredient = recipe("Salad", {
      ingredients: [{ id: "ing-1", quantity: 1, unit: "tbsp", item: "crème fraîche", aisle: "Dairy" }],
    });
    expect(recipeMatchesSearch(withIngredient, "creme fraiche")).toBe(true);
  });

  it("keeps empty-query, trim, and non-match behaviour", () => {
    const soup = recipe("Tomato soup");
    expect(recipeMatchesSearch(soup, "")).toBe(true);
    expect(recipeMatchesSearch(soup, "   ")).toBe(true);
    expect(recipeMatchesSearch(soup, "  soup  ")).toBe(true);
    expect(recipeMatchesSearch(soup, "cake")).toBe(false);
  });
});
