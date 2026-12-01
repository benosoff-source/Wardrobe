import { describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import fs from "node:fs";
import { recipeFromFields } from "./importRecipe";
import type { Recipe } from "./types";
import {
  linesInReadingOrder,
  paperBounds,
  recipeFromCookbookLines,
  recipeFromOcrImage,
  recipeFromVision,
  recipeUsable,
  stretchContrast,
  type OcrWord,
} from "./photoRecipe";

function word(text: string, x: number, y: number): OcrWord {
  return { text, x, y, h: 18, confidence: 90 };
}

describe("cookbook photo reading", () => {
  it("reads the left column before the right, and drops the intro and caption", () => {
    const words: OcrWord[] = [
      word("Lemon", 40, 20), word("and", 100, 20), word("thyme", 150, 20), word("tart", 230, 20),
      word("This", 40, 70), word("tart", 90, 70), word("started", 140, 70), word("as", 220, 70), word("a", 250, 70), word("Sunday", 280, 70), word("experiment.", 360, 70),
      word("Serves", 40, 110), word("6", 110, 110), word("Prep", 140, 110), word("25", 190, 110), word("min", 230, 110), word("Cook", 280, 110), word("40", 340, 110), word("min", 380, 110),
      word("200", 30, 180), word("g", 70, 180), word("plain", 100, 180), word("flour", 160, 180),
      word("Heat", 420, 180), word("the", 480, 180), word("oven", 530, 180), word("to", 590, 180), word("180C.", 630, 180),
      word("100", 30, 220), word("g", 70, 220), word("cold", 100, 220), word("butter", 160, 220),
      word("Rub", 420, 220), word("the", 470, 220), word("butter", 520, 220), word("into", 590, 220), word("the", 640, 220), word("flour.", 690, 220),
      word("2", 30, 260), word("tbsp", 55, 260), word("cold", 110, 260), word("water", 160, 260),
      word("Bake", 420, 260), word("the", 480, 260), word("pastry", 530, 260), word("for", 600, 260), word("15", 640, 260), word("minutes.", 680, 260),
      word("Photograph", 40, 340), word("opposite:", 150, 340), word("the", 250, 340), word("tart", 290, 340),
    ];
    const lines = linesInReadingOrder(words);
    const recipe = recipeFromCookbookLines(lines);
    expect(recipe?.name).toBe("Lemon and thyme tart");
    expect(recipe?.servings).toBe(6);
    expect(recipe?.prepMinutes).toBe(25);
    expect(recipe?.cookMinutes).toBe(40);
    expect(recipe?.ingredients.map((item) => `${item.quantity ?? ""} ${item.unit} ${item.item}`.trim())).toEqual([
      "200 g plain flour",
      "100 g cold butter",
      "2 tbsp cold water",
    ]);
    expect(recipe?.steps.map((step) => step.text)).toEqual([
      "Heat the oven to 180 C.",
      "Rub the butter into the flour.",
      "Bake the pastry for 15 minutes.",
    ]);
    expect(recipe?.steps.join(" ")).not.toMatch(/photograph|story|experiment/i);
  });

  it("rejects the nonsense a bad photo used to save", () => {
    const junk = recipeFromCookbookLines([
      { role: "banner", text: "Speed TS" },
      { role: "banner", text: "pox en Sipe" },
      { role: "banner", text: "ge. Bk Rosie d the story behind the cre: of this" },
      { role: "banner", text: "hotograph OPPOS!t = Trinity" },
    ]);
    expect(junk).toBeNull();
    expect(recipeUsable(recipeFromFields({ name: "Speed TS", ingredients: "pox en Sipe", directions: "ge. Bk Rosie" }))).toBe(false);
  });

  it("turns a vision model's JSON into quantity, unit, and steps", async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        title: "Lemon and thyme tart",
        servings: 6,
        prepMinutes: 25,
        cookMinutes: 40,
        ingredients: [
          { quantity: 200, unit: "g", item: "plain flour" },
          { quantity: 100, unit: "g", item: "cold butter" },
          { quantity: 2, unit: "tbsp", item: "thyme leaves" },
        ],
        steps: ["Heat the oven to 180°C.", "Rub the butter into the flour.", "Bake until the filling is just set."],
      }) } }],
    }))) as typeof fetch;
    const recipe = await recipeFromVision("data:image/jpeg;base64,abcd", "sk-test", fetchImpl);
    expect(recipe?.name).toBe("Lemon and thyme tart");
    expect(recipe?.ingredients[0]).toMatchObject({ quantity: 200, unit: "g", item: "plain flour" });
    expect(recipe?.steps).toHaveLength(3);
    expect(recipe?.notes ?? "").not.toMatch(/photograph|story/i);
  });
});

