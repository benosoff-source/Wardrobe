import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { chefOptions, courseOptions, mainOptions, recipeChef, recipeCourses, recipeMains } from "./filters";

describe("recipe filters", () => {
  it("maps categories onto courses and keeps an unmapped one", () => {
    const tart = blankRecipe("Lemon tart");
    tart.categories = ["Dessert", "Dinner party"];
    expect(recipeCourses(tart)).toEqual(["Dessert", "Dinner party"]);
    const dinner = blankRecipe("Roast");
    dinner.categories = ["Dinner"];
    expect(courseOptions([tart, dinner])).toEqual(["Main", "Dessert", "Dinner party"]);
  });

  it("finds a main ingredient without treating every onion as vegetarian", () => {
    const stew = blankRecipe("Beef stew");
    stew.ingredients = [
      { id: "a", quantity: 500, unit: "g", item: "beef", aisle: "Meat & fish" },
      { id: "b", quantity: 1, unit: "", item: "onion", aisle: "Produce" },
    ];
    expect(recipeMains(stew)).toEqual(["Beef"]);
    const pie = blankRecipe("Chicken pie");
    pie.categories = ["Poultry"];
    expect(recipeMains(pie)).toEqual(["Poultry/Birds"]);
    const salad = blankRecipe("Tomato salad");
    salad.categories = ["Vegetarian"];
    expect(mainOptions([stew, pie, salad])).toEqual(["Beef", "Poultry/Birds", "Vegetable/Vegetarian"]);
  });

  it("reads the chef from author, then a Source line, then the domain", () => {
    const named = blankRecipe("Tart");
    named.author = "Ada Lovelace";
    named.notes = "Source: Someone Else";
    expect(recipeChef(named)).toBe("Ada Lovelace");

    const noted = blankRecipe("Cake");
    noted.notes = "Best warm.\nSource: Miller Howe\n";
    noted.sourceUrl = "https://example.com/cake";
    expect(recipeChef(noted)).toBe("Miller Howe");

    const linked = blankRecipe("Soup");
    linked.sourceUrl = "https://www.example.com/soup";
    expect(recipeChef(linked)).toBe("example.com");
    expect(chefOptions([named, noted, linked])).toEqual(["Ada Lovelace", "example.com", "Miller Howe"]);
  });
});
