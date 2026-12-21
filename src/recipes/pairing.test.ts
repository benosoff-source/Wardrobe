import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import type { Party, Recipe } from "../life/types";
import { parseCellar, type Wine } from "../wine/cellar";
import { leadBottle, pairMeal, pairParty, pairRecipe, profileOf, type ColourPairings, type Pairing } from "./pairing";

function dish(name: string, items: string[] = [], categories: string[] = [], tags: string[] = []): Recipe {
  const recipe = blankRecipe(name);
  recipe.ingredients = items.map((item, index) => ({
    id: `ing-${index}`,
    quantity: 1,
    unit: "",
    item,
    aisle: "",
  }));
  recipe.categories = categories;
  recipe.tags = tags;
  return recipe;
}

function bottle(fields: Record<string, unknown> & { id: string; name: string }): Wine {
  const wine = parseCellar({ wines: [{ bottles: 1, ...fields }] }).wines[0];
  if (!wine) throw new Error(`fixture ${fields.id}`);
  return wine;
}

function ids(pairing: Pairing): string[] {
  return pairing.wines.map((wine) => wine.id);
}

function menuIds(pairing: Pairing | undefined): string[] {
  return pairing ? ids(pairing) : [];
}

function courseIds(meal: ColourPairings | null | undefined): string[] {
  if (!meal) return [];
  return menuIds(meal[meal.prefer]);
}

function style(pairing: Pairing): string {
  return pairing.wines.length === 0 ? pairing.style : "";
}

const barolo = bottle({
  id: "barolo",
  name: "Example Barolo",
  colour: "red",
  grape: "Nebbiolo",
  region: "Barolo",
});
const chablis = bottle({
  id: "chablis",
  name: "Example Chablis",
  colour: "white",
  grape: "Chardonnay",
  region: "Chablis",
});
const pinot = bottle({
  id: "pinot",
  name: "Example Pinot",
  colour: "red",
  grape: "Pinot Noir",
});
const cabernet = bottle({
  id: "cabernet",
  name: "Example Cabernet",
  colour: "red",
  grape: "Cabernet Sauvignon",
});
const muscadet = bottle({
  id: "muscadet",
  name: "Example Muscadet",
  colour: "white",
  grape: "Muscadet",
});
const riesling = bottle({
  id: "riesling",
  name: "Example Riesling",
  colour: "white",
  grape: "Riesling",
  region: "Mosel",
});
const malbec = bottle({
  id: "malbec",
  name: "Example Malbec",
  colour: "red",
  grape: "Malbec",
});
const chianti = bottle({
  id: "chianti",
  name: "Example Chianti",
  colour: "red",
  grape: "Sangiovese",
  region: "Chianti Classico",
});
const shiraz = bottle({
  id: "shiraz",
  name: "Example Shiraz",
  colour: "red",
  grape: "Shiraz",
  region: "Barossa",
});
const chardonnay = bottle({
  id: "chardonnay",
  name: "Example Chardonnay",
  colour: "white",
  grape: "Chardonnay",
  style: "oaked",
});
const port = bottle({
  id: "port",
  name: "Example Port",
  colour: "dessert",
  grape: "Touriga Nacional",
  region: "Porto",
});

describe("dish profile", () => {
  it("reads protein, method, heat, acid and cuisine from the recipe text", () => {
    expect(profileOf(dish("Roast beef", ["beef"])).protein).toBe("red-meat");
    expect(profileOf(dish("Roast beef", ["beef"])).method).toBe("roast");
    const duck = profileOf(dish("Roast duck", ["duck"]));
    expect(duck.protein).toBe("game");
    expect(duck.gameWeight).toBe("medium");
    const thai = profileOf(dish("Thai green curry", ["chicken", "coconut milk", "green curry paste"]));
    expect(thai.protein).toBe("poultry");
    expect(thai.cuisine).toBe("thai");
    expect(thai.spice).toBeGreaterThanOrEqual(2);
    const sole = profileOf(dish("Lemon sole", ["lemon sole", "lemon", "butter"]));
    expect(sole.protein).toBe("white-fish");
    expect(sole.acidity).toBeGreaterThanOrEqual(2);
    const pasta = profileOf(dish("Tomato tagliatelle", ["tomato", "tagliatelle"]));
    expect(pasta.tomato).toBe(true);
    expect(pasta.cuisine).toBe("italian");
    expect(profileOf(dish("Chocolate tart", ["dark chocolate", "flour"])).protein).toBe("dessert");
    expect(profileOf(dish("Chocolate tart", ["dark chocolate"])).chocolate).toBe(true);
  });
});

