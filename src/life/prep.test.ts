import { describe, expect, it } from "vitest";
import { blankRecipe } from "./importRecipe";
import {
  AHEAD_START,
  classifyStep,
  shortPrepLabel,
  defaultServeTime,
  itemsForDay,
  itemsFromRecipe,
  mergePrepOrder,
  movePrepItem,
  parsePrep,
  readyMinute,
  recipesForDay,
  scheduleDay,
  schedulePrep,
  timeInOrder,
  type PrepItem,
} from "./prep";
import { emptyPlan, type MealPlan, type Party, type Recipe } from "./types";

const SERVE = 19 * 60 + 30;

function item(partial: Pick<PrepItem, "key" | "recipeId" | "text" | "kind" | "minutes"> & Partial<PrepItem>): PrepItem {
  return {
    stepId: partial.key,
    recipeName: partial.recipeId,
    occasion: "",
    label: partial.text,
    index: 0,
    anchor: "serve",
    readyAt: SERVE,
    ...partial,
  };
}

function overlaps(start: number, end: number, otherStart: number, otherEnd: number): boolean {
  return start < otherEnd && otherStart < end;
}

describe("short prep labels", () => {
  it("keeps an explicit label and shortens a long instruction", () => {
    expect(shortPrepLabel("Make the brine, then measure the water.", "Brine")).toBe("Brine");
    expect(shortPrepLabel("Salt the goose.")).toBe("Salt the goose");
    expect(shortPrepLabel("Brine the goose overnight.")).toBe("Brine the goose");
    expect(shortPrepLabel("Simmer for 20 minutes.")).toBe("Simmer");
    expect(shortPrepLabel("Sample roast: Roast for 90 minutes.")).toBe("Roast");
    expect(shortPrepLabel("Make the stuffing, then chill the balls.").split(/\s+/).length).toBeLessThanOrEqual(4);
  });
});

describe("classify steps", () => {
  it("treats a long bake, roast, simmer, or rest as hands-off", () => {
    expect(classifyStep("Bake for 25 minutes.")).toMatchObject({ kind: "hands-off", minutes: 25, explicit: true });
    expect(classifyStep("Roast for 75 minutes, basting once.")).toMatchObject({ kind: "hands-off", minutes: 75 });
    expect(classifyStep("Simmer for 1 hour.")).toMatchObject({ kind: "hands-off", minutes: 60 });
    expect(classifyStep("Leave to rest for 15 minutes.")).toMatchObject({ kind: "hands-off", minutes: 15 });
  });

  it("treats marinating and proving as hands-off even when the text gives no number", () => {
    expect(classifyStep("Marinate the chicken.")).toMatchObject({ kind: "hands-off", minutes: 30, explicit: false });
    expect(classifyStep("Leave the dough to prove.")).toMatchObject({ kind: "hands-off", minutes: 60, explicit: false });
    expect(classifyStep("Marinate overnight.")).toMatchObject({ kind: "hands-off", minutes: 480, explicit: true });
  });

  it("treats chopping and a short stir as hands-on", () => {
    const dice = classifyStep("Finely dice the onion.");
    expect(dice.kind).toBe("hands-on");
    expect(dice.explicit).toBe(false);
    expect(dice.minutes).toBeGreaterThan(0);
    expect(dice.minutes).toBeLessThanOrEqual(15);
    expect(classifyStep("Stir for 2 minutes.")).toMatchObject({ kind: "hands-on", minutes: 2, explicit: true });
  });

  it("uses the recipe's prep and cook times when no step states one", () => {
    const recipe = blankRecipe("Tray bake");
    recipe.prepMinutes = 20;
    recipe.cookMinutes = 40;
    recipe.steps = [
      { id: "a", text: "Chop the onions." },
      { id: "b", text: "Bake until golden." },
    ];
    const items = itemsFromRecipe(recipe, SERVE);
    expect(items.map((step) => [step.kind, step.minutes])).toEqual([
      ["hands-on", 20],
      ["hands-off", 40],
    ]);
  });
});

