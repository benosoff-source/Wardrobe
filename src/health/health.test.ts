import { describe, expect, it } from "vitest";
import { mondayOf, weekday } from "./dates";
import { bmr, dailyTarget, safeFloor, tdee } from "./energy";
import { daysAgo, mealIdeas } from "./ideas";
import { estimateRecipe, nutritionFor, recipeFingerprint } from "./nutrition";
import { parseProfile, parseWeek, serializeEntry } from "./parse";
import { ownPortion, personBundle } from "./people";
import { previewDocuments } from "./preview";
import { defaultPatterns, isWorkDay, resolveDay, slotAllowances } from "./slots";
import { streaks, weightTrend } from "./trend";
import type { HealthProfile } from "./types";
import { planWeek } from "./week";
import { parseAbv, wineEntry, wineKcal } from "./wineKcal";
import { parseCellar } from "../wine/cellar";

const man = {
  sex: "male" as const,
  age: 40,
  heightCm: 180,
  weightKg: 90,
  activity: "moderate" as const,
  targetWeightKg: 82,
  lossKgPerWeek: 0.5,
};

describe("energy", () => {
  it("uses Mifflin–St Jeor, activity, and the safe floor", () => {
    expect(bmr(man)).toBe(1830);
    expect(tdee(man)).toBeCloseTo(2836.5);
    expect(dailyTarget(man)).toBe(2287);
    expect(safeFloor("male")).toBe(1500);
    expect(safeFloor("female")).toBe(1200);
    expect(dailyTarget({ ...man, targetWeightKg: 90 })).toBe(Math.round(tdee(man)));
    expect(dailyTarget({ ...man, lossKgPerWeek: 0 })).toBe(Math.round(tdee(man)));
    expect(
      dailyTarget({
        sex: "female",
        age: 30,
        heightCm: 165,
        weightKg: 70,
        activity: "sedentary",
        targetWeightKg: 60,
        lossKgPerWeek: 2,
      }),
    ).toBe(1200);
  });
});

describe("slots", () => {
  it("keeps dinner largest, treats at a tenth, and moves a skipped meal onto the others", () => {
    const full = slotAllowances(2000, ["breakfast", "lunch", "dinner", "treats"], false);
    expect(full).toEqual({ breakfast: 400, lunch: 600, dinner: 800, treats: 200 });
    const light = slotAllowances(2000, ["breakfast", "lunch", "dinner", "treats"], true);
    expect(light.treats).toBe(200);
    expect(light.dinner).toBeGreaterThan(light.lunch);
    expect(light.dinner).toBeGreaterThan(light.breakfast);
    expect(light.breakfast + light.lunch + light.dinner + light.treats).toBe(2000);
    const skipped = slotAllowances(2000, ["lunch", "dinner", "treats"], false);
    expect(skipped.breakfast).toBe(0);
    expect(skipped.treats).toBe(200);
    expect(skipped.lunch + skipped.dinner + skipped.treats).toBe(2000);
    expect(skipped.dinner).toBeGreaterThan(skipped.lunch);
  });

  it("gives Ben a light work day and Grace every meal", () => {
    expect(weekday("2026-12-15")).toBe(2);
    expect(defaultPatterns("ben").work).toEqual({ slots: ["lunch", "dinner", "treats"], lightLunch: true });
    expect(defaultPatterns("grace").work.slots).toEqual(["breakfast", "lunch", "dinner", "treats"]);
    expect(defaultPatterns("grace").rest.lightLunch).toBe(false);
    const ben = parseProfile(
      {
        sex: "male",
        age: 42,
        heightCm: 180,
        weightKg: 90,
        activity: "moderate",
        targetWeightKg: 82,
        lossKgPerWeek: 0.5,
      },
      "ben",
    ) as HealthProfile;
    const grace = parseProfile(
      {
        sex: "female",
        age: 42,
        heightCm: 165,
        weightKg: 65,
        activity: "moderate",
        targetWeightKg: 60,
        lossKgPerWeek: 0.5,
      },
      "grace",
    ) as HealthProfile;
    expect(resolveDay("2026-12-15", ben, [], undefined)).toEqual({
      active: ["lunch", "dinner", "treats"],
      lightLunch: true,
    });
    expect(resolveDay("2026-12-15", grace, [], undefined).active).toEqual(["breakfast", "lunch", "dinner", "treats"]);
    expect(resolveDay("2026-12-15", ben, [{ date: "2026-12-15", kind: "off" }], undefined).active).toContain("breakfast");
    expect(isWorkDay("2026-12-19", [])).toBe(false);
    expect(isWorkDay("2026-12-19", [{ date: "2026-12-19", kind: "work" }])).toBe(true);
  });
});

