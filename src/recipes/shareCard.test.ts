import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { buildPdf, recipeShareText } from "./shareCard";

describe("recipe share card", () => {
  it("writes scaled ingredients and a numbered method as plain text", () => {
    const recipe = blankRecipe("Lemon tart");
    recipe.servings = 2;
    recipe.prepMinutes = 20;
    recipe.cookMinutes = 90;
    recipe.author = "Adam Byatt – Lemon tart (adapted)";
    recipe.ingredients = [
      { id: "h", quantity: null, unit: "", item: "For the pastry:", aisle: "Other" },
      { id: "a", quantity: 100, unit: "g", item: "flour", aisle: "Other" },
    ];
    recipe.steps = [{ id: "s", text: "Bake until set." }];
    const text = recipeShareText(recipe, 4);
    expect(text).toContain("Lemon tart");
    expect(text).toContain("Adam Byatt");
    expect(text).toContain("4 servings");
    expect(text).toContain("Prep 20 min");
    expect(text).toContain("Cook 1 hr 30 min");
    expect(text).toContain("For the pastry:");
    expect(text).toContain("200 g flour");
    expect(text).toContain("1. Bake until set.");
    expect(text).not.toContain("adapted");
  });

  it("builds a PDF on the device from the card images", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 9, 8, 7]);
    const pdf = buildPdf([jpeg], 595.28, 841.89, 1240, 1754);
    const header = new TextDecoder().decode(pdf.subarray(0, 8));
    expect(header).toBe("%PDF-1.4");
    expect(new TextDecoder().decode(pdf)).toContain("/MediaBox [0 0 595.28 841.89]");
    expect(new TextDecoder().decode(pdf)).toContain("/Filter /DCTDecode");
    expect(pdf[pdf.length - 5]).toBe("%".charCodeAt(0));
    let found = false;
    for (let index = 0; index <= pdf.length - jpeg.length; index += 1) {
      if (jpeg.every((byte, offset) => pdf[index + offset] === byte)) found = true;
    }
    expect(found).toBe(true);
  });
});
