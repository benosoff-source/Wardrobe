import type { FoodEntry, Slot } from "./types";

/** Ethanol is 0.789 g/ml and about 7 kcal/g. Residual sugar is left out. */
const ETHANOL_G_PER_ML = 0.789;
const KCAL_PER_G = 7;

export const POURS = [
  { id: "125", label: "125 ml", ml: 125 },
  { id: "175", label: "175 ml", ml: 175 },
  { id: "250", label: "250 ml", ml: 250 },
  { id: "half", label: "Half bottle", ml: 375 },
  { id: "bottle", label: "Bottle", ml: 750 },
] as const;

export type PourId = (typeof POURS)[number]["id"];

export function wineKcal(ml: number, abvPercent: number): number {
  if (!Number.isFinite(ml) || !Number.isFinite(abvPercent) || ml <= 0 || abvPercent <= 0) return 0;
  return Math.round(ml * (abvPercent / 100) * ETHANOL_G_PER_ML * KCAL_PER_G);
}

/** The first number in a cellar alcohol string, such as "13.5%". */
export function parseAbv(alcohol: string): number | null {
  const match = alcohol.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0 || value > 70) return null;
  return value;
}

export function pourById(id: string): (typeof POURS)[number] | null {
  return POURS.find((pour) => pour.id === id) ?? null;
}

/** A food-log entry only. The cellar count changes when someone taps Bottle finished, not here. */
export function wineEntry(input: {
  id: string;
  date: string;
  time: string;
  slot: Slot;
  wineId: string;
  wineName: string;
  ml: number;
  abv: number;
  pour: string;
}): FoodEntry {
  return {
    id: input.id,
    date: input.date,
    time: input.time,
    slot: input.slot,
    name: `${input.pour} ${input.wineName}`,
    quantity: `${input.ml} ml`,
    ml: input.ml,
    abv: input.abv,
    wineId: input.wineId,
    kcal: wineKcal(input.ml, input.abv),
    source: "app",
  };
}
