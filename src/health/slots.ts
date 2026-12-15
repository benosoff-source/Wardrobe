import { weekday } from "./dates";
import { SLOTS, type DayOverride, type DayPattern, type HealthProfile, type Slot } from "./types";

/**
 * Shares of a normal day. Treats stay at 10 when that slot is on, so a skipped
 * meal feeds the other meals and does not swallow the evening treat.
 * Light lunch moves weight onto dinner, which stays the largest meal.
 */
const MEAL_WEIGHTS: Record<"normal" | "light", Record<Exclude<Slot, "treats">, number>> = {
  normal: { breakfast: 20, lunch: 30, dinner: 40 },
  light: { breakfast: 20, lunch: 18, dinner: 52 },
};

const TREAT_SHARE = 0.1;

export function defaultPatterns(person: "ben" | "grace"): { work: DayPattern; rest: DayPattern } {
  const full: DayPattern = { slots: ["breakfast", "lunch", "dinner", "treats"], lightLunch: false };
  if (person === "grace") return { work: { ...full, slots: [...full.slots] }, rest: { ...full, slots: [...full.slots] } };
  return {
    work: { slots: ["lunch", "dinner", "treats"], lightLunch: true },
    rest: full,
  };
}

export function isWorkDay(iso: string, diary: { date: string; kind: string }[]): boolean {
  const marked = diary.filter((entry) => entry.date === iso);
  if (marked.some((entry) => entry.kind === "work")) return true;
  if (marked.length > 0) return false;
  const day = weekday(iso);
  return day >= 1 && day <= 5;
}

export function resolveDay(
  date: string,
  profile: HealthProfile,
  diary: { date: string; kind: string }[],
  override?: DayOverride,
): { active: Slot[]; lightLunch: boolean } {
  const pattern = isWorkDay(date, diary) ? profile.work : profile.rest;
  const active = new Set<Slot>(pattern.slots);
  for (const slot of override?.skip ?? []) active.delete(slot);
  for (const slot of override?.unskip ?? []) active.add(slot);
  const slots = SLOTS.filter((slot) => active.has(slot));
  const lightLunch = (override?.lightLunch ?? pattern.lightLunch) && slots.includes("lunch");
  return { active: slots, lightLunch };
}

function apportion(total: number, parts: { key: Slot; weight: number }[]): Record<Slot, number> {
  const out: Record<Slot, number> = { breakfast: 0, lunch: 0, dinner: 0, treats: 0 };
  if (parts.length === 0 || total <= 0) return out;
  const weight = parts.reduce((sum, part) => sum + part.weight, 0);
  const rows = parts.map((part) => {
    const exact = weight > 0 ? (total * part.weight) / weight : 0;
    return { key: part.key, base: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = total - rows.reduce((sum, row) => sum + row.base, 0);
  const order = [...rows].sort((a, b) => b.rest - a.rest || parts.findIndex((part) => part.key === a.key) - parts.findIndex((part) => part.key === b.key));
  for (const row of order) {
    if (left <= 0) break;
    row.base += 1;
    left -= 1;
  }
  for (const row of rows) out[row.key] = row.base;
  return out;
}

/** Integer kcal for each slot. Inactive slots are 0. The active slots sum to `dayAllowance`. */
export function slotAllowances(dayAllowance: number, active: Slot[], lightLunch: boolean): Record<Slot, number> {
  const total = Math.max(0, Math.round(dayAllowance));
  const meals = active.filter((slot): slot is Exclude<Slot, "treats"> => slot !== "treats");
  const treatsOn = active.includes("treats");
  if (meals.length === 0) {
    return { breakfast: 0, lunch: 0, dinner: 0, treats: treatsOn ? total : 0 };
  }
  const treatKcal = treatsOn ? Math.round(total * TREAT_SHARE) : 0;
  const weights = lightLunch ? MEAL_WEIGHTS.light : MEAL_WEIGHTS.normal;
  const shared = apportion(
    total - treatKcal,
    meals.map((slot) => ({ key: slot, weight: weights[slot] })),
  );
  shared.treats = treatKcal;
  return shared;
}

export function defaultSlot(hour: number, active: Slot[]): Slot {
  const preferred: Slot = hour < 11 ? "breakfast" : hour < 16 ? "lunch" : hour < 21 ? "dinner" : "treats";
  if (active.includes(preferred)) return preferred;
  const later = SLOTS.find((slot) => SLOTS.indexOf(slot) > SLOTS.indexOf(preferred) && active.includes(slot));
  return later ?? active[0] ?? "dinner";
}

export function toggleOverride(override: DayOverride | undefined, slot: Slot, activeNow: boolean): DayOverride {
  const skip = new Set(override?.skip ?? []);
  const unskip = new Set(override?.unskip ?? []);
  if (activeNow) {
    skip.add(slot);
    unskip.delete(slot);
  } else {
    skip.delete(slot);
    unskip.add(slot);
  }
  const next: DayOverride = { skip: [...skip], unskip: [...unskip] };
  if (override?.lightLunch !== undefined) next.lightLunch = override.lightLunch;
  return next;
}