async function readFixture(name: string): Promise<Recipe | null> {
  const src = PNG.sync.read(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
    const bounds = paperBounds(src.data, src.width, src.height);
    expect(bounds).not.toBeNull();
    const box = bounds!;
    const crop = new PNG({ width: box.width * 2, height: box.height * 2 });
    for (let y = 0; y < crop.height; y += 1) {
      for (let x = 0; x < crop.width; x += 1) {
        const sx = box.x + Math.min(box.width - 1, Math.floor(x / 2));
        const sy = box.y + Math.min(box.height - 1, Math.floor(y / 2));
        const si = (src.width * sy + sx) << 2;
        const gray = Math.round(src.data[si] * 0.299 + src.data[si + 1] * 0.587 + src.data[si + 2] * 0.114);
        const di = (crop.width * y + x) << 2;
        crop.data[di] = crop.data[di + 1] = crop.data[di + 2] = gray;
        crop.data[di + 3] = 255;
      }
    }
    const flat = new Uint8Array(crop.width * crop.height);
    for (let i = 0; i < flat.length; i += 1) flat[i] = crop.data[i * 4];
    stretchContrast(flat);
    for (let i = 0; i < flat.length; i += 1) crop.data[i * 4] = crop.data[i * 4 + 1] = crop.data[i * 4 + 2] = flat[i];
    const path = `/tmp/${name}.clean.png`;
    fs.writeFileSync(path, PNG.sync.write(crop));
    return recipeFromOcrImage(path);
}

describe("a photographed cookbook page", () => {
  it("reads the title, measures, and method from a two-column page", async () => {
    const recipe = await readFixture("lemon-tart-page.png");
    expect(recipe?.name).toBe("Lemon and thyme tart");
    expect(recipe?.servings).toBe(6);
    expect(recipe?.prepMinutes).toBe(25);
    expect(recipe?.cookMinutes).toBe(40);
    const flour = recipe?.ingredients.find((item) => /flour/i.test(item.item));
    expect(flour).toMatchObject({ quantity: 200, unit: "g" });
    const butter = recipe?.ingredients.find((item) => /butter/i.test(item.item));
    expect(butter).toMatchObject({ quantity: 100, unit: "g" });
    expect(recipe?.ingredients.some((item) => /thyme/i.test(item.item) && item.unit === "tbsp")).toBe(true);
    expect(recipe?.steps.some((step) => /oven/i.test(step.text))).toBe(true);
    expect(recipe?.steps.some((step) => /breadcrumbs/i.test(step.text))).toBe(true);
    expect(JSON.stringify(recipe)).not.toMatch(/photograph|story behind/i);
  }, 60000);

  it("reads a second tilted two-column page, including a group heading", async () => {
    const recipe = await readFixture("chicken-soup-page.png");
    expect(recipe?.name).toBe("Chicken and barley soup");
    expect(recipe?.servings).toBe(4);
    expect(recipe?.prepMinutes).toBe(15);
    expect(recipe?.cookMinutes).toBe(45);
    expect(recipe?.ingredients.find((item) => /chicken thighs/i.test(item.item))).toMatchObject({ quantity: 500, unit: "g" });
    expect(recipe?.ingredients.find((item) => /barley/i.test(item.item))).toMatchObject({ quantity: 80, unit: "g" });
    expect(recipe?.ingredients.some((item) => /finish:/i.test(item.item))).toBe(true);
    expect(recipe?.steps.some((step) => /simmer/i.test(step.text))).toBe(true);
    expect(JSON.stringify(recipe)).not.toMatch(/photograph|story behind|market/i);
  }, 60000);
});