describe("week budget", () => {
  const dates = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];

  it("gives a higher day more and lowers the rest, then rebalances after an overeat", () => {
    const planned = planWeek({
      dates,
      today: "2026-12-16",
      higher: ["2026-12-19"],
      eaten: { "2026-12-14": 2400 },
      dailyTarget: 2000,
      tdee: 2500,
      floor: 1500,
    });
    const byDate = Object.fromEntries(planned.map((day) => [day.date, day]));
    expect(byDate["2026-12-14"]?.allowance).toBe(1917);
    expect(byDate["2026-12-16"]?.allowance).toBe(2275);
    expect(byDate["2026-12-19"]?.allowance).toBe(2500);
    expect(byDate["2026-12-19"]?.higher).toBe(true);
    const ahead = planned.filter((day) => day.date >= "2026-12-16");
    expect(ahead.reduce((sum, day) => sum + day.allowance, 0)).toBe(11600);
    expect(byDate["2026-12-16"]?.remaining).toBe(2275);
  });

  it("holds the floor when the week is already over", () => {
    const planned = planWeek({
      dates,
      today: "2026-12-16",
      higher: [],
      eaten: { "2026-12-14": 13000 },
      dailyTarget: 2000,
      tdee: 2500,
      floor: 1500,
    });
    for (const day of planned.filter((item) => item.date >= "2026-12-16")) expect(day.allowance).toBe(1500);
  });
});

describe("wine", () => {
  it("estimates a glass from ABV and volume and does not describe a stock change", () => {
    expect(parseAbv("13.5%")).toBe(13.5);
    expect(wineKcal(175, 13.5)).toBe(130);
    expect(wineKcal(125, 12)).toBe(83);
    const entry = wineEntry({
      id: "log-1",
      date: "2026-12-15",
      time: "19:40",
      slot: "dinner",
      wineId: "house-red",
      wineName: "House red",
      ml: 175,
      abv: 13.5,
      pour: "175 ml",
    });
    expect(entry.kcal).toBe(130);
    expect(entry.wineId).toBe("house-red");
    expect(entry).not.toHaveProperty("bottles");
    expect(serializeEntry(entry).ml).toBe(175);
  });
});