describe("schedule a day of cooking", () => {
  const season = item({ key: "c0", recipeId: "chicken", text: "Season the chicken.", kind: "hands-on", minutes: 10, index: 0 });
  const roast = item({ key: "c1", recipeId: "chicken", text: "Roast for 75 minutes.", kind: "hands-off", minutes: 75, index: 1 });
  const rest = item({ key: "c2", recipeId: "chicken", text: "Rest for 15 minutes.", kind: "hands-off", minutes: 15, index: 2 });
  const chop = item({ key: "v0", recipeId: "veg", text: "Chop the vegetables.", kind: "hands-on", minutes: 15, index: 0 });
  const vegRoast = item({ key: "v1", recipeId: "veg", text: "Roast for 40 minutes.", kind: "hands-off", minutes: 40, index: 1 });
  const salad = item({ key: "s0", recipeId: "salad", text: "Dress the salad.", kind: "hands-on", minutes: 10, index: 0 });
  const steps = [season, roast, rest, chop, vegRoast, salad];

  it("starts the long roast first and does the other hands-on work while it cooks", () => {
    const timed = schedulePrep(steps);
    const byKey = new Map(timed.map((step) => [step.key, step]));
    const seasoning = byKey.get("c0")!;
    const chickenRoast = byKey.get("c1")!;
    const chickenRest = byKey.get("c2")!;
    const chopping = byKey.get("v0")!;
    const vegetables = byKey.get("v1")!;
    const dressing = byKey.get("s0")!;

    expect(seasoning.end).toBe(chickenRoast.start);
    expect(chickenRoast.end).toBe(chickenRest.start);
    expect(chopping.end).toBe(vegetables.start);
    expect(chickenRest.end).toBe(SERVE);
    expect(vegetables.end).toBe(SERVE);
    expect(dressing.end).toBe(SERVE);

    expect(chopping.start).toBeGreaterThanOrEqual(chickenRoast.start);
    expect(chopping.start).toBeLessThan(chickenRoast.end);
    expect(chopping.end).toBeGreaterThan(chickenRoast.start);
    expect(dressing.start).toBeGreaterThanOrEqual(chickenRest.start);

    const handsOn = timed.filter((step) => step.kind === "hands-on");
    for (let index = 0; index < handsOn.length; index += 1) {
      for (let other = index + 1; other < handsOn.length; other += 1) {
        expect(overlaps(handsOn[index].start, handsOn[index].end, handsOn[other].start, handsOn[other].end)).toBe(false);
      }
    }

    expect(timed.map((step) => step.key)).toEqual(["c0", "c1", "v0", "v1", "c2", "s0"]);
  });

  it("starts the longer unattended dish before the shorter one", () => {
    const longPrep = item({ key: "a0", recipeId: "lamb", text: "Season the lamb.", kind: "hands-on", minutes: 10, index: 0 });
    const longCook = item({ key: "a1", recipeId: "lamb", text: "Roast for 90 minutes.", kind: "hands-off", minutes: 90, index: 1 });
    const shortPrep = item({ key: "b0", recipeId: "fish", text: "Oil the fish.", kind: "hands-on", minutes: 10, index: 0 });
    const shortCook = item({ key: "b1", recipeId: "fish", text: "Bake for 30 minutes.", kind: "hands-off", minutes: 30, index: 1 });
    const timed = schedulePrep([longPrep, longCook, shortPrep, shortCook]);
    const byKey = new Map(timed.map((step) => [step.key, step]));
    expect(byKey.get("a1")!.start).toBeLessThan(byKey.get("b1")!.start);
    expect(byKey.get("a0")!.start).toBeLessThan(byKey.get("b0")!.start);
    expect(byKey.get("b0")!.start).toBeGreaterThanOrEqual(byKey.get("a1")!.start);
    expect(byKey.get("b0")!.end).toBeLessThanOrEqual(byKey.get("a1")!.end);
    expect(byKey.get("a1")!.end).toBe(SERVE);
    expect(byKey.get("b1")!.end).toBe(SERVE);
    expect(overlaps(byKey.get("a0")!.start, byKey.get("a0")!.end, byKey.get("b0")!.start, byKey.get("b0")!.end)).toBe(false);
  });

  it("keeps a dragged order and still has the critical dish ready on time", () => {
    const ordered = [salad, season, roast, chop, vegRoast, rest];
    const timed = timeInOrder(ordered);
    expect(timed.map((step) => step.key)).toEqual(ordered.map((step) => step.key));
    for (let index = 1; index < timed.length; index += 1) {
      expect(timed[index].start).toBeGreaterThanOrEqual(timed[index - 1].start);
    }
    const chickenEnd = Math.max(...timed.filter((step) => step.recipeId === "chicken").map((step) => step.end));
    expect(chickenEnd).toBe(SERVE);
    expect(timed[0].key).toBe("s0");
    expect(timed[0].start).toBeLessThan(timed.find((step) => step.key === "c1")!.start);
  });
});

