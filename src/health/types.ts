export const SLOTS = ["breakfast", "lunch", "dinner", "treats"] as const;

export type Slot = (typeof SLOTS)[number];

export const SLOT_LABEL: Record<Slot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  treats: "Treats",
};

export const ACTIVITIES = ["sedentary", "light", "moderate", "active", "very"] as const;

export type Activity = (typeof ACTIVITIES)[number];

export const ACTIVITY_LABEL: Record<Activity, string> = {
  sedentary: "Sedentary",
  light: "Light",
  moderate: "Moderate",
  active: "Active",
  very: "Very active",
};

export type Sex = "male" | "female";

export type FoodSource = "chat" | "photo" | "app";

/** Which meals are on, before any one-day skip. */
export type DayPattern = {
  slots: Slot[];
  lightLunch: boolean;
};

export type FavouriteTreat = {
  id: string;
  name: string;
  kcal: number;
};

export type HealthProfile = {
  schema: 1;
  updatedAt: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  targetWeightKg: number;
  /** Kilograms to lose per week. 0 keeps maintenance. */
  lossKgPerWeek: number;
  work: DayPattern;
  rest: DayPattern;
  treats: FavouriteTreat[];
};

export type WeightEntry = {
  id: string;
  date: string;
  kg: number;
};

export type WeightsFile = {
  schema: 1;
  updatedAt: string;
  entries: WeightEntry[];
};

/** One-day departure from the work or rest pattern. */
export type DayOverride = {
  skip: Slot[];
  unskip: Slot[];
  lightLunch?: boolean;
};

export type FoodEntry = {
  id: string;
  date: string;
  /** 24-hour HH:MM in Europe/London. */
  time: string;
  slot: Slot;
  name: string;
  quantity?: string;
  grams?: number;
  kcal: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  recipeId?: string;
  servings?: number;
  wineId?: string;
  /** Millilitres poured, when this entry is wine. */
  ml?: number;
  /** Alcohol by volume, when this entry is wine. */
  abv?: number;
  treatId?: string;
  source: FoodSource;
};

export type WeekFile = {
  schema: 1;
  /** Monday, YYYY-MM-DD. Also the file name. */
  weekOf: string;
  updatedAt: string;
  /** Planned higher days. The week still sums to seven daily targets. */
  higherDays: string[];
  days: Record<string, DayOverride>;
  entries: FoodEntry[];
};

export type NutritionSource = "estimate" | "rough" | "given";

export type RecipeNutrition = {
  recipeId: string;
  kcalPerServing: number;
  proteinPerServing?: number;
  carbsPerServing?: number;
  fatPerServing?: number;
  gramsPerServing?: number;
  source: NutritionSource;
  /** Ingredients and servings the figure was built from. A change recomputes estimate and rough. */
  fingerprint: string;
  updatedAt: string;
};

export type NutritionFile = {
  schema: 1;
  updatedAt: string;
  recipes: Record<string, RecipeNutrition>;
};
