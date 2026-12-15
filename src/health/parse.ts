import type { Profile } from "../life/types";
import { defaultPatterns } from "./slots";
import { SLOTS, type Activity, type DayOverride, type DayPattern, type FavouriteTreat, type FoodEntry, type FoodSource, type HealthProfile, type NutritionFile, type RecipeNutrition, type Slot, type WeekFile, type WeightEntry, type WeightsFile } from "./types";

const ACTIVITIES = new Set<Activity>(["sedentary", "light", "moderate", "active", "very"]);
const SOURCES = new Set<FoodSource>(["chat", "photo", "app"]);

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function slotsOf(value: unknown, fallback: Slot[]): Slot[] {
  if (!Array.isArray(value)) return [...fallback];
  const slots = SLOTS.filter((slot) => value.includes(slot));
  return slots.length ? slots : [...fallback];
}

function patternOf(value: unknown, fallback: DayPattern): DayPattern {
  const item = record(value);
  if (!item) return { slots: [...fallback.slots], lightLunch: fallback.lightLunch };
  return {
    slots: slotsOf(item.slots, fallback.slots),
    lightLunch: typeof item.lightLunch === "boolean" ? item.lightLunch : fallback.lightLunch,
  };
}

function treatOf(value: unknown): FavouriteTreat | null {
  const item = record(value);
  if (!item) return null;
  const name = text(item.name);
  const kcal = num(item.kcal);
  const id = text(item.id);
  if (!name || kcal === null || kcal < 0 || !id) return null;
  return { id, name, kcal: Math.round(kcal) };
}

export function emptyProfile(person: Profile, now = ""): HealthProfile {
  const patterns = defaultPatterns(person);
  return {
    schema: 1,
    updatedAt: now,
    sex: person === "grace" ? "female" : "male",
    age: 0,
    heightCm: 0,
    weightKg: 0,
    activity: "moderate",
    targetWeightKg: 0,
    lossKgPerWeek: 0.5,
    work: patterns.work,
    rest: patterns.rest,
    treats: [],
  };
}

export function parseProfile(value: unknown, person: Profile): HealthProfile | null {
  const item = record(value);
  if (!item) return null;
  const sex = item.sex === "female" || item.sex === "male" ? item.sex : null;
  const activity = ACTIVITIES.has(item.activity as Activity) ? (item.activity as Activity) : null;
  const age = num(item.age);
  const heightCm = num(item.heightCm);
  const weightKg = num(item.weightKg);
  const targetWeightKg = num(item.targetWeightKg);
  const loss = num(item.lossKgPerWeek);
  if (!sex || !activity || age === null || heightCm === null || weightKg === null || targetWeightKg === null) return null;
  const patterns = defaultPatterns(person === "grace" ? "grace" : "ben");
  const treats = Array.isArray(item.treats) ? item.treats.map(treatOf).filter((treat): treat is FavouriteTreat => !!treat) : [];
  return {
    schema: 1,
    updatedAt: text(item.updatedAt),
    sex,
    age: Math.round(clamp(age, 13, 100)),
    heightCm: Math.round(clamp(heightCm, 120, 230)),
    weightKg: Math.round(clamp(weightKg, 35, 250) * 10) / 10,
    activity,
    targetWeightKg: Math.round(clamp(targetWeightKg, 35, 250) * 10) / 10,
    lossKgPerWeek: Math.round(clamp(loss ?? 0.5, 0, 1.5) * 100) / 100,
    work: patternOf(item.work, patterns.work),
    rest: patternOf(item.rest, patterns.rest),
    treats,
  };
}

export function parseProfileText(textValue: string, person: Profile): HealthProfile | null {
  try {
    return parseProfile(JSON.parse(textValue), person);
  } catch {
    return null;
  }
}

function optional(value: unknown): number | undefined {
  const parsed = num(value);
  if (parsed === null || parsed < 0) return undefined;
  return Math.round(parsed * 10) / 10;
}

function entryOf(value: unknown): FoodEntry | null {
  const item = record(value);
  if (!item) return null;
  const id = text(item.id);
  const date = text(item.date);
  const name = text(item.name);
  const kcal = num(item.kcal);
  const slot = SLOTS.find((candidate) => candidate === item.slot);
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !name || kcal === null || kcal < 0 || !slot) return null;
  const source = SOURCES.has(item.source as FoodSource) ? (item.source as FoodSource) : "app";
  const timeMatch = text(item.time).match(/^(\d{2}):(\d{2})/);
  const entry: FoodEntry = {
    id,
    date,
    time: timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : "12:00",
    slot,
    name,
    kcal: Math.round(kcal),
    source,
  };
  const quantity = text(item.quantity);
  if (quantity) entry.quantity = quantity;
  const grams = optional(item.grams);
  if (grams !== undefined) entry.grams = grams;
  const protein = optional(item.protein);
  if (protein !== undefined) entry.protein = protein;
  const carbs = optional(item.carbs);
  if (carbs !== undefined) entry.carbs = carbs;
  const fat = optional(item.fat);
  if (fat !== undefined) entry.fat = fat;
  const recipeId = text(item.recipeId);
  if (recipeId) entry.recipeId = recipeId;
  const servings = optional(item.servings);
  if (servings !== undefined) entry.servings = servings;
  const wineId = text(item.wineId);
  if (wineId) entry.wineId = wineId;
  const ml = optional(item.ml);
  if (ml !== undefined) entry.ml = ml;
  const abv = optional(item.abv);
  if (abv !== undefined) entry.abv = abv;
  const treatId = text(item.treatId);
  if (treatId) entry.treatId = treatId;
  return entry;
}

