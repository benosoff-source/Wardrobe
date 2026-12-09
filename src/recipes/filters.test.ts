import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { bookChapter, chefOptions, courseOptions, mainOptions, normaliseChef, recipeChef, recipeCourses, recipeMains } from "./filters";

describe("recipe filters", () => {
  it("maps categories onto courses and keeps an unmapped one", () => {
    const tart = blankRecipe("Lemon tart");
    tart.categories = ["Dessert", "Dinner party"];
    expect(recipeCourses(tart)).toEqual(["Dessert", "Dinner party"]);
    const dinner = blankRecipe("Roast");
    dinner.categories = ["Dinner"];
    expect(courseOptions([tart, dinner])).toEqual(["Main", "Dessert", "Dinner party"]);
  });

  it("assigns one book chapter, preferring a course tag over the first category", () => {
    const coq = blankRecipe("Coq au Vin");
    coq.categories = ["Dinner", "French"];
    expect(bookChapter(coq)).toEqual({ chapter: "Main", inferred: false });

    const kale = blankRecipe("Baked Kale Chips");
    kale.categories = ["Side dish", "Vegan", "Vegetarian"];
    expect(bookChapter(kale)).toEqual({ chapter: "Side", inferred: false });

    const gazpacho = blankRecipe("Gazpacho");
    gazpacho.categories = ["Side dish", "Starter", "Vegan", "Vegetarian"];
    expect(bookChapter(gazpacho)).toEqual({ chapter: "Starter", inferred: false });

    const birds = blankRecipe("Chicken Pasta Salad");
    birds.categories = ["Birds"];
    const tags = birds.categories;
    expect(bookChapter(birds)).toEqual({ chapter: "Main", inferred: true });
    expect(birds.categories).toBe(tags);
    expect(tags).toEqual(["Birds"]);

    const tatin = blankRecipe("Baby beetroot tarte tatin recipe");
    expect(bookChapter(tatin).chapter).toBe("Main");
    expect(bookChapter(blankRecipe("Treacle tart")).chapter).toBe("Dessert");
    expect(bookChapter(blankRecipe("Crème anglaise")).chapter).toBe("Dessert");
    expect(bookChapter(blankRecipe("Bolognese")).chapter).toBe("Main");
    expect(bookChapter(blankRecipe("Gnocchi with sage butter")).chapter).toBe("Main");
    expect(bookChapter(blankRecipe("Green Bean Salad")).chapter).toBe("Side");
    expect(bookChapter(blankRecipe("Celeriac & Butternut Squash Mash")).chapter).toBe("Side");
    expect(bookChapter(blankRecipe("Gazpacho (Miller Howe)")).chapter).toBe("Starter");
    expect(bookChapter(blankRecipe("Spatchcock Chicken Brine")).chapter).toBe("Components");
    expect(bookChapter(blankRecipe("Aubergines")).chapter).toBe("Other");

    const cucumber = blankRecipe("Pickled Cucumber");
    cucumber.categories = ["Christmas", "Condiment", "Side"];
    expect(bookChapter(cucumber)).toEqual({ chapter: "Sauce", inferred: false });

    const choux = blankRecipe("Gougères (choux base)");
    choux.categories = ["Baking", "Canapé", "Christmas"];
    expect(bookChapter(choux)).toEqual({ chapter: "Baking", inferred: false });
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
    expect(recipeChef(linked)).toBe("Example");
    expect(chefOptions([named, noted, linked])).toEqual([
      { name: "Ada Lovelace", count: 1 },
      { name: "Example", count: 1 },
      { name: "Miller Howe", count: 1 },
    ]);
  });

  it("keeps the person once, tidies sites, and drops odd lines", () => {
    const vin = blankRecipe("Vin");
    vin.notes = "Source: Adam Byatt – Coq au Vin (adapted)";
    const carrots = blankRecipe("Carrots");
    carrots.notes = "Source: adam byatt — How to cook: Glacé (Glazed) Carrots — https://www.youtube.com/watch?v=abc";
    const caps = blankRecipe("Caps");
    caps.author = "ADAM BYATT";
    expect(recipeChef(vin)).toBe("Adam Byatt");
    expect(recipeChef(carrots)).toBe("Adam Byatt");
    expect(chefOptions([vin, carrots, caps])).toEqual([{ name: "Adam Byatt", count: 3 }]);

    const allrecipes = blankRecipe("Cookies");
    allrecipes.sourceUrl = "https://www.allrecipes.com/recipe/1/cookies";
    const bbc = blankRecipe("Cake");
    bbc.sourceUrl = "https://www.bbcgoodfood.com/recipes/cake";
    expect(recipeChef(allrecipes)).toBe("Allrecipes");
    expect(recipeChef(bbc)).toBe("BBC Good Food");

    expect(normaliseChef("How to cook: Glacé carrots and a very long method")).toBe("");
    expect(normaliseChef("https://www.youtube.com/watch?v=abc")).toBe("");
  });
});
