import { describe, expect, it } from "vitest";
import {
  bottleLabel,
  cellarValue,
  cellarValueNote,
  sortWines,
  changeStock,
  colourOf,
  formatCellarValue,
  labelPaths,
  locationOf,
  parseCellar,
  priceLabel,
  serializeCellar,
  winesIn,
} from "./cellar";

describe("cellar", () => {
  it("reads short details and keeps producer and grape notes", () => {
    const cellar = parseCellar({
      schema: 1,
      wines: [
        {
          id: "claret",
          name: "Example Claret",
          tastingNotes: "Blackcurrant.",
          grape: "Cabernet Sauvignon",
          grapeDetail: "A short grape note.",
          abv: 13.5,
          producer: "Example Estate",
          producerNote: "A short producer note.",
          price: 24,
          stock: 3,
          color: "red",
        },
      ],
    });
    const wine = cellar.wines[0];
    expect(wine.notes).toBe("Blackcurrant.");
    expect(wine.grapeDetail).toBe("A short grape note.");
    expect(wine.producerDetail).toBe("A short producer note.");
    expect(wine.alcohol).toBe("13.5%");
    expect(wine.bottles).toBe(3);
    expect(wine.colour).toBe("red");
    expect(priceLabel(wine)).toBe("£24");
    expect(wine.label).toBe("");
  });

  it("keeps a label path and drops anything that is not a private file path", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Claret", label: "cellar/labels/claret.jpg", bottles: 1, colour: "red" },
        { name: "Example Blanc", labelPath: "cellar/labels/blanc.jpg", bottles: 1, colour: "white" },
        { name: "Remote", label: "https://example.com/label.jpg", bottles: 1, colour: "red" },
        { name: "Inline", label: "data:image/jpeg;base64,abc", bottles: 1, colour: "red" },
        { name: "Slip", label: "cellar/../../secret.jpg", bottles: 1, colour: "red" },
      ],
    });
    expect(cellar.wines.map((wine) => wine.label)).toEqual([
      "cellar/labels/claret.jpg",
      "cellar/labels/blanc.jpg",
      "",
      "",
      "",
    ]);
    const saved = serializeCellar(cellar);
    expect(saved.wines[0].label).toBe("cellar/labels/claret.jpg");
    expect(changeStock(cellar.wines[0], -1).label).toBe("cellar/labels/claret.jpg");
  });

  it("counts sherry as dessert and accepts rosé spellings", () => {
    expect(colourOf("sherry")).toBe("dessert");
    expect(colourOf("rosé")).toBe("rosé");
    expect(colourOf("rose")).toBe("rosé");
    const cellar = parseCellar({
      wines: [
        { id: "a", name: "Example Pedro", colour: "sherry", bottles: 2 },
        { id: "b", name: "Example Rosé", colour: "rose", bottles: 1 },
        { id: "c", name: "Example Red", colour: "red", bottles: 1 },
      ],
    });
    expect(winesIn(cellar.wines, "dessert").map((wine) => wine.name)).toEqual(["Example Pedro"]);
    expect(winesIn(cellar.wines, "rosé").map((wine) => wine.name)).toEqual(["Example Rosé"]);
    expect(winesIn(cellar.wines, "red")).toHaveLength(1);
  });

  it("adds a bottle and will not open below zero", () => {
    const wine = parseCellar({ wines: [{ name: "Example", bottles: 1, colour: "white" }] }).wines[0];
    expect(changeStock(wine, 1).bottles).toBe(2);
    expect(changeStock(wine, -1).bottles).toBe(0);
    expect(changeStock(changeStock(wine, -1), -1).bottles).toBe(0);
    expect(bottleLabel(1)).toBe("1 bottle");
    expect(bottleLabel(0)).toBe("0 bottles");
  });

  it("keeps a price that is not a plain amount, and floors a negative count", () => {
    const cellar = parseCellar({
      wines: [{ name: "Example", price: "about twenty", bottles: -4, colour: "nope" }],
    });
    const wine = cellar.wines[0];
    expect(wine.priceText).toBe("about twenty");
    expect(wine.pricePounds).toBeNull();
    expect(priceLabel(wine)).toBe("about twenty");
    expect(wine.bottles).toBe(0);
    expect(wine.colour).toBeNull();
    expect(winesIn(cellar.wines, "all")).toHaveLength(1);
    expect(winesIn(cellar.wines, "white")).toHaveLength(0);
  });

  it("uses a stored id, and otherwise slugs the name with its position", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Barolo", bottles: 1 },
        { name: "Château Margaux", bottles: 1 },
        { id: "example-barolo-1", name: "Kept label", bottles: 1 },
        { name: "!!!", bottles: 1 },
      ],
    });
    expect(cellar.wines.map((wine) => wine.id)).toEqual([
      "example-barolo-1",
      "chateau-margaux-2",
      "example-barolo-1-3",
      "wine-4",
    ]);
  });

  it("keeps region, style, sweetness and body, and does not invent blanks", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Barolo", colour: "red", region: "Barolo", style: "traditional", sweetness: "dry", body: "full", bottles: 2 },
        { name: "Example Blanc", colour: "white", bottles: 1 },
      ],
    });
    expect(cellar.wines[0]).toMatchObject({ region: "Barolo", style: "traditional", sweetness: "dry", body: "full" });
    expect(cellar.wines[1]).toMatchObject({ region: "", style: "", sweetness: "", body: "" });
    const saved = serializeCellar(cellar);
    expect(saved.wines[0]).toMatchObject({ region: "Barolo", style: "traditional", sweetness: "dry", body: "full" });
    expect(saved.wines[1]).not.toHaveProperty("region");
    expect(saved.wines[1]).not.toHaveProperty("body");
    expect(changeStock(cellar.wines[0], -1).region).toBe("Barolo");
  });

  it("writes the same fields back, with sherry already stored as dessert", () => {
    const cellar = parseCellar({
      wines: [{ name: "Example Pedro", colour: "sherry", grapeDetail: "Palomino note.", pricePence: 2800, bottles: 2 }],
    });
    const saved = serializeCellar({ ...cellar, updatedAt: "2026-12-09T00:00:00.000Z" });
    expect(saved.wines[0]).toMatchObject({
      name: "Example Pedro",
      colour: "dessert",
      grapeDetail: "Palomino note.",
      price: 28,
      bottles: 2,
      label: "",
      location: "",
    });
    expect(labelPaths(saved)).toEqual([]);
  });

  it("sums each priced bottle and leaves a blank price out", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Claret", price: 24, bottles: 3, colour: "red" },
        { name: "Example Blanc", price: "18.50", bottles: 2, colour: "white" },
        { name: "Example Fizz", price: "", bottles: 4, colour: "sparkling" },
        { name: "Example Pedro", price: "about twenty", bottles: 1, colour: "dessert" },
        { name: "Example Rosé", price: 12, bottles: 0, colour: "rosé" },
      ],
    });
    const value = cellarValue(cellar.wines);
    expect(value).toEqual({ pence: 10900, unpricedBottles: 5, unpricedWines: 2 });
    expect(formatCellarValue(value!.pence)).toBe("£109");
    expect(cellarValueNote(value!)).toBe("5 bottles not included");
    expect(cellarValueNote({ pence: 2400, unpricedBottles: 1, unpricedWines: 1 })).toBe("1 bottle not included");
  });

  it("does not invent a total when no wine has a price", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Claret", price: "", bottles: 4 },
        { name: "Example Blanc", bottles: 1 },
        { name: "Example Fizz", price: "about twenty", bottles: 2 },
      ],
    });
    expect(cellar.wines.every((wine) => wine.pricePounds === null)).toBe(true);
    expect(cellarValue(cellar.wines)).toBeNull();
    expect(cellarValue([])).toBeNull();
  });

  it("names an unpriced wine when it has no bottles to count", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Claret", price: 10, bottles: 1 },
        { name: "Example Blanc", price: "", bottles: 0 },
        { name: "Example Fizz", price: "", bottles: 0 },
      ],
    });
    const value = cellarValue(cellar.wines);
    expect(value).toEqual({ pence: 1000, unpricedBottles: 0, unpricedWines: 2 });
    expect(formatCellarValue(1000)).toBe("£10");
    expect(cellarValueNote(value!)).toBe("2 wines not included");
    expect(cellarValueNote({ pence: 0, unpricedBottles: 0, unpricedWines: 1 })).toBe("1 wine not included");
    expect(cellarValueNote({ pence: 2400, unpricedBottles: 0, unpricedWines: 0 })).toBe("");
  });

  it("keeps a real zero price in the total", () => {
    const cellar = parseCellar({
      wines: [{ name: "Example Claret", price: 0, bottles: 2 }],
    });
    expect(cellarValue(cellar.wines)).toEqual({ pence: 0, unpricedBottles: 0, unpricedWines: 0 });
    expect(formatCellarValue(1850)).toBe("£18.50");
  });

  it("stores one location and filters it apart from colour", () => {
    expect(locationOf("fridge")).toBe("Wine rack / fridge");
    expect(locationOf("Boxed")).toBe("Boxed");
    expect(locationOf("cellar")).toBeNull();
    const cellar = parseCellar({
      wines: [
        { name: "Example Claret", colour: "red", location: "Wine rack / fridge", bottles: 2 },
        { name: "Example Blanc", colour: "white", location: "Boxed", bottles: 1 },
        { name: "Example Fizz", colour: "red", location: "boxed", bottles: 1 },
      ],
    });
    expect(cellar.wines.map((wine) => wine.location)).toEqual(["Wine rack / fridge", "Boxed", "Boxed"]);
    expect(winesIn(cellar.wines, "all", "Boxed").map((wine) => wine.name)).toEqual(["Example Blanc", "Example Fizz"]);
    expect(winesIn(cellar.wines, "red", "Wine rack / fridge").map((wine) => wine.name)).toEqual(["Example Claret"]);
    expect(winesIn(cellar.wines, "white").map((wine) => wine.name)).toEqual(["Example Blanc"]);
    const saved = serializeCellar(cellar);
    expect(saved.wines[0].location).toBe("Wine rack / fridge");
    expect(changeStock(cellar.wines[0], 1).location).toBe("Wine rack / fridge");
  });

  it("sorts by the bottle price, and leaves a blank or written price at the end", () => {
    const cellar = parseCellar({
      wines: [
        { name: "Example Rosé", price: 12, bottles: 1, colour: "rosé" },
        { name: "Example Claret", price: 48, bottles: 1, colour: "red" },
        { name: "Example Fizz", price: "", bottles: 2, colour: "sparkling" },
        { name: "Example Blanc", price: "18.50", bottles: 1, colour: "white" },
        { name: "Example Pedro", price: "about twenty", bottles: 1, colour: "dessert" },
        { name: "Example Orange", price: 32, bottles: 1, colour: "orange", location: "Boxed" },
        { name: "Example Pinot", price: 22, bottles: 1, colour: "red", location: "Boxed" },
        { name: "Example Gift", price: 0, bottles: 1, colour: "white" },
      ],
    });
    const wines = cellar.wines;
    const order = wines.map((wine) => wine.name);
    const high = ["Example Claret", "Example Orange", "Example Pinot", "Example Blanc", "Example Rosé", "Example Gift", "Example Fizz", "Example Pedro"];
    const low = ["Example Gift", "Example Rosé", "Example Blanc", "Example Pinot", "Example Orange", "Example Claret", "Example Fizz", "Example Pedro"];
    expect(sortWines(wines, "price-desc").map((wine) => wine.name)).toEqual(high);
    expect(sortWines(wines, "price-asc").map((wine) => wine.name)).toEqual(low);
    expect(sortWines(wines, "name").map((wine) => wine.name)).toEqual([
      "Example Blanc",
      "Example Claret",
      "Example Fizz",
      "Example Gift",
      "Example Orange",
      "Example Pedro",
      "Example Pinot",
      "Example Rosé",
    ]);
    expect(wines.map((wine) => wine.name)).toEqual(order);
    const total = cellarValue(wines);
    expect(cellarValue(sortWines(wines, "price-desc"))).toEqual(total);
    expect(cellarValue(sortWines(wines, "price-asc"))).toEqual(total);
    expect(cellarValue(sortWines(wines, "name"))).toEqual(total);
    expect(sortWines(winesIn(wines, "red"), "price-desc").map((wine) => wine.name)).toEqual(["Example Claret", "Example Pinot"]);
    expect(sortWines(winesIn(wines, "red", "Boxed"), "price-asc").map((wine) => wine.name)).toEqual(["Example Pinot"]);
    expect(cellarValue(winesIn(wines, "red", "Boxed"))).toEqual(cellarValue(sortWines(winesIn(wines, "red", "Boxed"), "name")));
  });
});