function slotList(value: unknown): Slot[] {
  if (!Array.isArray(value)) return [];
  return SLOTS.filter((slot) => value.includes(slot));
}

function overrideOf(value: unknown): DayOverride {
  const item = record(value);
  const skip = slotList(item?.skip);
  const unskip = slotList(item?.unskip);
  const override: DayOverride = { skip, unskip };
  if (typeof item?.lightLunch === "boolean") override.lightLunch = item.lightLunch;
  return override;
}

export function emptyWeek(weekOf: string): WeekFile {
  return { schema: 1, weekOf, updatedAt: "", higherDays: [], days: {}, entries: [] };
}

export function parseWeek(value: unknown, weekOf: string): WeekFile {
  const item = record(value);
  const entries = Array.isArray(item?.entries) ? item.entries.map(entryOf).filter((entry): entry is FoodEntry => !!entry) : [];
  const higherDays = Array.isArray(item?.higherDays) ? item.higherDays.filter((day): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) : [];
  const days: Record<string, DayOverride> = {};
  const rawDays = record(item?.days);
  if (rawDays) {
    for (const [date, override] of Object.entries(rawDays)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) days[date] = overrideOf(override);
    }
  }
  return {
    schema: 1,
    weekOf: /^\d{4}-\d{2}-\d{2}$/.test(text(item?.weekOf)) ? text(item?.weekOf) : weekOf,
    updatedAt: text(item?.updatedAt),
    higherDays,
    days,
    entries,
  };
}

export function parseWeekText(textValue: string, weekOf: string): WeekFile {
  try {
    return parseWeek(JSON.parse(textValue), weekOf);
  } catch {
    return emptyWeek(weekOf);
  }
}

export function serializeEntry(entry: FoodEntry): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: entry.id,
    date: entry.date,
    time: entry.time,
    slot: entry.slot,
    name: entry.name,
    kcal: entry.kcal,
    source: entry.source,
  };
  if (entry.quantity) out.quantity = entry.quantity;
  if (entry.grams !== undefined) out.grams = entry.grams;
  if (entry.protein !== undefined) out.protein = entry.protein;
  if (entry.carbs !== undefined) out.carbs = entry.carbs;
  if (entry.fat !== undefined) out.fat = entry.fat;
  if (entry.recipeId) out.recipeId = entry.recipeId;
  if (entry.servings !== undefined) out.servings = entry.servings;
  if (entry.wineId) out.wineId = entry.wineId;
  if (entry.ml !== undefined) out.ml = entry.ml;
  if (entry.abv !== undefined) out.abv = entry.abv;
  if (entry.treatId) out.treatId = entry.treatId;
  return out;
}

export function serializeWeek(week: WeekFile): WeekFile {
  return {
    schema: 1,
    weekOf: week.weekOf,
    updatedAt: week.updatedAt,
    higherDays: [...week.higherDays].sort(),
    days: week.days,
    entries: week.entries.map((entry) => serializeEntry(entry) as FoodEntry),
  };
}

export function emptyWeights(): WeightsFile {
  return { schema: 1, updatedAt: "", entries: [] };
}

export function parseWeights(value: unknown): WeightsFile {
  const item = record(value);
  const entries = Array.isArray(item?.entries)
    ? item.entries
        .map((entry) => {
          const row = record(entry);
          if (!row) return null;
          const id = text(row.id);
          const date = text(row.date);
          const kg = num(row.kg);
          if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || kg === null || kg <= 0) return null;
          return { id, date, kg: Math.round(kg * 10) / 10 };
        })
        .filter((entry): entry is WeightEntry => !!entry)
    : [];
  return { schema: 1, updatedAt: text(item?.updatedAt), entries };
}

export function parseWeightsText(textValue: string): WeightsFile {
  try {
    return parseWeights(JSON.parse(textValue));
  } catch {
    return emptyWeights();
  }
}

export function emptyNutrition(): NutritionFile {
  return { schema: 1, updatedAt: "", recipes: {} };
}

function nutritionOf(value: unknown, recipeId: string): RecipeNutrition | null {
  const item = record(value);
  if (!item) return null;
  const kcal = num(item.kcalPerServing);
  const source = item.source === "given" || item.source === "rough" || item.source === "estimate" ? item.source : null;
  if (kcal === null || kcal < 0 || !source) return null;
  const nutrition: RecipeNutrition = {
    recipeId: text(item.recipeId) || recipeId,
    kcalPerServing: Math.round(kcal),
    source,
    fingerprint: text(item.fingerprint),
    updatedAt: text(item.updatedAt),
  };
  const protein = optional(item.proteinPerServing);
  if (protein !== undefined) nutrition.proteinPerServing = protein;
  const carbs = optional(item.carbsPerServing);
  if (carbs !== undefined) nutrition.carbsPerServing = carbs;
  const fat = optional(item.fatPerServing);
  if (fat !== undefined) nutrition.fatPerServing = fat;
  const grams = optional(item.gramsPerServing);
  if (grams !== undefined) nutrition.gramsPerServing = grams;
  return nutrition;
}

export function parseNutrition(value: unknown): NutritionFile {
  const item = record(value);
  const recipes: Record<string, RecipeNutrition> = {};
  const raw = record(item?.recipes);
  if (raw) {
    for (const [id, nutrition] of Object.entries(raw)) {
      const parsed = nutritionOf(nutrition, id);
      if (parsed) recipes[parsed.recipeId] = parsed;
    }
  }
  return { schema: 1, updatedAt: text(item?.updatedAt), recipes };
}

export function parseNutritionText(textValue: string): NutritionFile {
  try {
    return parseNutrition(JSON.parse(textValue));
  } catch {
    return emptyNutrition();
  }
}

export function jsonText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
