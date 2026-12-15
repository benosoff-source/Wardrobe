import { useCallback, useMemo, useRef } from "react";
import { useLife } from "../life/Life";
import { newId, type Recipe } from "../life/types";
import { changeStock } from "../wine/cellar";
import { addDays, londonNow, mondayOf, weekDates } from "./dates";
import { bodyFromProfile, bmr, dailyTarget, safeFloor, tdee } from "./energy";
import { mealIdeas, type MealIdea } from "./ideas";
import { nutritionFor } from "./nutrition";
import { healthPaths } from "./paths";
import {
  emptyNutrition,
  emptyWeek,
  emptyWeights,
  jsonText,
  parseNutritionText,
  parseProfileText,
  parseWeekText,
  parseWeightsText,
  serializeWeek,
} from "./parse";
import { resolveDay, slotAllowances, toggleOverride } from "./slots";
import { latestWeight, streaks, weightTrend, type WeightTrend } from "./trend";
import { SLOTS, SLOT_LABEL, type FoodEntry, type HealthProfile, type Slot, type WeekFile } from "./types";
import { eatenByDate, planWeek, type DayBudget } from "./week";
import { wineEntry } from "./wineKcal";

export type SlotView = {
  slot: Slot;
  label: string;
  skipped: boolean;
  allowance: number;
  eaten: number;
  remaining: number;
  items: FoodEntry[];
};

export type DayView = {
  date: string;
  higher: boolean;
  allowance: number;
  eaten: number;
  remaining: number;
  lightLunch: boolean;
  slots: SlotView[];
};

export type HealthEnergy = {
  bmr: number;
  tdee: number;
  daily: number;
  floor: number;
  weightKg: number;
};

