import { describe, expect, it } from "vitest";
import { blankRecipe } from "./importRecipe";
import { buildSchedule, linkedRecipeId } from "./plan";

const tart = { id: "lemon-tart", name: "Lemon tart" };
const soup = { id: "pea-soup", name: "Pea soup" };
const ham = { id: "pea-soup-ham", name: "Pea soup with ham" };

describe("linked recipe steps", () => {
  it("stores the recipe id when the schedule is built", () => {
    const recipe = blankRecipe("Lemon tart");
    recipe.steps = [{ id: "s", text: "Blind bake the shell." }];
    const tasks = buildSchedule([recipe], "13:00");
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((task) => task.recipeId === recipe.id)).toBe(true);
    const stripped = tasks.map((task) => ({ ...task, recipeId: "" }));
    expect(stripped.every((task) => linkedRecipeId(task, [recipe]) === recipe.id)).toBe(true);
  });

  it("uses a stored id even when the text names another dish", () => {
    expect(linkedRecipeId({ recipeId: "lemon-tart", text: "Pea soup: simmer" }, [tart, soup])).toBe("lemon-tart");
  });

  it("does not open a stored id whose recipe is gone", () => {
    expect(linkedRecipeId({ recipeId: "gone", text: "Pea soup: simmer" }, [soup])).toBe(null);
  });

  it("matches an older text-only step on an exact name prefix", () => {
    expect(linkedRecipeId({ recipeId: "", text: "Lemon tart: blind bake the shell" }, [tart, soup])).toBe("lemon-tart");
    expect(linkedRecipeId({ recipeId: "  ", text: "  Lemon tart: blind bake the shell" }, [tart])).toBe("lemon-tart");
  });

  it("prefers the longer exact name when one name starts another", () => {
    expect(linkedRecipeId({ recipeId: "", text: "Pea soup with ham: simmer" }, [soup, ham])).toBe("pea-soup-ham");
    expect(linkedRecipeId({ recipeId: "", text: "Pea soup: simmer" }, [ham, soup])).toBe("pea-soup");
  });

  it("refuses a partial, case-shifted, or ambiguous name", () => {
    expect(linkedRecipeId({ recipeId: "", text: "Lemon tartlets: bake" }, [tart])).toBe(null);
    expect(linkedRecipeId({ recipeId: "", text: "Then Lemon tart: bake" }, [tart])).toBe(null);
    expect(linkedRecipeId({ recipeId: "", text: "lemon tart: bake" }, [tart])).toBe(null);
    expect(linkedRecipeId({ recipeId: "", text: "Lemon tart bake" }, [tart])).toBe(null);
    expect(
      linkedRecipeId({ recipeId: "", text: "Tart: bake" }, [
        { id: "a", name: "Tart" },
        { id: "b", name: "Tart" },
      ]),
    ).toBe(null);
  });

  it("leaves a step marked no recipe unlinked", () => {
    expect(linkedRecipeId({ recipeId: "", text: "Lay the table (no recipe)" }, [tart])).toBe(null);
    expect(linkedRecipeId({ recipeId: "", text: "Lemon tart (no recipe): rest it" }, [tart])).toBe(null);
    expect(linkedRecipeId({ recipeId: "", text: "Roast bird (no recipe, approx.): rest it" }, [{ id: "bird", name: "Roast bird" }])).toBe(
      null,
    );
  });
});
