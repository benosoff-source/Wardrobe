import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { buildPdf, cardFootnotes, distinctSteps, recipeShareCaption, recipeShareText } from "./shareCard";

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
    const text = recipeShareText(recipe, 2);
    expect(text).toContain("Lemon tart");
    expect(text).toContain("Adam Byatt");
    expect(text).toContain("2 servings");
    expect(text).toContain("2×");
    expect(text).toContain("Prep 20 min");
    expect(text).toContain("Cook 1 hr 30 min");
    expect(text).toContain("For the pastry:");
    expect(text).toContain("200 g flour");
    expect(text).toContain("1. Bake until set.");
    expect(text).not.toContain("adapted");
  });

  it("keeps the share caption short and drops a step copied from the one before", () => {
    const recipe = blankRecipe("Pickle liquor");
    recipe.author = "Adam Byatt";
    recipe.servings = 1;
    recipe.notes = `Source: Adam Byatt\n\nMakes: as needed\n\n${"fruits that might be served ".repeat(40)}`;
    const step = "Combine all the ingredients in a saucepan and bring to the boil.";
    recipe.steps = [
      { id: "a", text: step },
      { id: "b", text: `  ${step}  ` },
      { id: "c", text: "Leave it to cool." },
    ];
    const caption = recipeShareCaption(recipe, 1);
    expect(caption.length).toBeLessThan(300);
    expect(caption).toContain("Pickle liquor");
    expect(caption).toContain("Adam Byatt");
    expect(caption).toContain("Makes: as needed");
    expect(caption).not.toContain("1 serving");
    expect(caption).not.toContain("fruits that might be served fruits");
    recipe.name = `${"Pickle liquor ".repeat(30)}batch`;
    const longCaption = recipeShareCaption(recipe, 1);
    expect(longCaption.length).toBeLessThan(300);
    expect(longCaption.endsWith("…")).toBe(true);
    const full = recipeShareText(recipe, 1);
    expect(full).toContain("Pickle liquor");
    expect(full).toContain("Makes: as needed");
    expect(full).toContain("Source: Adam Byatt");
    expect(full).toContain("1. Combine all the ingredients");
    expect(full).toContain("2. Leave it to cool.");
    expect(full).not.toContain("3.");
    expect(distinctSteps(recipe.steps).map((item) => item.id)).toEqual(["a", "c"]);
    const notes = cardFootnotes(recipe.notes);
    expect(notes.makes).toEqual(["Makes: as needed"]);
    expect(notes.source).toEqual(["Source: Adam Byatt"]);
    expect(notes.notes.join(" ")).toContain("fruits that might be served");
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
