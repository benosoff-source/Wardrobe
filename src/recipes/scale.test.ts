import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { clampScale, formatScale, recipeYieldLabel, scaledYieldLabel, stepScale } from "./scale";

describe("recipe scale", () => {
  it("steps by halves and stays on 1× by default", () => {
    expect(clampScale(1)).toBe(1);
    expect(stepScale(1, 1)).toBe(1.5);
    expect(stepScale(1.5, 1)).toBe(2);
    expect(stepScale(1, -1)).toBe(0.5);
    expect(stepScale(0.5, -1)).toBe(0.5);
    expect(formatScale(1)).toBe("1×");
    expect(formatScale(1.5)).toBe("1 ½×");
    expect(formatScale(0.5)).toBe("½×");
    expect(formatScale(2.5)).toBe("2 ½×");
  });

  it("keeps a Makes line as the yield, even when servings is missing", () => {
    const recipe = blankRecipe("Gougères");
    recipe.servings = null as unknown as number;
    recipe.notes = "Source: Example Cook\n\nMakes: makes 60";
    expect(recipeYieldLabel(recipe)).toBe("Makes: makes 60");
    expect(scaledYieldLabel(recipe, 1)).toBe("Makes: makes 60");
    expect(scaledYieldLabel(recipe, 1.5)).toBe("Makes: makes 60 · 1 ½×");
  });

  it("shows stored servings when there is no Makes line", () => {
    const recipe = blankRecipe("Lemon tart");
    recipe.servings = 4;
    expect(recipeYieldLabel(recipe)).toBe("4 servings");
    expect(scaledYieldLabel(recipe, 2)).toBe("4 servings · 2×");
  });
});
