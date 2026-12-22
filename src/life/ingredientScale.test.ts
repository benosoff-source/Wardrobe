import { describe, expect, it } from "vitest";
import { blankRecipe } from "./importRecipe";
import { scaleIngredient, scaleItemText } from "./measure";
import { mergeIngredients } from "./plan";
import { paprikaRecipeDocument } from "../recipes/paprika";
import { recipeShareText } from "../recipes/shareCard";

function line(item: string, quantity: number | null = null, unit = "") {
  return { id: item, quantity, unit, item, aisle: "Other" };
}

describe("counts written in ingredient text", () => {
  it("scales clementines and lemon at 1 ½×", () => {
    expect(scaleItemText(line("zest and juice of 3 clementines"), 1.5)).toBe("zest and juice of 4 ½ clementines");
    expect(scaleItemText(line("juice of 1 lemon"), 1.5)).toBe("juice of 1 ½ lemons");
  });

  it("makes the ingredient noun agree with the scaled count", () => {
    expect(scaleItemText(line("zest of 1 orange"), 2)).toBe("zest of 2 oranges");
    expect(scaleItemText(line("juice of 2 lemons"), 0.5)).toBe("juice of 1 lemon");
    expect(scaleItemText(line("juice of 1 lemon"), 0.5)).toBe("juice of ½ lemon");
    expect(scaleItemText(line("2 bay leaves"), 0.5)).toBe("1 bay leaf");
    expect(scaleItemText(line("1 bay leaf"), 2)).toBe("2 bay leaves");
    expect(scaleItemText(line("2 large eggs"), 0.5)).toBe("1 large egg");
    expect(scaleItemText(line("1 ripe tomato"), 2)).toBe("2 ripe tomatoes");
    expect(scaleItemText(line("2 celery stalks"), 0.5)).toBe("1 celery stalk");
    expect(scaleItemText(line("1 chilli"), 2)).toBe("2 chillies");
    expect(scaleItemText(line("zest and juice of 3 clementines"), 1.5)).toBe("zest and juice of 4 ½ clementines");
    expect(scaleItemText(line("about 2 salmon fillets"), 1.5)).toBe("about 3 salmon fillets");
    expect(scaleItemText(line("about 2 salmon fillets"), 0.5)).toBe("about 1 salmon fillet");
  });

  it("scales the same pattern on other recipes, including mixed numbers", () => {
    expect(scaleItemText(line("zest of 1 orange"), 2)).toBe("zest of 2 oranges");
    expect(scaleItemText(line("Finely grated zest of 1 1/2 lemons"), 1.5)).toBe("Finely grated zest of 2 ¼ lemons");
    expect(scaleItemText(line("juice 1 1/2 lemons"), 2)).toBe("juice 3 lemons");
    expect(scaleItemText(line("Leaves and top 5 cm of 2 celery stalks"), 1.5)).toBe("Leaves and top 5 cm of 3 celery stalks");
  });

  it("leaves text without a count unchanged", () => {
    expect(scaleItemText(line("ground black pepper"), 1.5)).toBe("ground black pepper");
    expect(scaleItemText(line("extra virgin olive oil, to drizzle"), 1.5)).toBe("extra virgin olive oil, to drizzle");
    expect(scaleItemText(line("a handful of button mushrooms"), 2)).toBe("a handful of button mushrooms");
    expect(scaleItemText(line("Drop of milk"), 1.5)).toBe("Drop of milk");
  });

  it("does not change headings, sizes, times, temperatures, tin weights, or stored amounts", () => {
    expect(scaleItemText(line("Cure:"), 1.5)).toBe("Cure:");
    expect(scaleItemText(line("For the pastry:"), 2)).toBe("For the pastry:");
    expect(scaleItemText(line("Whipped crème fraîche:"), 1.5)).toBe("Whipped crème fraîche:");
    expect(scaleItemText(line("about 300ml vegetable oil"), 1.5)).toBe("about 300ml vegetable oil");
    expect(scaleItemText(line("400g tin chopped tomatoes"), 1.5)).toBe("400g tin chopped tomatoes");
    expect(scaleItemText(line("2 x 400g tins chopped tomatoes"), 1.5)).toBe("3 x 400g tins chopped tomatoes");
    expect(scaleItemText(line("baking tin 8 x 21cm"), 1.5)).toBe("baking tin 8 x 21cm");
    expect(scaleItemText(line("butter, melted, 40°C"), 2)).toBe("butter, melted, 40°C");
    expect(scaleItemText(line("eggs, boiled 8 minutes"), 2)).toBe("eggs, boiled 8 minutes");
    expect(scaleItemText(line("oven 180C"), 2)).toBe("oven 180C");
    expect(scaleItemText(line("gas mark 4"), 2)).toBe("gas mark 4");
    expect(scaleItemText(line("sliced 3mm thick", 1), 1.5)).toBe("sliced 3mm thick");
    expect(scaleItemText(line("400g tins of plum tomatoes", 3), 1.5)).toBe("400g tins of plum tomatoes");
  });

  it("keeps the written count at 1×", () => {
    expect(scaleItemText(line("zest and juice of 3 clementines"), 1)).toBe("zest and juice of 3 clementines");
    expect(scaleItemText(line("juice of 1 lemon"), 1)).toBe("juice of 1 lemon");
    expect(scaleItemText(line("juice of 2 lemons"), 1)).toBe("juice of 2 lemons");
    expect(scaleItemText(line("zest of 1 orange"), 1)).toBe("zest of 1 orange");
  });

  it("scales stored quantities and item-text counts together", () => {
    expect(scaleIngredient(line("smoked sea salt flakes", 125, "g"), 1.5)).toEqual({
      quantity: 187.5,
      unit: "g",
      item: "smoked sea salt flakes",
    });
    expect(scaleIngredient(line("zest and juice of 3 clementines"), 1.5)).toEqual({
      quantity: null,
      unit: "",
      item: "zest and juice of 4 ½ clementines",
    });
  });
});