describe("wine pairing", () => {
  const beef = dish("Roast beef", ["beef"]);

  it("puts a full tannic red with roast beef and leaves Chablis off", () => {
    const pairing = pairRecipe(beef, [chablis, barolo, pinot]);
    expect(ids(pairing)[0]).toBe("barolo");
    expect(ids(pairing)).not.toContain("chablis");
    expect(pairing.wines[0]?.name).toContain("Barolo");
  });

  it("infers a full body for Cabernet when the bottle does not say", () => {
    const pairing = pairRecipe(beef, [cabernet, pinot]);
    expect(ids(pairing)[0]).toBe("cabernet");
  });

  it("lets an explicit light body override the grape", () => {
    const lightCab = bottle({ ...cabernet, id: "light-cab", name: "Light cabernet", body: "light" });
    expect(style(pairRecipe(beef, [lightCab]))).toBe("Full-bodied red, e.g. Barolo or Syrah");
  });

  it("reads Barolo from the name when the region field is empty", () => {
    const named = bottle({ id: "named-barolo", name: "Westgate Barolo", colour: "red" });
    expect(ids(pairRecipe(beef, [named, chablis]))[0]).toBe("named-barolo");
  });

  it("pairs roast duck with Pinot and not Cabernet", () => {
    const pairing = pairRecipe(dish("Roast duck", ["duck"]), [cabernet, pinot]);
    expect(ids(pairing)).toEqual(["pinot"]);
  });

  it("pairs lemon sole with Muscadet and refuses a tannic red", () => {
    const sole = dish("Lemon sole", ["lemon sole", "lemon"]);
    const pairing = pairRecipe(sole, [cabernet, muscadet]);
    expect(ids(pairing)).toEqual(["muscadet"]);
    expect(pairing.wines[0]?.name).toBe("Example Muscadet");
    expect(style(pairRecipe(sole, [cabernet]))).toBe("Crisp white, e.g. Chablis or Muscadet");
  });

  it("pairs Thai green curry with off-dry Riesling and not Barolo", () => {
    const curry = dish("Thai green curry", ["chicken", "coconut milk", "green curry paste", "chilli"]);
    const pairing = pairRecipe(curry, [barolo, riesling]);
    expect(ids(pairing)).toEqual(["riesling"]);
  });

  it("pairs chilli con carne with Malbec and asks for a juicy red when the cellar is tannic", () => {
    const chilli = dish("Chilli con carne", ["beef mince", "tomato", "kidney beans", "chilli"]);
    expect(ids(pairRecipe(chilli, [barolo, malbec]))[0]).toBe("malbec");
    expect(style(pairRecipe(chilli, [barolo]))).toBe("Juicy red, e.g. Grenache or Malbec");
  });

  it("prefers Chianti to oaked Chardonnay and to Barossa Shiraz with tomato pasta", () => {
    const pasta = dish("Tomato tagliatelle", ["tomato", "tagliatelle", "garlic"]);
    expect(ids(pairRecipe(pasta, [chardonnay, chianti]))).toEqual(["chianti"]);
    const bolognese = dish("Beef ragu", ["beef", "tomato", "tagliatelle"]);
    expect(ids(pairRecipe(bolognese, [shiraz, chianti]))[0]).toBe("chianti");
  });

  it("pairs chocolate with port, and names a sweet wine when the cellar is dry", () => {
    const tart = dish("Chocolate tart", ["dark chocolate", "butter", "flour"]);
    expect(ids(pairRecipe(tart, [barolo, port]))).toEqual(["port"]);
    expect(style(pairRecipe(tart, [barolo]))).toBe("Sweet fortified, e.g. port or Banyuls");
  });

  it("ignores a bottle with no stock", () => {
    const gone = { ...barolo, bottles: 0 };
    expect(style(pairRecipe(beef, [gone, chablis]))).toBe("Full-bodied red, e.g. Barolo or Syrah");
  });

  it("lists a written option from each price band, cheapest first", () => {
    const recipe = dish("Roast beef", ["beef"]);
    const house = bottle({ id: "house", name: "House claret 2019", colour: "red", grape: "Merlot", price: 12 });
    const rioja = bottle({ id: "rioja", name: "Example Rioja 2018", colour: "red", grape: "Tempranillo", price: 24 });
    const baroloPriced = bottle({ id: "barolo", name: "Example Barolo 2019", colour: "red", grape: "Nebbiolo", region: "Barolo", price: 80 });
    recipe.winePairing = {
      style: "Full-bodied red, e.g. Barolo or Syrah",
      updatedAt: "2026-12-16T12:00:00.000Z",
      options: [
        { wineId: "barolo", tier: "special", note: "Firm tannins for the seared crust." },
        { wineId: "missing", tier: "mid", note: "Gone." },
        { wineId: "house", tier: "everyday", note: "A softer claret for a weeknight." },
        { wineId: "rioja", tier: "mid", note: "Cedar and cherry for the meat." },
      ],
    };
    const pairing = pairRecipe(recipe, [baroloPriced, house, rioja, pinot]);
    expect(ids(pairing)).toEqual(["house", "rioja", "barolo"]);
    expect(pairing.wines.map((wine) => wine.tier)).toEqual(["everyday", "mid", "special"]);
    expect(pairing.wines[0]?.tierLabel).toBe("Everyday · £12");
    expect(pairing.wines[2]?.note).toBe("Firm tannins for the seared crust.");
    expect(pairing.style).toBe("Full-bodied red, e.g. Barolo or Syrah");
  });

  it("still reads the older wineIds list, and skips an empty bottle", () => {
    const recipe = dish("Roast beef", ["beef"]);
    recipe.winePairing = { wineIds: ["missing", "barolo"], style: "A mature claret", note: "Written for the rib." };
    const pairing = pairRecipe(recipe, [{ ...barolo, bottles: 0 }, chianti]);
    expect(ids(pairing)).toEqual(["chianti"]);
    expect(pairing.wines[0]?.note).toBe("Tannin and weight for the meat.");
    expect(pairing.style).toBe("A mature claret");
  });

  it("keeps a written style beside the ranked bottles", () => {
    const recipe = dish("Roast beef", ["beef"]);
    recipe.winePairing = { style: "Whatever is open" };
    const pairing = pairRecipe(recipe, [barolo]);
    expect(ids(pairing)).toEqual(["barolo"]);
    expect(pairing.style).toBe("Whatever is open");
    expect(pairing.wines[0]?.note).toBe("Tannin and weight for the meat.");
  });

  it("uses the written style when nothing listed or ranked is in stock", () => {
    const recipe = dish("Roast beef", ["beef"]);
    recipe.winePairing = { style: "A mature claret", wineIds: ["missing", "barolo"] };
    const pairing = pairRecipe(recipe, [{ ...barolo, bottles: 0 }, chablis]);
    expect(pairing.wines).toEqual([]);
    expect(pairing.style).toBe("A mature claret");
  });
});

