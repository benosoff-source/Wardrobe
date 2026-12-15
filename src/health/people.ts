import type { Profile } from "../life/types";
import { addDays, mondayOf, weekDates } from "./dates";
import { bodyFromProfile, dailyTarget, safeFloor, tdee } from "./energy";
import { healthPaths } from "./paths";
import { resolveDay, slotAllowances } from "./slots";
import { streaks, weightTrend, type WeightTrend } from "./trend";
import { SLOTS, SLOT_LABEL, type FoodEntry, type HealthProfile, type Slot, type WeekFile, type WeightEntry } from "./types";
import { eatenByDate, planWeek, type DayBudget } from "./week";

export const HEALTH_PEOPLE: Profile[] = ["ben", "grace"];

export function personLabel(person: Profile): string {
  return person === "grace" ? "Grace" : "Ben";
}

export type Glance = {
  person: Profile;
  label: string;
  eaten: number;
  /** Null until that person has body settings. */
  remaining: number | null;
  weekUsed: number;
  weekBudget: number | null;
};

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

export type WeekRow = {
  date: string;
  higher: boolean;
  eaten: number;
  allowance: number | null;
};

export type HealthEnergy = {
  tdee: number;
  daily: number;
  floor: number;
  weightKg: number;
};

export type PersonBundle = {
  person: Profile;
  label: string;
  profile: HealthProfile | null;
  energy: HealthEnergy | null;
  trend: WeightTrend | null;
  weights: WeightEntry[];
  treats: HealthProfile["treats"];
  weeks: WeekFile[];
  todayView: DayView;
  weekRows: WeekRow[];
  streak: { logged: number; onTarget: number };
  glance: Glance;
};

export function personBundle(input: {
  person: Profile;
  profile: HealthProfile | null;
  weights: WeightEntry[];
  weeks: WeekFile[];
  diary: { date: string; kind: string }[];
  today: string;
}): PersonBundle {
  const trend = weightTrend(input.weights);
  const weightKg = trend?.latest.kg ?? input.profile?.weightKg ?? 0;
  const energy = energyOf(input.profile, weightKg);
  const week = weekFileFor(input.weeks, input.today);
  const todayView = dayView(input.today, week, input.profile, input.diary, energy);
  const weekRows = rowsFor(week, input.today, energy);
  const weekUsed = weekRows.reduce((sum, row) => sum + row.eaten, 0);
  return {
    person: input.person,
    label: personLabel(input.person),
    profile: input.profile,
    energy,
    trend,
    weights: input.weights,
    treats: input.profile?.treats ?? [],
    weeks: input.weeks,
    todayView,
    weekRows,
    streak: streakFor(input.weeks, input.today, energy),
    glance: {
      person: input.person,
      label: personLabel(input.person),
      eaten: todayView.eaten,
      remaining: energy ? todayView.remaining : null,
      weekUsed,
      weekBudget: energy ? energy.daily * 7 : null,
    },
  };
}

function energyOf(profile: HealthProfile | null, weightKg: number): HealthEnergy | null {
  if (!profile || weightKg <= 0) return null;
  const body = bodyFromProfile(profile, weightKg);
  return { tdee: tdee(body), daily: dailyTarget(body), floor: safeFloor(body.sex), weightKg };
}

export function weekFileFor(weeks: WeekFile[], date: string): WeekFile {
  const monday = mondayOf(date);
  return weeks.find((week) => week.weekOf === monday) ?? { schema: 1, weekOf: monday, updatedAt: "", higherDays: [], days: {}, entries: [] };
}

