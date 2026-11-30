import { zipSync, gzipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { eventsForParty, icsDocument, monthMatrix } from "./calendar";
import { parseDiary } from "./looks";
import { blankRecipe, importPaprika, normaliseKey, recipesFromHtml } from "./importRecipe";
import { formatMeasure, parseIngredientLine, tidyMeasure, timersIn } from "./measure";
import { mergeDoc } from "./merge";
import { buildSchedule, mergeIngredients, shopFromPlan } from "./plan";
import { type MealPlan } from "./types";

describe("measures", () => {
  it("parses counts and metric units", () => {
    const onions = parseIngredientLine("2 onions");
    expect(onions.quantity).toBe(2);
    expect(onions.unit).toBe("");
    expect(onions.item).toBe("onions");
    const tomatoes = parseIngredientLine("200 g tomatoes");
    expect(tomatoes.quantity).toBe(200);
    expect(tomatoes.unit).toBe("g");
    expect(tomatoes.aisle).toBe("Produce");
    const salt = parseIngredientLine("1/2 tsp salt");
    expect(salt.quantity).toBe(0.5);
    expect(salt.unit).toBe("tsp");
  });

  it("scales into kilograms", () => {
    const scaled = tidyMeasure(600, "g", 2);
    expect(scaled).toEqual({ quantity: 1.2, unit: "kg" });
    expect(formatMeasure(scaled.quantity, scaled.unit)).toBe("1.2 kg");
  });

  it("finds a timer in a step", () => {
    expect(timersIn("Toast it for 2 minutes, then rest.").map((timer) => timer.seconds)).toEqual([120]);
  });
});

describe("imports", () => {
  it("reads schema.org JSON-LD", () => {
    const html = `<script type="application/ld+json">{"@type":"Recipe","name":"Toast","recipeYield":"2","recipeIngredient":["1 slice bread"],"recipeInstructions":[{"@type":"HowToStep","text":"Toast it for 2 minutes."}]}</script>`;
    const [recipe] = recipesFromHtml(html);
    expect(recipe.name).toBe("Toast");
    expect(recipe.steps[0]?.text).toBe("Toast it for 2 minutes.");
    expect(recipe.ingredients[0]?.item).toContain("bread");
  });

  it("unzips a paprika archive and skips a duplicate", () => {
    const raw = {
      name: "Toast",
      ingredients: "1 slice bread",
      directions: "Toast it for 2 minutes.",
      servings: "1",
      categories: ["Breakfast"],
      rating: 4,
      source_url: "https://example.com/toast",
      photo_data: "aGVsbG8=",
    };
    const gzipped = gzipSync(strToU8(JSON.stringify(raw)));
    const archive = zipSync({ "toast.paprikarecipe": gzipped });
    const existing = blankRecipe("Other");
    const first = importPaprika(archive, [existing]);
    expect(first.imported).toHaveLength(1);
    expect(first.photos).toHaveLength(1);
    expect(first.imported[0]?.categories).toEqual(["Breakfast"]);
    const again = importPaprika(archive, first.imported);
    expect(again.skipped).toBe(1);
    expect(again.imported).toHaveLength(0);
    expect(normaliseKey("Toast", "https://example.com/toast")).toBe(normaliseKey(" toast ", "https://example.com/toast"));
  });
});

describe("plans", () => {
  it("puts a brine the day before three days out and works back from serving", () => {
    const recipe = blankRecipe("Chicken");
    recipe.steps = [
      { id: "a", text: "Brine the chicken overnight." },
      { id: "b", text: "Roast for 60 minutes." },
    ];
    const tasks = buildSchedule([recipe], "19:30");
    const brine = tasks.find((task) => task.text.includes("Brine"));
    const roast = tasks.find((task) => task.text.includes("Roast"));
    expect(brine?.dayOffset).toBe(-3);
    expect(roast?.dayOffset).toBe(0);
    expect(roast?.time).toBe("18:30");
  });

  it("uses an explicit make-ahead hint", () => {
    const recipe = blankRecipe("Dough");
    recipe.makeAhead = [{ id: "m", dayOffset: -2, text: "Mix the dough" }];
    recipe.steps = [{ id: "s", text: "Bake for 20 minutes." }];
    const tasks = buildSchedule([recipe], "13:00");
    expect(tasks.some((task) => task.dayOffset === -2 && task.text.includes("Mix the dough"))).toBe(true);
    expect(tasks.some((task) => task.dayOffset === 0 && task.text.includes("Bake"))).toBe(true);
  });

  it("merges the same ingredient and keeps a tick", () => {
    const tomato = parseIngredientLine("200 g tomatoes");
    const more = parseIngredientLine("300 g tomatoes");
    const items = mergeIngredients(
      [
        { title: "Salad", ingredients: [tomato], factor: 1 },
        { title: "Sauce", ingredients: [more], factor: 1 },
      ],
      [{ id: "old", item: "tomatoes", quantity: 1, unit: "g", aisle: "Produce", checked: true, from: [] }],
    );
    expect(items).toHaveLength(1);
    expect(items[0]?.quantity).toBe(500);
    expect(items[0]?.checked).toBe(true);
    expect(items[0]?.from).toEqual(["Salad", "Sauce"]);
  });

  it("builds a shopping list from the week", () => {
    const recipe = blankRecipe("Toast");
    recipe.ingredients = [parseIngredientLine("2 slices bread")];
    const plan: MealPlan = { schema: 1, weekOf: "2026-11-30", days: { "2026-11-30": { dinner: recipe.id } } };
    const items = shopFromPlan(plan, [recipe]);
    expect(items.map((item) => item.item)).toContain("slices bread");
  });
});

describe("calendar", () => {
  it("builds a London calendar file for the party and the prep day", () => {
    const recipe = blankRecipe("Chicken");
    recipe.makeAhead = [{ id: "m", dayOffset: -2, text: "Make the stock" }];
    recipe.steps = [{ id: "s", text: "Roast for 60 minutes." }];
    const tasks = buildSchedule([recipe], "19:30");
    const events = eventsForParty({
      schema: 1,
      id: "sunday-lunch",
      name: "Sunday lunch",
      date: "2026-12-20",
      serveTime: "19:30",
      guests: ["Grace"],
      menu: [],
      notes: "",
      tasks,
      shopping: [],
      createdAt: "",
      updatedAt: "",
    });
    expect(events.map((event) => event.date).sort()).toEqual(["2026-12-18", "2026-12-20"]);
    const ics = icsDocument(events).replace(/\r\n /g, "");
    expect(ics).toContain("TZID:Europe/London");
    expect(ics).toContain("DTSTART;TZID=Europe/London:20261220T");
    expect(ics).toContain("Make the stock");
    expect(ics).toContain("Roast for 60 minutes.");
    expect(monthMatrix(2026, 11)[0]).toHaveLength(7);
    const morning = icsDocument([
      { uid: "look@life-data", date: "2026-12-01", start: "07:00", end: "07:30", summary: "Tuesday", description: "Navy fine-rib" },
    ]).replace(/\r\n /g, "");
    expect(morning).toContain("DTSTART;TZID=Europe/London:20261201T070000");
    expect(parseDiary("")).toEqual([]);
    expect(parseDiary("not json")).toEqual([]);
    expect(parseDiary(JSON.stringify([{ date: "2026-12-01", title: "Office", start: "09:00", end: "17:00", kind: "work" }]))[0]?.kind).toBe("work");
  });
});

describe("merge", () => {
  it("unions ingredients by id and keeps the newer note", () => {
    const remote = { updatedAt: "2026-11-01T00:00:00.000Z", notes: "old", ingredients: [{ id: "a", item: "salt" }] };
    const local = {
      updatedAt: "2026-11-02T00:00:00.000Z",
      notes: "new",
      ingredients: [{ id: "b", item: "pepper" }],
    };
    const merged = mergeDoc(remote, local) as { notes: string; ingredients: Array<{ id: string }> };
    expect(merged.notes).toBe("new");
    expect(merged.ingredients.map((item) => item.id).sort()).toEqual(["a", "b"]);
  });
});
