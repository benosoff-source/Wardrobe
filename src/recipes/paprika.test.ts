import { describe, expect, it } from "vitest";
import { blankRecipe } from "../life/importRecipe";
import { buildPaprikaArchive, gzipStored, paprikaRecipeDocument, paprikaUid } from "./paprika";

async function gunzip(data: Uint8Array): Promise<string> {
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new TextDecoder().decode(await new Response(stream).arrayBuffer());
}

function zipEntries(bytes: Uint8Array): Array<{ name: string; data: Uint8Array }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  expect(view.getUint32(eocd, true)).toBe(0x06054b50);
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  for (let index = 0; index < count; index += 1) {
    expect(view.getUint32(cursor, true)).toBe(0x02014b50);
    expect(view.getUint16(cursor + 10, true)).toBe(0);
    const size = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtra = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtra;
    entries.push({ name, data: bytes.slice(start, start + size) });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function sample() {
  const recipe = blankRecipe("Lemon tart");
  recipe.id = "lemon-tart";
  recipe.servings = 2;
  recipe.prepMinutes = 20;
  recipe.cookMinutes = 90;
  recipe.categories = ["Dessert"];
  recipe.tags = ["tart", "Dessert"];
  recipe.rating = 4;
  recipe.author = "Jane Cook";
  recipe.sourceUrl = "https://example.com/lemon-tart";
  recipe.imageUrl = "https://example.com/lemon-tart.jpg";
  recipe.notes = "Rest the pastry.\n\nSource: Jane Cook";
  recipe.createdAt = "2026-11-30T12:00:00.000Z";
  recipe.ingredients = [
    { id: "h", quantity: null, unit: "", item: "For the pastry:", aisle: "Other" },
    { id: "a", quantity: 100, unit: "g", item: "flour", aisle: "Other" },
    { id: "b", quantity: 0.5, unit: "tsp", item: "salt", aisle: "Other" },
    { id: "c", quantity: null, unit: "", item: "lemon zest", aisle: "Other" },
  ];
  recipe.steps = [
    { id: "s1", text: "Beat the eggs." },
    { id: "s2", text: "  Beat the eggs.  " },
    { id: "s3", text: "Bake until set." },
  ];
  recipe.makeAhead = [{ id: "m", dayOffset: -1, text: "Chill the pastry overnight." }];
  return recipe;
}

describe("paprika export", () => {
  it("maps scaled recipe fields onto the Paprika 3 document", () => {
    const document = paprikaRecipeDocument(sample(), 2);
    expect(document.uid).toBe(paprikaUid("lemon-tart"));
    expect(document.uid).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/);
    expect(document.name).toBe("Lemon tart");
    expect(document.servings).toBe("2 servings · 2×");
    expect(document.prep_time).toBe("20 min");
    expect(document.cook_time).toBe("1 hr 30 min");
    expect(document.total_time).toBe("1 hr 50 min");
    expect(document.ingredients).toBe("For the pastry:\n200 g flour\n1 tsp salt\nlemon zest");
    expect(document.directions).toBe("Beat the eggs.\nBake until set.");
    expect(document.description).toBe("Rest the pastry.");
    expect(document.notes).toBe("Rest the pastry.\n\nSource: Jane Cook\n\nThe day before: Chill the pastry overnight.");
    expect(document.source).toBe("Jane Cook");
    expect(document.source_url).toBe("https://example.com/lemon-tart");
    expect(document.image_url).toBe("https://example.com/lemon-tart.jpg");
    expect(document.categories).toEqual(["Dessert", "tart"]);
    expect(document.rating).toBe(4);
    expect(document.created).toBe("2026-11-30 12:00:00");
    expect(document.nutritional_info).toBe("");
    expect(document.difficulty).toBe("");
    expect(document.photo).toBe("");
    expect(document.photo_hash).toBe("");
    expect(document.photo_large).toBeNull();
    expect(document.scale).toBeNull();
    expect(Object.keys(document)).toEqual([
      "uid",
      "name",
      "ingredients",
      "directions",
      "description",
      "notes",
      "nutritional_info",
      "servings",
      "difficulty",
      "prep_time",
      "cook_time",
      "total_time",
      "source",
      "source_url",
      "image_url",
      "photo",
      "photo_hash",
      "photo_large",
      "scale",
      "hash",
      "categories",
      "rating",
      "created",
    ]);
  });

  it("keeps a Makes line when the recipe has no serving count", () => {
    const recipe = blankRecipe("Gougères");
    recipe.servings = null as unknown as number;
    recipe.notes = "Makes: makes 60";
    recipe.ingredients = [{ id: "a", quantity: 140, unit: "ml", item: "milk", aisle: "Dairy & eggs" }];
    const document = paprikaRecipeDocument(recipe, 1.5);
    expect(document.servings).toBe("Makes: makes 60 · 1 ½×");
    expect(document.ingredients).toBe("210 ml milk");
  });

  it("reads a book source from notes and keeps one serving singular", () => {
    const recipe = blankRecipe("Pickle liquor");
    recipe.notes = "Source: The Silver Spoon\n\nLeave it to cool.";
    recipe.servings = 1;
    const document = paprikaRecipeDocument(recipe, 1);
    expect(document.servings).toBe("1 serving");
    expect(document.source).toBe("The Silver Spoon");
    expect(document.description).toBe("Leave it to cool.");
    expect(document.notes).toContain("Source: The Silver Spoon");
  });

  it("writes a zip whose paprikarecipe entry gunzips to that JSON", async () => {
    const recipe = sample();
    const archive = await buildPaprikaArchive(recipe, 2);
    expect(archive.filename).toBe("lemon-tart.paprikarecipes");
    expect(archive.entryName).toBe("lemon-tart.paprikarecipe");
    expect(archive.bytes[0]).toBe(0x50);
    expect(archive.bytes[1]).toBe(0x4b);
    const entries = zipEntries(archive.bytes);
    expect(entries.map((entry) => entry.name)).toEqual(["lemon-tart.paprikarecipe"]);
    expect(entries[0].data[0]).toBe(0x1f);
    expect(entries[0].data[1]).toBe(0x8b);
    const parsed = JSON.parse(await gunzip(entries[0].data)) as ReturnType<typeof paprikaRecipeDocument>;
    expect(parsed.name).toBe("Lemon tart");
    expect(parsed.ingredients).toBe("For the pastry:\n200 g flour\n1 tsp salt\nlemon zest");
    expect(parsed.directions).toBe("Beat the eggs.\nBake until set.");
    expect(parsed.servings).toBe("2 servings · 2×");
    expect(parsed.source).toBe("Jane Cook");
    expect(parsed.categories).toEqual(["Dessert", "tart"]);
    expect(parsed.uid).toBe(paprikaUid("lemon-tart"));
    expect(parsed.hash).toMatch(/^[0-9A-F]{64}$/);
    expect(parsed.created).toBe("2026-11-30 12:00:00");
    expect(parsed.notes).toContain("The day before: Chill the pastry overnight.");
    expect(parsed.image_url).toBe("https://example.com/lemon-tart.jpg");
  });

  it("gunzips the stored-block fallback used without CompressionStream", async () => {
    const text = "Crème brûlée — ½ tsp";
    expect(await gunzip(gzipStored(new TextEncoder().encode(text)))).toBe(text);
  });
});