describe("nutrition and ideas", () => {
  const chicken = {
    id: "preview-lemon-chicken",
    servings: 4,
    ingredients: [
      { quantity: 600, unit: "g", item: "chicken breast" },
      { quantity: 1, unit: "tbsp", item: "olive oil" },
      { quantity: 300, unit: "g", item: "rice" },
      { quantity: 200, unit: "g", item: "broccoli" },
    ],
  };

  it("estimates a recipe once and keeps a given figure", () => {
    const estimate = estimateRecipe(chicken);
    expect(estimate?.kcalPerServing).toBe(560);
    expect(estimate?.gramsPerServing).toBe(279);
    expect(estimate?.source).toBe("estimate");
    const fingerprint = recipeFingerprint(chicken);
    const given = nutritionFor(
      chicken,
      {
        recipeId: chicken.id,
        kcalPerServing: 480,
        source: "given",
        fingerprint: "old",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      "2026-02-01T00:00:00.000Z",
    );
    expect(given?.kcalPerServing).toBe(480);
    expect(given?.fingerprint).toBe("old");
    const fresh = nutritionFor(chicken, undefined, "2026-02-01T00:00:00.000Z");
    expect(fresh?.fingerprint).toBe(fingerprint);
    expect(estimateRecipe({ servings: 1, ingredients: [{ quantity: null, unit: "", item: "salt" }] })).toBeNull();
  });

  it("prefers a recipe that fits and was not eaten recently", () => {
    const today = "2026-12-15";
    const ideas = mealIdeas({
      today,
      remaining: 800,
      recipes: [
        { id: "soup", name: "Preview soup" },
        { id: "chicken", name: "Preview lemon chicken", favourite: true },
        { id: "feast", name: "Preview feast" },
      ],
      kcal: { soup: 400, chicken: 560, feast: 2000 },
      entries: [{ date: daysAgo(today, 1), recipeId: "soup", name: "Preview soup" }],
    });
    expect(ideas.map((idea) => idea.recipeId)).toEqual(["chicken"]);
    expect(ideas[0]?.servings).toBe(1);
  });
});

describe("trend", () => {
  it("counts a logged streak and whole kilograms lost", () => {
    const result = streaks(
      [
        { date: "2026-12-13", eaten: 1800, allowance: 2000 },
        { date: "2026-12-14", eaten: 2400, allowance: 2000 },
        { date: "2026-12-15", eaten: 1900, allowance: 2000 },
      ],
      "2026-12-15",
      "2026-12-14",
    );
    expect(result.logged).toBe(3);
    expect(result.onTarget).toBe(1);
    const trend = weightTrend([
      { id: "a", date: "2026-12-01", kg: 91.4 },
      { id: "b", date: "2026-12-15", kg: 90 },
    ]);
    expect(trend?.lostKg).toBe(1);
    expect(trend?.deltaKg).toBe(-1.4);
  });
});

describe("two people", () => {
  it("shows a log before body settings exist", () => {
    const bundle = personBundle({
      person: "grace",
      profile: null,
      weights: [],
      weeks: [
        {
          schema: 1,
          weekOf: "2026-12-14",
          updatedAt: "",
          higherDays: [],
          days: {},
          entries: [{ id: "a", date: "2026-12-15", time: "13:00", slot: "lunch", name: "Preview soup", kcal: 280, source: "app" }],
        },
      ],
      diary: [],
      today: "2026-12-15",
    });
    expect(bundle.energy).toBeNull();
    expect(bundle.glance.remaining).toBeNull();
    expect(bundle.glance.eaten).toBe(280);
    expect(bundle.todayView.slots.find((slot) => slot.slot === "lunch")?.items[0]?.name).toBe("Preview soup");
    expect(bundle.weekRows.find((day) => day.date === "2026-12-15")?.allowance).toBeNull();
  });

  it("sizes a shared dish to each person's remaining kcal", () => {
    expect(ownPortion(560, 279, 2000)).toEqual({ servings: 1, kcal: 560, grams: 279 });
    expect(ownPortion(560, 279, 400)).toMatchObject({ servings: 0.7, kcal: 392, grams: 195 });
    expect(ownPortion(560, undefined, null)).toEqual({ servings: 1, kcal: 560 });
  });
});

describe("preview fixtures", () => {
  it("parses as health files and a cellar, with a higher day and no real person", () => {
    expect(mondayOf("2026-12-15")).toBe("2026-12-14");
    const docs = Object.fromEntries(previewDocuments("2026-12-15").map((doc) => [doc.path, doc.text]));
    const profile = parseProfile(JSON.parse(docs["health/ben/profile.json"] ?? ""), "ben");
    expect(profile?.weightKg).toBe(90);
    expect(profile?.treats.map((treat) => treat.name)).toEqual(["Jaffa cake", "Chocolate pot"]);
    const week = parseWeek(JSON.parse(docs["health/ben/weeks/2026-12-14.json"] ?? ""), "2026-12-14");
    expect(week.higherDays).toEqual(["2026-12-19"]);
    expect(week.entries.every((entry) => entry.name.startsWith("Preview"))).toBe(true);
    const cellar = parseCellar(JSON.parse(docs["cellar.json"] ?? ""));
    expect(cellar.wines[0]?.name).toBe("House red");
    expect(cellar.wines[0]?.bottles).toBe(4);
    expect(cellar.wines[0]?.producer).toBe("Preview cellar");
    const grace = parseProfile(JSON.parse(docs["health/grace/profile.json"] ?? ""), "grace");
    expect(grace?.sex).toBe("female");
    const graceWeek = parseWeek(JSON.parse(docs["health/grace/weeks/2026-12-14.json"] ?? ""), "2026-12-14");
    expect(graceWeek.entries[0]?.name).toBe("Preview oats");
  });
});