describe("party pairings", () => {
  function party(menu: string[]): Party {
    return {
      schema: 1,
      id: "dinner",
      name: "Dinner",
      date: "2026-06-01",
      serveTime: "19:30",
      guests: [],
      menu: menu.map((recipeId) => ({ recipeId, servings: 4 })),
      notes: "",
      tasks: [],
      shopping: [],
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-01T00:00:00.000Z",
    };
  }

  it("gives each course its own bottle and stays quiet on a side", () => {
    const prawns = dish("Prawn cocktail", ["prawns", "lemon"], ["Starter"]);
    prawns.id = "prawns";
    const roast = dish("Roast beef", ["beef"], ["Dinner"]);
    roast.id = "roast";
    const greens = dish("Buttered greens", ["cabbage", "butter"], ["Side"]);
    greens.id = "greens";
    const tart = dish("Chocolate tart", ["dark chocolate"], ["Dessert"]);
    tart.id = "tart";
    const rows = pairParty(party(["prawns", "roast", "greens", "tart"]), [prawns, roast, greens, tart], [muscadet, barolo, port, cabernet]);
    expect(rows.map((row) => row.course)).toEqual(["Starter", "Main", "Side", "Dessert"]);
    expect(courseIds(rows[0]?.pairing)).toEqual(["muscadet"]);
    expect(courseIds(rows[1]?.pairing)).toEqual(["barolo"]);
    expect(rows[2]?.pairing).toBeNull();
    expect(courseIds(rows[3]?.pairing)).toEqual(["port"]);
  });

  it("reuses one bottle for two steaks, and splits them when a second red fits", () => {
    const first = dish("Ribeye", ["ribeye"]);
    first.id = "ribeye";
    const second = dish("Sirloin", ["sirloin"]);
    second.id = "sirloin";
    const one = pairParty(party(["ribeye", "sirloin"]), [first, second], [barolo]);
    expect(one[0]?.byDish?.map((item) => courseIds(item)[0])).toEqual(["barolo", "barolo"]);
    const two = pairParty(party(["ribeye", "sirloin"]), [first, second], [barolo, chianti]);
    expect(two[0]?.byDish?.map((item) => courseIds(item)[0])).toEqual(["barolo", "chianti"]);
  });

  it("keeps a written white on the white side and still pours a red", () => {
    const roast = dish("Roast beef", ["beef"], ["Dinner"]);
    roast.id = "roast";
    roast.winePairing = { wineIds: ["chablis", "missing"], prefer: "red" };
    const rows = pairParty(party(["roast"]), [roast], [barolo, chablis]);
    const meal = rows[0]?.pairing;
    expect(menuIds(meal?.red)).toEqual(["barolo"]);
    expect(menuIds(meal?.white)).toEqual(["chablis"]);
  });

  it("lets the main drive a course, and demotes a red that clashes with a sharp side", () => {
    const chicken = dish("Roast chicken", ["chicken"], ["Dinner"]);
    chicken.id = "chicken";
    chicken.winePairing = {
      role: "main",
      weight: 2,
      prefer: "white",
      options: {
        red: [{ wineId: "barolo", tier: "special", note: "A big red." }],
        white: [{ wineId: "chablis", tier: "mid", note: "Lemon for the chicken." }],
      },
    };
    const parsnips = dish("Roast parsnips", ["parsnips", "butter"], ["Side"]);
    parsnips.id = "parsnips";
    parsnips.winePairing = {
      role: "side",
      weight: 2,
      clash: ["sweet"],
      options: { white: [{ wineId: "pudding", tier: "special", note: "Too sweet to drive." }] },
    };
    const sauce = dish("Delicate fish sauce", ["fish"], ["Sauce"]);
    sauce.id = "sauce";
    sauce.winePairing = { role: "sauce", weight: 1, clash: ["tannic-red", "heavy-red"] };
    const meal = pairMeal([chicken, parsnips], [barolo, chablis, bottle({ id: "pudding", name: "Example Sauternes", colour: "dessert", grape: "Semillon", price: 60 })]);
    expect(meal.prefer).toBe("white");
    expect(ids(meal.white)).toEqual(["chablis"]);
    expect(ids(meal.red)).toEqual(["barolo"]);
    const sharp = pairMeal([chicken, sauce], [barolo, chablis]);
    expect(sharp.red.wines[0]?.demoted).toBe(true);
    expect(leadBottle(sharp.white)?.id).toBe("chablis");
  });
});
