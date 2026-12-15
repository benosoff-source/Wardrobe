import { addDays, mondayOf } from "./dates";
import { healthPaths } from "./paths";
import { jsonText } from "./parse";
import type { Recipe } from "../life/types";

const RECIPE_SCHEMA = 1;

function recipe(partial: Pick<Recipe, "id" | "name" | "servings" | "ingredients"> & { steps?: Recipe["steps"] }): Recipe {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    schema: RECIPE_SCHEMA,
    id: partial.id,
    name: partial.name,
    servings: partial.servings,
    prepMinutes: 15,
    cookMinutes: 25,
    categories: ["Dinner"],
    tags: ["preview"],
    rating: 0,
    favourite: partial.id === "preview-lemon-chicken",
    notes: "",
    sourceUrl: "",
    ingredients: partial.ingredients,
    steps: partial.steps ?? [{ id: "step-1", text: "Cook it through and season." }],
    makeAhead: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Obviously fictional files for a local preview. Never written unless this device has no GitHub token. */
export function previewDocuments(today: string): { path: string; text: string }[] {
  const paths = healthPaths("ben");
  const gracePaths = healthPaths("grace");
  const monday = mondayOf(today);
  const saturday = addDays(monday, 5);
  const profile = {
    schema: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    sex: "male",
    age: 42,
    heightCm: 180,
    weightKg: 90,
    activity: "moderate",
    targetWeightKg: 82,
    lossKgPerWeek: 0.5,
    work: { slots: ["lunch", "dinner", "treats"], lightLunch: true },
    rest: { slots: ["breakfast", "lunch", "dinner", "treats"], lightLunch: false },
    treats: [
      { id: "preview-jaffa", name: "Jaffa cake", kcal: 46 },
      { id: "preview-pot", name: "Chocolate pot", kcal: 90 },
    ],
  };
  const weights = {
    schema: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    entries: [
      { id: "preview-w1", date: addDays(today, -14), kg: 91.2 },
      { id: "preview-w2", date: today, kg: 90 },
    ],
  };
  const week = {
    schema: 1,
    weekOf: monday,
    updatedAt: "2026-01-01T00:00:00.000Z",
    higherDays: [saturday],
    days: {},
    entries: [
      {
        id: "preview-monday",
        date: monday,
        time: "19:30",
        slot: "dinner",
        name: "Preview salad",
        quantity: "1 serving",
        kcal: 640,
        source: "app",
      },
      {
        id: "preview-lunch",
        date: today,
        time: "13:00",
        slot: "lunch",
        name: "Preview soup",
        quantity: "1 serving",
        kcal: 280,
        recipeId: "preview-tomato-soup",
        servings: 1,
        source: "app",
      },
    ],
  };
  const chicken = recipe({
    id: "preview-lemon-chicken",
    name: "Preview lemon chicken",
    servings: 4,
    ingredients: [
      { id: "ing-1", quantity: 600, unit: "g", item: "chicken breast", aisle: "Meat & fish" },
      { id: "ing-2", quantity: 1, unit: "tbsp", item: "olive oil", aisle: "Cupboard" },
      { id: "ing-3", quantity: 300, unit: "g", item: "rice", aisle: "Cupboard" },
      { id: "ing-4", quantity: 200, unit: "g", item: "broccoli", aisle: "Produce" },
    ],
  });
  const soup = recipe({
    id: "preview-tomato-soup",
    name: "Preview soup",
    servings: 2,
    ingredients: [
      { id: "ing-1", quantity: 400, unit: "g", item: "tomato", aisle: "Produce" },
      { id: "ing-2", quantity: 1, unit: "tbsp", item: "olive oil", aisle: "Cupboard" },
      { id: "ing-3", quantity: 1, unit: "", item: "onion", aisle: "Produce" },
    ],
  });
  const omelette = recipe({
    id: "preview-omelette",
    name: "Preview omelette",
    servings: 1,
    ingredients: [
      { id: "ing-1", quantity: 2, unit: "", item: "eggs", aisle: "Dairy" },
      { id: "ing-2", quantity: 10, unit: "g", item: "butter", aisle: "Dairy" },
    ],
  });
  const cellar = {
    schema: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    wines: [
      {
        id: "preview-house-red",
        name: "House red",
        notes: "",
        grape: "Tempranillo",
        grapeDetail: "",
        alcohol: "13.5%",
        producer: "Preview cellar",
        producerDetail: "",
        price: 8,
        bottles: 4,
        colour: "red",
        location: "Wine rack / fridge",
        label: "",
      },
    ],
  };
  return [
    { path: paths.profile, text: jsonText(profile) },
    { path: paths.weights, text: jsonText(weights) },
    { path: paths.week(monday), text: jsonText(week) },
    { path: "recipes/preview-lemon-chicken.json", text: jsonText(chicken) },
    { path: "recipes/preview-tomato-soup.json", text: jsonText(soup) },
    { path: "recipes/preview-omelette.json", text: jsonText(omelette) },
    { path: "cellar.json", text: jsonText(cellar) },
    {
      path: gracePaths.profile,
      text: jsonText({
        schema: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        sex: "female",
        age: 36,
        heightCm: 165,
        weightKg: 64,
        activity: "light",
        targetWeightKg: 60,
        lossKgPerWeek: 0.25,
        work: { slots: ["breakfast", "lunch", "dinner", "treats"], lightLunch: false },
        rest: { slots: ["breakfast", "lunch", "dinner", "treats"], lightLunch: false },
        treats: [{ id: "preview-grace-pot", name: "Preview pot", kcal: 80 }],
      }),
    },
    {
      path: gracePaths.weights,
      text: jsonText({
        schema: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        entries: [
          { id: "preview-g1", date: addDays(today, -14), kg: 65.4 },
          { id: "preview-g2", date: today, kg: 64 },
        ],
      }),
    },
    {
      path: gracePaths.week(monday),
      text: jsonText({
        schema: 1,
        weekOf: monday,
        updatedAt: "2026-01-01T00:00:00.000Z",
        higherDays: [],
        days: {},
        entries: [
          {
            id: "preview-grace-breakfast",
            date: today,
            time: "08:10",
            slot: "breakfast",
            name: "Preview oats",
            quantity: "1 serving",
            kcal: 320,
            source: "app",
          },
          {
            id: "preview-grace-lunch",
            date: today,
            time: "13:00",
            slot: "lunch",
            name: "Preview salad",
            quantity: "1 serving",
            kcal: 1100,
            source: "app",
          },
        ],
      }),
    },
  ];
}

export function previewRequested(): boolean {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("preview") === "health";
}
