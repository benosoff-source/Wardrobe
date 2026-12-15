import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { useLife } from "../life/Life";
import { newId, type Profile, type Recipe } from "../life/types";
import { changeStock } from "../wine/cellar";
import { londonNow } from "./dates";
import { mealIdeas, type MealIdea } from "./ideas";
import { nutritionFor } from "./nutrition";
import { healthPaths } from "./paths";
import {
  emptyNutrition,
  emptyWeights,
  jsonText,
  parseNutritionText,
  parseProfileText,
  parseWeekText,
  parseWeightsText,
  serializeWeek,
} from "./parse";
import {
  choosePerson,
  HEALTH_PEOPLE,
  personBundle,
  subscribeView,
  viewedPerson,
  weekFileFor,
  type DayView,
  type Glance,
  type PersonBundle,
  type SlotView,
  type WeekRow,
} from "./people";
import { resolveDay, toggleOverride } from "./slots";
import { latestWeight } from "./trend";
import type { FoodEntry, HealthProfile, Slot, WeekFile } from "./types";
import { wineEntry } from "./wineKcal";

export type { DayView, Glance, SlotView, WeekRow };

export function useHealth() {
  const life = useLife();
  const owner = life.profile;
  const viewing = useSyncExternalStore(subscribeView, () => viewedPerson(owner), () => owner);
  const today = londonNow().date;
  const documents = life.documents;

  const bundles = useMemo(() => {
    const out = {} as Record<Profile, PersonBundle>;
    for (const person of HEALTH_PEOPLE) {
      const root = healthPaths(person);
      const profileFile = documents.find((doc) => doc.path === root.profile);
      const weightFile = documents.find((doc) => doc.path === root.weights);
      const weeks = documents
        .filter((doc) => doc.path.startsWith(`${root.weeksDir}/`) && doc.path.endsWith(".json"))
        .map((doc) => parseWeekText(doc.text, doc.path.slice(root.weeksDir.length + 1, -".json".length)));
      out[person] = personBundle({
        person,
        profile: profileFile ? parseProfileText(profileFile.text, person) : null,
        weights: weightFile ? parseWeightsText(weightFile.text).entries : emptyWeights().entries,
        weeks,
        diary: life.diary,
        today,
      });
    }
    return out;
  }, [documents, life.diary, today]);

  const current = bundles[viewing];
  const nutrition = useMemo(() => {
    const file = documents.find((doc) => doc.path === healthPaths(owner).nutrition);
    return file ? parseNutritionText(file.text) : emptyNutrition();
  }, [documents, owner]);

  const bundlesRef = useRef(bundles);
  bundlesRef.current = bundles;
  const diaryRef = useRef(life.diary);
  diaryRef.current = life.diary;

  const writeWeek = useCallback(
    async (person: Profile, week: WeekFile) => {
      const next = { ...serializeWeek(week), updatedAt: new Date().toISOString() };
      await life.saveDocument(healthPaths(person).week(next.weekOf), jsonText(next), "Update the health log");
    },
    [life],
  );

  const saveEntryAs = useCallback(
    async (person: Profile, entry: FoodEntry) => {
      const bundle = bundlesRef.current[person];
      const week = weekFileFor(bundle.weeks, entry.date);
      const entries = week.entries.filter((item) => item.id !== entry.id);
      entries.push(entry);
      let days = week.days;
      if (bundle.profile) {
        const shape = resolveDay(entry.date, bundle.profile, diaryRef.current, days[entry.date]);
        if (!shape.active.includes(entry.slot)) days = { ...days, [entry.date]: toggleOverride(days[entry.date], entry.slot, false) };
      }
      await writeWeek(person, { ...week, entries, days });
    },
    [writeWeek],
  );

  const saveEntry = useCallback(
    async (entry: FoodEntry) => saveEntryAs(viewedPerson(owner), entry),
    [owner, saveEntryAs],
  );

  const logBoth = useCallback(
    async (build: (person: Profile) => FoodEntry) => {
      for (const person of HEALTH_PEOPLE) await saveEntryAs(person, build(person));
    },
    [saveEntryAs],
  );

  const deleteEntry = useCallback(
    async (entry: FoodEntry) => {
      const person = viewedPerson(owner);
      const week = weekFileFor(bundlesRef.current[person].weeks, entry.date);
      await writeWeek(person, { ...week, entries: week.entries.filter((item) => item.id !== entry.id) });
    },
    [owner, writeWeek],
  );

  const toggleSlot = useCallback(
    async (date: string, slot: Slot) => {
      const person = viewedPerson(owner);
      const bundle = bundlesRef.current[person];
      if (!bundle.profile) return;
      const week = weekFileFor(bundle.weeks, date);
      const shape = resolveDay(date, bundle.profile, diaryRef.current, week.days[date]);
      await writeWeek(person, { ...week, days: { ...week.days, [date]: toggleOverride(week.days[date], slot, shape.active.includes(slot)) } });
    },
    [owner, writeWeek],
  );

  const toggleHigher = useCallback(
    async (date: string) => {
      const person = viewedPerson(owner);
      const week = weekFileFor(bundlesRef.current[person].weeks, date);
      const higherDays = week.higherDays.includes(date) ? week.higherDays.filter((day) => day !== date) : [...week.higherDays, date];
      await writeWeek(person, { ...week, higherDays });
    },
    [owner, writeWeek],
  );

  const saveProfile = useCallback(
    async (next: HealthProfile) => {
      const person = viewedPerson(owner);
      await life.saveDocument(
        healthPaths(person).profile,
        jsonText({ ...next, schema: 1, updatedAt: new Date().toISOString() }),
        "Update the health profile",
      );
    },
    [life, owner],
  );

  const logWeight = useCallback(
    async (date: string, kg: number) => {
      const person = viewedPerson(owner);
      const rounded = Math.round(kg * 10) / 10;
      const existing = bundlesRef.current[person].weights.find((entry) => entry.date === date);
      const entries = bundlesRef.current[person].weights.filter((entry) => entry.date !== date);
      entries.push({ id: existing?.id ?? newId("wt"), date, kg: rounded });
      await life.saveDocument(
        healthPaths(person).weights,
        jsonText({ schema: 1, updatedAt: new Date().toISOString(), entries }),
        "Update the weight log",
      );
      const profile = bundlesRef.current[person].profile;
      const newest = latestWeight(entries);
      if (profile && newest && newest.date === date) await saveProfile({ ...profile, weightKg: rounded });
    },
    [life, owner, saveProfile],
  );

  const deleteWeight = useCallback(
    async (id: string) => {
      const person = viewedPerson(owner);
      const entries = bundlesRef.current[person].weights.filter((entry) => entry.id !== id);
      await life.saveDocument(
        healthPaths(person).weights,
        jsonText({ schema: 1, updatedAt: new Date().toISOString(), entries }),
        "Update the weight log",
      );
    },
    [life, owner],
  );

  const saveTreat = useCallback(
    async (name: string, kcal: number) => {
      const profile = bundlesRef.current[viewedPerson(owner)].profile;
      if (!profile || !name.trim() || kcal < 0) return;
      const treats = [
        ...profile.treats.filter((treat) => treat.name.toLowerCase() !== name.trim().toLowerCase()),
        { id: newId("treat"), name: name.trim(), kcal: Math.round(kcal) },
      ];
      await saveProfile({ ...profile, treats });
    },
    [owner, saveProfile],
  );

  const deleteTreat = useCallback(
    async (id: string) => {
      const profile = bundlesRef.current[viewedPerson(owner)].profile;
      if (!profile) return;
      await saveProfile({ ...profile, treats: profile.treats.filter((treat) => treat.id !== id) });
    },
    [owner, saveProfile],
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
      await life.saveDocument(healthPaths(owner).nutrition, jsonText({ ...next, schema: 1, updatedAt: now }), "Save recipe nutrition");
    },
    [life, nutrition, owner],
  );

  const figures = useCallback(
    (recipe: Recipe) => nutritionFor(recipe, nutrition.recipes[recipe.id], new Date().toISOString()),
    [nutrition.recipes],
  );

  const ideas: MealIdea[] = useMemo(() => {
    const kcal: Record<string, number> = {};
    const grams: Record<string, number> = {};
    for (const recipe of life.recipes) {
      const resolved = nutritionFor(recipe, nutrition.recipes[recipe.id], "");
      if (!resolved || resolved.kcalPerServing <= 0) continue;
      kcal[recipe.id] = resolved.kcalPerServing;
      if (resolved.gramsPerServing) grams[recipe.id] = resolved.gramsPerServing;
    }
    const remaining = current.energy ? Math.max(0, current.todayView.remaining) : 100_000;
    return mealIdeas({
      recipes: life.recipes,
      kcal,
      grams,
      entries: current.weeks.flatMap((week) => week.entries),
      today,
      remaining,
    });
  }, [current, life.recipes, nutrition.recipes, today]);

  return {
    owner,
    person: viewing,
    choose: choosePerson,
    glances: HEALTH_PEOPLE.map((person) => bundles[person].glance),
    profile: current.profile,
    energy: current.energy,
    trend: current.trend,
    weights: current.weights,
    treats: current.treats,
    today,
    todayView: current.todayView,
    weekRows: current.weekRows,
    streak: current.streak,
    ideas,
    wines: life.cellar.wines,
    recipes: life.recipes,
    saveProfile,
    logWeight,
    deleteWeight,
    saveEntry,
    logBoth,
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
