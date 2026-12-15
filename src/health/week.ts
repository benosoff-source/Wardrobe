import type { FoodEntry } from "./types";

export type DayBudget = {
  date: string;
  higher: boolean;
  allowance: number;
  eaten: number;
  remaining: number;
};

/**
 * Split `pool` across the open days.
 * A higher day aims at `higherAim` (maintenance). The other days share what is left.
 * No open day is planned under `floor`. If the pool cannot fund that, each day stays at the floor.
 */
export function splitPool(higher: boolean[], pool: number, floor: number, higherAim: number): number[] {
  const count = higher.length;
  if (count === 0) return [];
  const floored = Math.max(0, Math.round(floor));
  const budget = Math.round(pool);
  if (budget <= count * floored) return higher.map(() => floored);
  const higherIndex = higher.map((flag, index) => (flag ? index : -1)).filter((index) => index >= 0);
  if (higherIndex.length === 0 || higherIndex.length === count) return distribute(budget, count);
  const equal = Math.floor(budget / count);
  const aim = Math.max(floored, Math.round(higherAim));
  if (aim <= equal) return distribute(budget, count);
  const normalCount = count - higherIndex.length;
  const maxForHigher = budget - normalCount * floored;
  const higherEach = Math.max(floored, Math.min(aim, Math.floor(maxForHigher / higherIndex.length)));
  const normalParts = distribute(budget - higherEach * higherIndex.length, normalCount);
  const out = higher.map(() => floored);
  let normal = 0;
  higher.forEach((flag, index) => {
    if (flag) out[index] = higherEach;
    else {
      out[index] = normalParts[normal] ?? floored;
      normal += 1;
    }
  });
  return out;
}

function distribute(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  let remainder = total - base * count;
  return Array.from({ length: count }, () => {
    if (remainder > 0) {
      remainder -= 1;
      return base + 1;
    }
    return base;
  });
}

/**
 * Allowances for one week.
 * Each morning, today and the days still ahead share the weekly budget minus food already logged.
 * A higher day keeps the larger share. Past days keep the allowance they had that morning.
 */
export function planWeek(input: {
  dates: string[];
  today: string;
  higher: string[];
  eaten: Record<string, number>;
  dailyTarget: number;
  tdee: number;
  floor: number;
}): DayBudget[] {
  const budget = Math.round(input.dailyTarget) * 7;
  const higher = new Set(input.higher);
  const dates = input.dates;
  const allowance: Record<string, number> = {};
  const flags = (open: string[]) => open.map((date) => higher.has(date));

  for (const date of dates) {
    if (date > input.today) break;
    const before = dates.filter((day) => day < date).reduce((sum, day) => sum + (input.eaten[day] ?? 0), 0);
    const open = dates.filter((day) => day >= date);
    const parts = splitPool(flags(open), budget - before, input.floor, input.tdee);
    allowance[date] = parts[0] ?? input.floor;
  }

  const beforeToday = dates.filter((day) => day < input.today).reduce((sum, day) => sum + (input.eaten[day] ?? 0), 0);
  const openNow = dates.filter((day) => day >= input.today);
  const partsNow = splitPool(flags(openNow), budget - beforeToday, input.floor, input.tdee);
  openNow.forEach((date, index) => {
    allowance[date] = partsNow[index] ?? input.floor;
  });

  return dates.map((date) => {
    const eaten = input.eaten[date] ?? 0;
    const dayAllowance = allowance[date] ?? Math.round(input.floor);
    return {
      date,
      higher: higher.has(date),
      allowance: dayAllowance,
      eaten,
      remaining: dayAllowance - eaten,
    };
  });
}

export function eatenByDate(entries: FoodEntry[]): Record<string, number> {
  const eaten: Record<string, number> = {};
  for (const entry of entries) eaten[entry.date] = (eaten[entry.date] ?? 0) + entry.kcal;
  return eaten;
}