export function useHealth() {
  const life = useLife();
  const person = life.profile;
  const paths = useMemo(() => healthPaths(person), [person]);
  const today = londonNow().date;
  const documents = life.documents;

  const profile = useMemo(() => {
    const file = documents.find((doc) => doc.path === paths.profile);
    return file ? parseProfileText(file.text, person) : null;
  }, [documents, paths.profile, person]);

  const weights = useMemo(() => {
    const file = documents.find((doc) => doc.path === paths.weights);
    return file ? parseWeightsText(file.text) : emptyWeights();
  }, [documents, paths.weights]);

  const weeks = useMemo(
    () =>
      documents
        .filter((doc) => doc.path.startsWith(`${paths.weeksDir}/`) && doc.path.endsWith(".json"))
        .map((doc) => {
          const monday = doc.path.slice(paths.weeksDir.length + 1, -".json".length);
          return parseWeekText(doc.text, monday);
        }),
    [documents, paths.weeksDir],
  );

  const nutrition = useMemo(() => {
    const file = documents.find((doc) => doc.path === paths.nutrition);
    return file ? parseNutritionText(file.text) : emptyNutrition();
  }, [documents, paths.nutrition]);

  const trend: WeightTrend | null = useMemo(() => weightTrend(weights.entries), [weights.entries]);
  const weightKg = trend?.latest.kg ?? profile?.weightKg ?? 0;

  const energy: HealthEnergy | null = useMemo(() => {
    if (!profile || weightKg <= 0) return null;
    const body = bodyFromProfile(profile, weightKg);
    return { bmr: bmr(body), tdee: tdee(body), daily: dailyTarget(body), floor: safeFloor(body.sex), weightKg };
  }, [profile, weightKg]);

  const profileRef = useRef(profile);
  const weeksRef = useRef(weeks);
  const diaryRef = useRef(life.diary);
  profileRef.current = profile;
  weeksRef.current = weeks;
  diaryRef.current = life.diary;

  const weekFor = useCallback((date: string): WeekFile => {
    const monday = mondayOf(date);
    return weeksRef.current.find((week) => week.weekOf === monday) ?? emptyWeek(monday);
  }, []);

  const planOf = useCallback(
    (week: WeekFile): DayBudget[] | null => {
      if (!energy) return null;
      return planWeek({
        dates: weekDates(week.weekOf),
        today,
        higher: week.higherDays,
        eaten: eatenByDate(week.entries),
        dailyTarget: energy.daily,
        tdee: Math.round(energy.tdee),
        floor: energy.floor,
      });
    },
    [energy, today],
  );

  const todayView = useMemo((): DayView | null => {
    if (!profile || !energy) return null;
    const week = weeks.find((item) => item.weekOf === mondayOf(today)) ?? emptyWeek(mondayOf(today));
    const budget = planOf(week)?.find((day) => day.date === today);
    const allowance = budget?.allowance ?? energy.daily;
    const shape = resolveDay(today, profile, life.diary, week.days[today]);
    const allowances = slotAllowances(allowance, shape.active, shape.lightLunch);
    const items = week.entries
      .filter((entry) => entry.date === today)
      .sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
    const slots: SlotView[] = SLOTS.map((slot) => {
      const slotItems = items.filter((entry) => entry.slot === slot);
      const eaten = slotItems.reduce((sum, entry) => sum + entry.kcal, 0);
      return {
        slot,
        label: SLOT_LABEL[slot],
        skipped: !shape.active.includes(slot),
        allowance: allowances[slot],
        eaten,
        remaining: allowances[slot] - eaten,
        items: slotItems,
      };
    });
    const eaten = items.reduce((sum, entry) => sum + entry.kcal, 0);
    return {
      date: today,
      higher: budget?.higher ?? false,
      allowance,
      eaten,
      remaining: allowance - eaten,
      lightLunch: shape.lightLunch,
      slots,
    };
  }, [energy, life.diary, planOf, profile, today, weeks]);
  const weekPlan = useMemo(() => planOf(weekFor(today)), [planOf, today, weekFor, weeks]);

  const streak = useMemo(() => {
    if (!energy) return { logged: 0, onTarget: 0 };
    const days = [];
    let date = today;
    const cache = new Map<string, DayBudget[]>();
    for (let guard = 0; guard < 56; guard += 1) {
      const monday = mondayOf(date);
      let planned = cache.get(monday);
      if (!planned) {
        const week = weeks.find((item) => item.weekOf === monday) ?? emptyWeek(monday);
        planned = planWeek({
          dates: weekDates(monday),
          today,
          higher: week.higherDays,
          eaten: eatenByDate(week.entries),
          dailyTarget: energy.daily,
          tdee: Math.round(energy.tdee),
          floor: energy.floor,
        });
        cache.set(monday, planned);
      }
      const day = planned.find((item) => item.date === date);
      if (day) days.push({ date, eaten: day.eaten, allowance: day.allowance });
      date = addDays(date, -1);
    }
    return streaks(days, today, addDays(today, -1));
  }, [energy, today, weeks]);

  const ideas: MealIdea[] = useMemo(() => {
    if (!todayView) return [];
    const kcal: Record<string, number> = {};
    const grams: Record<string, number> = {};
    for (const recipe of life.recipes) {
      const resolved = nutritionFor(recipe, nutrition.recipes[recipe.id], "");
      if (!resolved || resolved.kcalPerServing <= 0) continue;
      kcal[recipe.id] = resolved.kcalPerServing;
      if (resolved.gramsPerServing) grams[recipe.id] = resolved.gramsPerServing;
    }
    return mealIdeas({
      recipes: life.recipes,
      kcal,
      grams,
      entries: weeks.flatMap((week) => week.entries),
      today,
      remaining: Math.max(0, todayView.remaining),
    });
  }, [life.recipes, nutrition.recipes, today, todayView, weeks]);

  const writeWeek = useCallback(
    async (week: WeekFile) => {
      const next = { ...serializeWeek(week), updatedAt: new Date().toISOString() };
      await life.saveDocument(paths.week(next.weekOf), jsonText(next), "Update the health log");
    },
    [life, paths],
  );

  const saveProfile = useCallback(
    async (next: HealthProfile) => {
      await life.saveDocument(paths.profile, jsonText({ ...next, schema: 1, updatedAt: new Date().toISOString() }), "Update the health profile");
    },
    [life, paths.profile],
  );

  const logWeight = useCallback(
    async (date: string, kg: number) => {
      const rounded = Math.round(kg * 10) / 10;
      const existing = weights.entries.find((entry) => entry.date === date);
      const entries = weights.entries.filter((entry) => entry.date !== date);
      entries.push({ id: existing?.id ?? newId("wt"), date, kg: rounded });
      await life.saveDocument(
        paths.weights,
        jsonText({ schema: 1, updatedAt: new Date().toISOString(), entries }),
        "Update the weight log",
      );
      const current = profileRef.current;
      const newest = latestWeight(entries);
      if (current && newest && newest.date === date) await saveProfile({ ...current, weightKg: rounded });
    },
    [life, paths.weights, saveProfile, weights.entries],
  );

  const deleteWeight = useCallback(
    async (id: string) => {
      const entries = weights.entries.filter((entry) => entry.id !== id);
      await life.saveDocument(
        paths.weights,
        jsonText({ schema: 1, updatedAt: new Date().toISOString(), entries }),
        "Update the weight log",
      );
    },
    [life, paths.weights, weights.entries],
  );

  const saveEntry = useCallback(
    async (entry: FoodEntry) => {
      const week = weekFor(entry.date);
      const entries = week.entries.filter((item) => item.id !== entry.id);
      entries.push(entry);
      let days = week.days;
      const current = profileRef.current;
      if (current) {
        const shape = resolveDay(entry.date, current, diaryRef.current, days[entry.date]);
        if (!shape.active.includes(entry.slot)) days = { ...days, [entry.date]: toggleOverride(days[entry.date], entry.slot, false) };
      }
      await writeWeek({ ...week, entries, days });
    },
    [weekFor, writeWeek],
  );

  const deleteEntry = useCallback(
    async (entry: FoodEntry) => {
      const week = weekFor(entry.date);
      await writeWeek({ ...week, entries: week.entries.filter((item) => item.id !== entry.id) });
    },
    [weekFor, writeWeek],
  );

  const toggleSlot = useCallback(
    async (date: string, slot: Slot) => {
      const current = profileRef.current;
      if (!current) return;
      const week = weekFor(date);
      const shape = resolveDay(date, current, diaryRef.current, week.days[date]);
      await writeWeek({ ...week, days: { ...week.days, [date]: toggleOverride(week.days[date], slot, shape.active.includes(slot)) } });
    },
    [weekFor, writeWeek],
  );

  const toggleHigher = useCallback(
    async (date: string) => {
      const week = weekFor(date);
      const higherDays = week.higherDays.includes(date)
        ? week.higherDays.filter((day) => day !== date)
        : [...week.higherDays, date];
      await writeWeek({ ...week, higherDays });
    },
    [weekFor, writeWeek],
  );

  const saveTreat = useCallback(
    async (name: string, kcal: number) => {
      const current = profileRef.current;
      if (!current || !name.trim() || kcal < 0) return;
      const treats = [
        ...current.treats.filter((treat) => treat.name.toLowerCase() !== name.trim().toLowerCase()),
        { id: newId("treat"), name: name.trim(), kcal: Math.round(kcal) },
      ];
      await saveProfile({ ...current, treats });
    },
    [saveProfile],
  );

  const deleteTreat = useCallback(
    async (id: string) => {
      const current = profileRef.current;
      if (!current) return;
      await saveProfile({ ...current, treats: current.treats.filter((treat) => treat.id !== id) });
    },
    [saveProfile],
  );

  const logWine = useCallback(
    async (input: { wineId: string; wineName: string; ml: number; abv: number; pour: string; slot: Slot; date?: string }) => {
      const when = londonNow();
      await saveEntry(
        wineEntry({
          id: newId("log"),
          date: input.date ?? when.date,
          time: when.time,
          slot: input.slot,
          wineId: input.wineId,
          wineName: input.wineName,
          ml: input.ml,
          abv: input.abv,
          pour: input.pour,
        }),
      );
    },
    [saveEntry],
  );

  const finishBottle = useCallback(
    async (wineId: string) => {
      const wine = life.cellar.wines.find((item) => item.id === wineId);
      if (!wine || wine.bottles <= 0) return;
      const wines = life.cellar.wines.map((item) => (item.id === wineId ? changeStock(item, -1) : item));
      await life.saveCellar({ ...life.cellar, wines });
    },
    [life],
  );

  const ensureNutrition = useCallback(
    async (recipes: Recipe[]) => {
      let next = nutrition;
      let changed = false;
      const now = new Date().toISOString();
      for (const recipe of recipes) {
        const stored = next.recipes[recipe.id];
        const resolved = nutritionFor(recipe, stored, now);
        if (!resolved) continue;
        if (
          stored &&
          stored.kcalPerServing === resolved.kcalPerServing &&
          stored.fingerprint === resolved.fingerprint &&
          stored.source === resolved.source
        ) {
          continue;
        }
        next = { ...next, recipes: { ...next.recipes, [recipe.id]: resolved } };
        changed = true;
      }
      if (!changed) return;
      await life.saveDocument(paths.nutrition, jsonText({ ...next, schema: 1, updatedAt: now }), "Save recipe nutrition");
    },
    [life, nutrition, paths.nutrition],
  );

  const figures = useCallback(
    (recipe: Recipe) => nutritionFor(recipe, nutrition.recipes[recipe.id], new Date().toISOString()),
    [nutrition.recipes],
  );

  return {
    person,
    profile,
    energy,
    trend,
    weights: weights.entries,
    treats: profile?.treats ?? [],
    today,
    todayView,
    weekPlan,
    streak,
    ideas,
    wines: life.cellar.wines,
    recipes: life.recipes,
    saveProfile,
    logWeight,
    deleteWeight,
    saveEntry,
    deleteEntry,
    toggleSlot,
    toggleHigher,
    saveTreat,
    deleteTreat,
    logWine,
    finishBottle,
    ensureNutrition,
    figures,
    reportError: life.reportError,
  };
}