describe("saved order", () => {
  it("inserts a new step after the one that already precedes it", () => {
    const automatic = ["c0", "c1", "v0", "v1", "c2", "s0"];
    expect(mergePrepOrder(["s0", "c0", "c1"], automatic)).toEqual(["s0", "c0", "c1", "v0", "v1", "c2"]);
  });

  it("drops steps that are no longer cooking and keeps a manual order", () => {
    expect(mergePrepOrder(["s0", "gone", "c0"], ["c0", "c1", "s0"])).toEqual(["s0", "c0", "c1"]);
    expect(movePrepItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("round-trips ticks and order", () => {
    const parsed = parsePrep(
      JSON.stringify({
        schema: 1,
        updatedAt: "2026-12-16T12:00:00.000Z",
        days: { "2026-12-16": { serveTime: "19:30", order: ["roast:step-1"], done: ["roast:step-1"] } },
      }),
    );
    expect(parsed.days["2026-12-16"]).toEqual({
      serveTime: "19:30",
      order: ["roast:step-1"],
      done: ["roast:step-1"],
    });
  });
});

describe("jobs on the day they were scheduled", () => {
  const goose = recipe("roast-goose", "Roast goose");
  goose.steps = [
    { id: "salt", text: "Salt the goose." },
    { id: "brine", text: "Brine the goose overnight." },
    { id: "roast", text: "Roast for 90 minutes." },
  ];
  const soup = recipe("pea-soup", "Pea soup");
  soup.steps = [{ id: "simmer", text: "Simmer for 20 minutes." }];
  const party = dinnerParty("2026-12-25", "13:00", ["roast-goose"]);
  party.name = "Christmas dinner";
  party.tasks = [
    { id: "salt", dayOffset: -2, time: "", text: "Roast goose: Salt the goose.", recipeId: "roast-goose", done: false },
    { id: "brine", dayOffset: -2, time: "", text: "Roast goose: Brine the goose overnight.", label: "Brine", recipeId: "roast-goose", done: false },
    { id: "roast", dayOffset: 0, time: "11:30", text: "Roast goose: Roast for 90 minutes.", recipeId: "roast-goose", done: false },
  ];
  const plan: MealPlan = {
    schema: 1,
    weekOf: "2026-12-21",
    days: { "2026-12-23": { lunch: "pea-soup" } },
  };

  it("lists advance jobs on their own day, and the roast on Christmas", () => {
    const eve = itemsForDay("2026-12-23", plan, [party], [goose, soup], "13:00");
    const day = itemsForDay("2026-12-25", plan, [party], [goose, soup], "13:00");
    const christmasEve = eve.filter((job) => job.occasion === "Christmas dinner");
    expect(christmasEve.map((job) => job.label)).toEqual(["Salt the goose", "Brine"]);
    expect(christmasEve.map((job) => job.text)).toEqual([
      "Roast goose: Salt the goose.",
      "Roast goose: Brine the goose overnight.",
    ]);
    expect(christmasEve.every((job) => job.anchor === "ahead")).toBe(true);
    expect(eve.some((job) => job.occasion === "Lunch")).toBe(true);
    expect(eve.find((job) => job.text.includes("Salt"))?.stepId).toBe("salt");
    expect(day.map((job) => job.label)).toEqual(["Roast"]);
    expect(day.map((job) => job.text)).toEqual(["Roast goose: Roast for 90 minutes."]);
    expect(day[0]?.anchor).toBe("serve");
    expect(day[0]?.occasion).toBe("Christmas dinner");
    expect(itemsForDay("2026-12-24", emptyPlan("2026-12-21"), [party], [goose], "13:00")).toEqual([]);
  });

  it("keeps arrival jobs on the arrival clock when serving moves", () => {
    const pastryRecipe = recipe("pastry-bites", "Pastry bites");
    pastryRecipe.steps = [{ id: "bake", text: "Bake the pastry." }];
    const lunch = dinnerParty("2026-12-25", "13:30", ["pastry-bites", "roast-goose"]);
    lunch.arrivalTime = "12:00";
    lunch.tasks = [
      { id: "gougeres", dayOffset: 0, time: "11:40", text: "Pastry bites: Bake the pastry.", recipeId: "pastry-bites", done: false, anchor: "arrival" },
      { id: "roast", dayOffset: 0, time: "11:30", text: "Roast goose: Roast for 90 minutes.", recipeId: "roast-goose", done: false },
    ];
    const atLunch = itemsForDay("2026-12-25", emptyPlan("2026-12-21"), [lunch], [goose, pastryRecipe], "13:30");
    const later = itemsForDay("2026-12-25", emptyPlan("2026-12-21"), [lunch], [goose, pastryRecipe], "15:00");
    expect(atLunch.find((job) => job.key.endsWith(":gougeres"))).toMatchObject({ arrival: true, readyAt: 12 * 60 });
    expect(atLunch.find((job) => job.key.endsWith(":roast"))).toMatchObject({ readyAt: 13 * 60 + 30 });
    expect(later.find((job) => job.key.endsWith(":gougeres"))?.readyAt).toBe(12 * 60);
    expect(later.find((job) => job.key.endsWith(":roast"))?.readyAt).toBe(15 * 60);
    const timed = scheduleDay(later);
    const pastry = timed.find((job) => job.key.endsWith(":gougeres"))!;
    const roastJob = timed.find((job) => job.key.endsWith(":roast"))!;
    expect(pastry.end).toBe(12 * 60);
    expect(roastJob.end).toBe(15 * 60);
  });

  it("does not chain two loose steps that have no recipe", () => {
    const lunch = dinnerParty("2026-12-25", "15:00", []);
    lunch.arrivalTime = "12:15";
    lunch.tasks = [
      { id: "pastry", dayOffset: 0, time: "12:15", text: "Pastry bites", recipeId: "", done: false, anchor: "arrival" },
      { id: "roast", dayOffset: 0, time: "13:30", text: "Roast bird", recipeId: "", done: false },
    ];
    const timed = scheduleDay(itemsForDay("2026-12-25", emptyPlan("2026-12-21"), [lunch], [], "15:00"));
    const pastry = timed.find((job) => job.key.endsWith(":pastry"))!;
    const roast = timed.find((job) => job.key.endsWith(":roast"))!;
    expect(pastry.readyAt).toBe(12 * 60 + 15);
    expect(pastry.end).toBe(12 * 60 + 15);
    expect(roast.end).toBe(15 * 60);
  });

  it("runs the day before from the morning and the meal day back from serving", () => {
    const eve = scheduleDay(itemsForDay("2026-12-23", plan, [party], [goose, soup], "13:00"));
    const christmas = scheduleDay(itemsForDay("2026-12-25", emptyPlan("2026-12-21"), [party], [goose], "13:00"));
    const salt = eve.find((job) => job.text.includes("Salt"))!;
    const brine = eve.find((job) => job.text.includes("Brine"))!;
    const lunch = eve.find((job) => job.occasion === "Lunch")!;
    expect(salt.start).toBe(AHEAD_START);
    expect(brine.start).toBe(salt.end);
    expect(brine.kind).toBe("hands-off");
    expect(salt.end).toBeLessThanOrEqual(brine.end);
    expect(lunch.occasion).toBe("Lunch");
    expect(lunch.end).toBe(13 * 60);
    expect(christmas[0]?.end).toBe(13 * 60);
    expect(christmas[0]?.start).toBe(13 * 60 - christmas[0].minutes);
    expect(eve.some((job) => job.text.includes("Roast for 90"))).toBe(false);
  });
});

describe("what is scheduled", () => {
  const chicken = recipe("roast-chicken", "Roast chicken");
  const salad = recipe("green-salad", "Green salad");
  const soup = recipe("pea-soup", "Pea soup");

  it("reads the meal plan and a party on that day, once each", () => {
    const plan: MealPlan = {
      schema: 1,
      weekOf: "2026-12-14",
      days: { "2026-12-16": { lunch: "pea-soup", dinner: "roast-chicken" } },
    };
    const party = dinnerParty("2026-12-16", "19:00", ["roast-chicken", "green-salad"]);
    expect(recipesForDay("2026-12-16", plan, [party], [chicken, salad, soup]).map((item) => item.id)).toEqual([
      "pea-soup",
      "roast-chicken",
      "green-salad",
    ]);
    expect(recipesForDay("2026-12-17", plan, [party], [chicken, salad, soup])).toEqual([]);
  });

  it("uses the party serve time, and keeps breakfast at breakfast", () => {
    const plan: MealPlan = {
      schema: 1,
      weekOf: "2026-12-14",
      days: { "2026-12-16": { breakfast: "pea-soup", dinner: "roast-chicken" } },
    };
    const party = dinnerParty("2026-12-16", "20:00", ["green-salad"]);
    expect(defaultServeTime("2026-12-16", plan, [party])).toBe("20:00");
    expect(readyMinute("pea-soup", "2026-12-16", plan, [party], "20:00")).toBe(8 * 60 + 30);
    expect(readyMinute("roast-chicken", "2026-12-16", plan, [party], "20:00")).toBe(20 * 60);
    expect(readyMinute("green-salad", "2026-12-16", plan, [party], "20:00")).toBe(20 * 60);
    expect(defaultServeTime("2026-12-16", emptyPlan("2026-12-14"), [])).toBe("19:30");
  });
});

function recipe(id: string, name: string): Recipe {
  const base = blankRecipe(name);
  base.id = id;
  return base;
}

function dinnerParty(date: string, serveTime: string, menu: string[]): Party {
  return {
    schema: 1,
    id: "supper",
    name: "Supper",
    date,
    serveTime,
    guests: [],
    menu: menu.map((recipeId) => ({ recipeId, servings: 4 })),
    notes: "",
    tasks: [],
    shopping: [],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}
