/** Shared recipe documents. One file per recipe: recipes/<id>.json */

export const RECIPE_SCHEMA = 1;

export type Ingredient = {
  id: string;
  quantity: number | null;
  unit: string;
  item: string;
  aisle: string;
};

export type MethodStep = {
  id: string;
  text: string;
};

export type MakeAhead = {
  id: string;
  /** 0 is the day of the party. -1 is the day before. */
  dayOffset: number;
  text: string;
};

/** Price band for a written pairing. The app shows this label with the bottle. */
export type WineTier = "everyday" | "mid" | "special";

/** One bottle suggested for a recipe. */
export type WinePairingOption = {
  wineId: string;
  tier?: WineTier;
  /** One line on why this bottle works with the dish. */
  note?: string;
};

/**
 * Optional pairing written on the recipe. `options` is the list to show.
 * `wineIds` and `note` are the older shape, still read when `options` is absent.
 * `updatedAt` is kept and not shown.
 */
export type WinePairing = {
  options?: WinePairingOption[];
  wineIds?: string[];
  style?: string;
  /** Older single note. Used only when `options` is absent. */
  note?: string;
  updatedAt?: string;
};

export type Recipe = {
  schema: typeof RECIPE_SCHEMA;
  id: string;
  name: string;
  servings: number;
  prepMinutes: number | null;
  cookMinutes: number | null;
  categories: string[];
  tags: string[];
  rating: number;
  favourite: boolean;
  notes: string;
  /** Chef or writer, when known. Optional. Older files omit it. */
  author?: string;
  sourceUrl: string;
  ingredients: Ingredient[];
  steps: MethodStep[];
  makeAhead: MakeAhead[];
  imagePath?: string;
  imageUrl?: string;
  /** Manual pairing. Omit it and the app ranks bottles from the cellar. */
  winePairing?: WinePairing;
  createdAt: string;
  updatedAt: string;
};

export type MealSlot = "breakfast" | "lunch" | "dinner";

export type MealPlan = {
  schema: 1;
  /** ISO date (Monday) the visible week starts on. Assignments are keyed by date. */
  weekOf: string;
  days: Record<string, Partial<Record<MealSlot, string | null>>>;
};

export type ShopItem = {
  id: string;
  item: string;
  quantity: number | null;
  unit: string;
  aisle: string;
  checked: boolean;
  from: string[];
};

export type ShoppingList = {
  schema: 1;
  items: ShopItem[];
  updatedAt: string;
};

export type PartyTask = {
  id: string;
  dayOffset: number;
  /** 24h "HH:MM", mainly for the day itself. */
  time: string;
  text: string;
  /** Short to-do for the prep list, a few words. The full instructions stay in `text`. */
  label?: string;
  /** Set from the recipe when the schedule is built. Empty when the step has no recipe. */
  recipeId: string;
  done: boolean;
};

export type Party = {
  schema: 1;
  id: string;
  name: string;
  date: string;
  serveTime: string;
  guests: string[];
  menu: Array<{ recipeId: string; servings: number }>;
  /** A PDF in life-data, under parties/attachments/. Empty string keeps the generated menu. */
  menuFile?: string;
  notes: string;
  tasks: PartyTask[];
  shopping: ShopItem[];
  createdAt: string;
  updatedAt: string;
};

export type Profile = "ben" | "grace";

export function emptyPlan(weekOf: string): MealPlan {
  return { schema: 1, weekOf, days: {} };
}

export function emptyShopping(): ShoppingList {
  return { schema: 1, items: [], updatedAt: new Date().toISOString() };
}

export function newId(prefix = ""): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return prefix ? `${prefix}-${rand}` : rand;
}
