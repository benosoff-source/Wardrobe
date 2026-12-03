import { describe, expect, it } from "vitest";
import { blankRecipe } from "./importRecipe";
import { CHRISTMAS_LUNCH_MENU, menuBlurb, menuPath, partyMenu } from "./menu";
import type { Party } from "./types";

function party(overrides: Partial<Party> = {}): Party {
  return {
    schema: 1,
    id: "dinner",
    name: "Dinner",
    date: "2026-06-01",
    serveTime: "19:30",
    guests: [],
    menu: [],
    notes: "",
    tasks: [],
    shopping: [],
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("party menus", () => {
  it("groups starters, mains, sides and dessert, and leaves the rest in a list", () => {
    const starter = blankRecipe("Soup");
    starter.id = "soup";
    starter.categories = ["Starter"];
    starter.notes = "Source: Ada\nA clear broth. Serve it hot.";
    const main = blankRecipe("Roast");
    main.id = "roast";
    main.categories = ["Dinner"];
    main.notes = "Salted the night before.";
    const side = blankRecipe("Greens");
    side.id = "greens";
    side.categories = ["Side"];
    const pudding = blankRecipe("Tart");
    pudding.id = "tart";
    pudding.categories = ["Dessert"];
    const extra = blankRecipe("Nuts");
    extra.id = "nuts";
    const long = blankRecipe("Pie");
    long.id = "pie";
    long.notes = "A".repeat(180);

    const groups = partyMenu(
      party({
        menu: [
          { recipeId: "tart", servings: 8 },
          { recipeId: "soup", servings: 8 },
          { recipeId: "nuts", servings: 8 },
          { recipeId: "roast", servings: 8 },
          { recipeId: "greens", servings: 8 },
        ],
      }),
      [starter, main, side, pudding, extra, long],
    );
    expect(groups.map((group) => group.course)).toEqual(["Starter", "Main", "Side", "Dessert", ""]);
    expect(groups[0]?.dishes[0]).toMatchObject({ name: "Soup", description: "A clear broth." });
    expect(groups[1]?.dishes[0]?.name).toBe("Roast");
    expect(groups[4]?.dishes.map((dish) => dish.name)).toEqual(["Nuts"]);
    expect(menuBlurb(long).endsWith("…")).toBe(true);
    expect(menuBlurb(long).length).toBeLessThanOrEqual(140);
  });

  it("lists dish names when nothing has a course", () => {
    const dish = blankRecipe("Cheese");
    dish.id = "cheese";
    const groups = partyMenu(party({ menu: [{ recipeId: "cheese", servings: 4 }] }), [dish]);
    expect(groups).toEqual([{ course: "", dishes: [{ id: "cheese", name: "Cheese", description: "" }] }]);
  });

  it("uses the Christmas lunch PDF until it is removed", () => {
    const lunch = party({ id: "christmas-lunch-2026", name: "Christmas lunch 2026", date: "2026-12-25" });
    expect(menuPath(lunch)).toBe(CHRISTMAS_LUNCH_MENU);
    expect(menuPath({ ...lunch, menuFile: "" })).toBe("");
    expect(menuPath({ ...lunch, menuFile: "parties/attachments/other.pdf" })).toBe("parties/attachments/other.pdf");
    expect(menuPath(party())).toBe("");
  });
});