describe("scaled ingredient text on lists and exports", () => {
  const recipe = blankRecipe("Citrus cure");
  recipe.ingredients = [
    line("Cure:"),
    line("smoked sea salt flakes", 125, "g"),
    line("zest and juice of 3 clementines"),
    line("juice of 1 lemon"),
    line("ground black pepper"),
  ];
  recipe.steps = [{ id: "s", text: "Mix the cure." }];

  it("writes scaled counts into the share text", () => {
    const text = recipeShareText(recipe, 1.5);
    expect(text).toContain("187 ½ g smoked sea salt flakes");
    expect(text).toContain("zest and juice of 4 ½ clementines");
    expect(text).toContain("juice of 1 ½ lemons");
    expect(text).toContain("ground black pepper");
    expect(text).toContain("Cure:");
    expect(text).not.toContain("zest and juice of 3 clementines");
  });

  it("writes scaled counts into the Paprika export", () => {
    const document = paprikaRecipeDocument(recipe, 1.5);
    expect(document.ingredients).toContain("zest and juice of 4 ½ clementines");
    expect(document.ingredients).toContain("juice of 1 ½ lemons");
    expect(document.ingredients).toContain("187 ½ g smoked sea salt flakes");
    expect(document.ingredients).toContain("ground black pepper");
  });

  it("scales item-text counts on a shopping list when the factor is not 1", () => {
    const items = mergeIngredients([{ title: "Citrus cure", ingredients: recipe.ingredients, factor: 1.5 }]);
    expect(items.map((item) => item.item)).toEqual(
      expect.arrayContaining(["zest and juice of 4 ½ clementines", "juice of 1 ½ lemons", "ground black pepper"]),
    );
    expect(items.find((item) => item.item === "smoked sea salt flakes")?.quantity).toBe(187.5);
  });
});
