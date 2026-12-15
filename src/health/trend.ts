import type { WeightEntry } from "./types";

export type WeightTrend = {
  latest: WeightEntry;
  earliest: WeightEntry;
  /** Latest minus earliest. A loss is negative. */
  deltaKg: number;
  /** Whole kilograms lost from the first entry. 0 until a full kilogram is gone. */
  lostKg: number;
  perWeek: number | null;
  points: WeightEntry[];
};

export function latestWeight(entries: WeightEntry[]): WeightEntry | null {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return sorted.at(-1) ?? null;
}

export function weightTrend(entries: WeightEntry[]): WeightTrend | null {
  const points = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const earliest = points[0];
  const latest = points.at(-1);
  if (!earliest || !latest) return null;
  const deltaKg = Math.round((latest.kg - earliest.kg) * 10) / 10;
  const lost = earliest.kg - latest.kg;
  return {
    latest,
    earliest,
    deltaKg,
    lostKg: lost >= 1 ? Math.floor(lost) : 0,
    perWeek: slopePerWeek(points),
    points,
  };
}

function slopePerWeek(points: WeightEntry[]): number | null {
  if (points.length < 2) return null;
  const first = points[0];
  if (!first) return null;
  const rows = points.map((point) => ({ t: daysBetween(first.date, point.date), y: point.kg }));
  const n = rows.length;
  const meanT = rows.reduce((sum, row) => sum + row.t, 0) / n;
  const meanY = rows.reduce((sum, row) => sum + row.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const row of rows) {
    num += (row.t - meanT) * (row.y - meanY);
    den += (row.t - meanT) ** 2;
  }
  if (den === 0) return null;
  return Math.round((num / den) * 7 * 100) / 100;
}

function daysBetween(earlier: string, later: string): number {
  const [ay, am, ad] = earlier.split("-").map(Number);
  const [by, bm, bd] = later.split("-").map(Number);
  const a = Date.UTC(ay ?? 1970, (am ?? 1) - 1, ad ?? 1);
  const b = Date.UTC(by ?? 1970, (bm ?? 1) - 1, bd ?? 1);
  return Math.round((b - a) / 86_400_000);
}

export type StreakDay = { date: string; eaten: number; allowance: number };

/** Consecutive days, ending today if anything was logged, otherwise yesterday. */
export function streaks(days: StreakDay[], today: string, previous: string): { logged: number; onTarget: number } {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const todayEaten = byDate.get(today)?.eaten ?? 0;
  const anchor = todayEaten > 0 ? today : previous;
  return {
    logged: run(anchor, (date) => (byDate.get(date)?.eaten ?? 0) > 0),
    onTarget: run(anchor, (date) => {
      const day = byDate.get(date);
      return !!day && day.eaten > 0 && day.eaten <= day.allowance;
    }),
  };
}

function run(anchor: string, keep: (date: string) => boolean): number {
  let count = 0;
  let date = anchor;
  for (let guard = 0; guard < 400; guard += 1) {
    if (!keep(date)) break;
    count += 1;
    date = previousDate(date);
  }
  return count;
}

function previousDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() - 1);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
