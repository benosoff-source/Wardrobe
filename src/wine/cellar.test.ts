import { describe, expect, it } from "vitest";
import {
  bottleLabel,
  cellarValue,
  cellarValueNote,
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
});