function dayView(
  date: string,
  week: WeekFile,
  profile: HealthProfile | null,
  diary: { date: string; kind: string }[],
  energy: HealthEnergy | null,
): DayView {
  const items = week.entries.filter((entry) => entry.date === date).sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  const higher = week.higherDays.includes(date);
  if (!profile || !energy) {
    const eaten = items.reduce((sum, entry) => sum + entry.kcal, 0);
    return { date, higher, allowance: 0, eaten, remaining: 0, lightLunch: false, slots: SLOTS.map((slot) => slotView(slot, items, 0, false)) };
  }
  const planned = planWeek({
    dates: weekDates(week.weekOf),
    today: date,
    higher: week.higherDays,
    eaten: eatenByDate(week.entries),
    dailyTarget: energy.daily,
    tdee: Math.round(energy.tdee),
    floor: energy.floor,
  });
  const budget = planned.find((day) => day.date === date);
  const allowance = budget?.allowance ?? energy.daily;
  const shape = resolveDay(date, profile, diary, week.days[date]);
  const allowances = slotAllowances(allowance, shape.active, shape.lightLunch);
  const eaten = items.reduce((sum, entry) => sum + entry.kcal, 0);
  return {
    date,
    higher: budget?.higher ?? higher,
    allowance,
    eaten,
    remaining: allowance - eaten,
    lightLunch: shape.lightLunch,
    slots: SLOTS.map((slot) => slotView(slot, items, allowances[slot], !shape.active.includes(slot))),
  };
}

function slotView(slot: Slot, items: FoodEntry[], allowance: number, skipped: boolean): SlotView {
  const slotItems = items.filter((entry) => entry.slot === slot);
  const eaten = slotItems.reduce((sum, entry) => sum + entry.kcal, 0);
  return { slot, label: SLOT_LABEL[slot], skipped, allowance, eaten, remaining: allowance - eaten, items: slotItems };
}

function rowsFor(week: WeekFile, today: string, energy: HealthEnergy | null): WeekRow[] {
  const eaten = eatenByDate(week.entries);
  if (!energy) {
    return weekDates(week.weekOf).map((date) => ({
      date,
      higher: week.higherDays.includes(date),
      eaten: eaten[date] ?? 0,
      allowance: null,
    }));
  }
  return planWeek({
    dates: weekDates(week.weekOf),
    today,
    higher: week.higherDays,
    eaten,
    dailyTarget: energy.daily,
    tdee: Math.round(energy.tdee),
    floor: energy.floor,
  }).map((day) => ({ date: day.date, higher: day.higher, eaten: day.eaten, allowance: day.allowance }));
}

function streakFor(weeks: WeekFile[], today: string, energy: HealthEnergy | null): { logged: number; onTarget: number } {
  if (!energy) return { logged: 0, onTarget: 0 };
  const days = [];
  let date = today;
  const cache = new Map<string, DayBudget[]>();
  for (let guard = 0; guard < 56; guard += 1) {
    const monday = mondayOf(date);
    let planned = cache.get(monday);
    if (!planned) {
      const week = weeks.find((item) => item.weekOf === monday) ?? weekFileFor([], date);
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
}

/** A serving that fits this person's remaining kcal. Without a target, one serving. */
export function ownPortion(
  kcalPerServing: number,
  gramsPerServing: number | undefined,
  remaining: number | null,
): { servings: number; kcal: number; grams?: number } {
  let servings = 1;
  if (remaining !== null && remaining > 0 && kcalPerServing > 0 && kcalPerServing > remaining) {
    const fit = Math.floor((remaining / kcalPerServing) * 10) / 10;
    if (fit >= 0.5) servings = fit;
  }
  return {
    servings,
    kcal: Math.round(kcalPerServing * servings),
    grams: gramsPerServing ? Math.round(gramsPerServing * servings) : undefined,
  };
}

export function syncRoots(): string[] {
  return HEALTH_PEOPLE.map((person) => healthPaths(person).weeksDir);
}

let chosen: Profile | null = null;
const listeners = new Set<() => void>();

export function viewedPerson(owner: Profile): Profile {
  return chosen ?? owner;
}

export function choosePerson(person: Profile) {
  chosen = person;
  for (const listener of listeners) listener();
}

export function subscribeView(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
