import type { Activity, HealthProfile, Sex } from "./types";

/** kcal in a kilogram of body fat, the usual dietetic figure. */
export const KCAL_PER_KG = 7700;

export const ACTIVITY_FACTOR: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very: 1.9,
};

export type Body = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  targetWeightKg: number;
  lossKgPerWeek: number;
};

/** Mifflin–St Jeor, kilocalories per day. */
export function bmr(body: Pick<Body, "sex" | "age" | "heightCm" | "weightKg">): number {
  const base = 10 * body.weightKg + 6.25 * body.heightCm - 5 * body.age;
  return base + (body.sex === "male" ? 5 : -161);
}

export function tdee(body: Pick<Body, "sex" | "age" | "heightCm" | "weightKg" | "activity">): number {
  return bmr(body) * ACTIVITY_FACTOR[body.activity];
}

/** A floor under the daily target. 1,500 kcal for men, 1,200 kcal for women. */
export function safeFloor(sex: Sex): number {
  return sex === "male" ? 1500 : 1200;
}

/**
 * Maintenance when the target weight is already met, or the loss rate is 0.
 * Otherwise TDEE minus the deficit for the chosen weekly loss, never under the floor.
 */
export function dailyTarget(body: Body): number {
  const maintenance = tdee(body);
  if (body.targetWeightKg >= body.weightKg || body.lossKgPerWeek <= 0) return Math.round(maintenance);
  const deficit = (body.lossKgPerWeek * KCAL_PER_KG) / 7;
  return Math.round(Math.max(safeFloor(body.sex), maintenance - deficit));
}

export function weeklyBudget(daily: number): number {
  return Math.round(daily) * 7;
}

export function bodyFromProfile(profile: HealthProfile, weightKg: number): Body {
  return {
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg,
    activity: profile.activity,
    targetWeightKg: profile.targetWeightKg,
    lossKgPerWeek: profile.lossKgPerWeek,
  };
}
