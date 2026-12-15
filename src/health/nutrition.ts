import { isIngredientHeading } from "../life/measure";
import type { Ingredient } from "../life/types";
import type { NutritionSource, RecipeNutrition } from "./types";

type Food = {
  keys: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Typical grams for one of the thing, when the recipe counts rather than weighs. */
  each?: number;
};

/** Per 100 g. Matched by the longest key. Figures are ordinary averages, not a laboratory assay. */
const FOODS: Food[] = [
  { keys: ["olive oil", "vegetable oil", "sunflower oil", "rapeseed oil"], kcal: 884, protein: 0, carbs: 0, fat: 100 },
  { keys: ["butter"], kcal: 744, protein: 0.6, carbs: 0.6, fat: 82 },
  { keys: ["double cream"], kcal: 496, protein: 1.6, carbs: 1.6, fat: 53 },
  { keys: ["single cream"], kcal: 193, protein: 3, carbs: 4, fat: 19 },
  { keys: ["cheddar"], kcal: 416, protein: 25, carbs: 0.1, fat: 35 },
  { keys: ["parmesan", "parmigiano"], kcal: 431, protein: 36, carbs: 0, fat: 29 },
  { keys: ["mozzarella"], kcal: 280, protein: 18, carbs: 3, fat: 22 },
  { keys: ["greek yogurt", "greek yoghurt"], kcal: 97, protein: 9, carbs: 4, fat: 5 },
  { keys: ["yogurt", "yoghurt"], kcal: 79, protein: 5, carbs: 7, fat: 3 },
  { keys: ["whole milk", "semi-skimmed milk", "skimmed milk", "milk"], kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.7 },
  { keys: ["egg"], kcal: 143, protein: 13, carbs: 0, fat: 10, each: 58 },
  { keys: ["chicken breast"], kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { keys: ["chicken thigh"], kcal: 177, protein: 24, carbs: 0, fat: 8 },
  { keys: ["chicken"], kcal: 190, protein: 27, carbs: 0, fat: 8 },
  { keys: ["beef mince", "minced beef"], kcal: 250, protein: 26, carbs: 0, fat: 16 },
  { keys: ["beef", "steak"], kcal: 217, protein: 26, carbs: 0, fat: 12 },
  { keys: ["pork"], kcal: 242, protein: 27, carbs: 0, fat: 14 },
  { keys: ["bacon", "lardons"], kcal: 287, protein: 16, carbs: 0, fat: 25, each: 25 },
  { keys: ["salmon"], kcal: 208, protein: 20, carbs: 0, fat: 13 },
  { keys: ["cod", "haddock"], kcal: 82, protein: 18, carbs: 0, fat: 0.7 },
  { keys: ["prawn"], kcal: 99, protein: 24, carbs: 0, fat: 0.3 },
  { keys: ["tuna"], kcal: 132, protein: 29, carbs: 0, fat: 1 },
  { keys: ["white rice", "basmati", "rice"], kcal: 350, protein: 7, carbs: 77, fat: 0.6 },
  { keys: ["pasta", "spaghetti", "macaroni", "noodle"], kcal: 360, protein: 13, carbs: 71, fat: 2 },
  { keys: ["sourdough", "baguette", "bread"], kcal: 250, protein: 9, carbs: 46, fat: 2, each: 40 },
  { keys: ["plain flour", "self-raising flour", "flour"], kcal: 364, protein: 10, carbs: 76, fat: 1 },
  { keys: ["sweet potato"], kcal: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  { keys: ["potato"], kcal: 77, protein: 2, carbs: 17, fat: 0.1, each: 180 },
  { keys: ["porridge oats", "oats", "porridge"], kcal: 379, protein: 13, carbs: 67, fat: 7 },
  { keys: ["caster sugar", "sugar"], kcal: 400, protein: 0, carbs: 100, fat: 0 },
  { keys: ["honey"], kcal: 304, protein: 0, carbs: 82, fat: 0 },
  { keys: ["onion"], kcal: 40, protein: 1.1, carbs: 9, fat: 0.1, each: 150 },
  { keys: ["garlic"], kcal: 149, protein: 6, carbs: 33, fat: 0.5, each: 5 },
  { keys: ["tomato"], kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  { keys: ["carrot"], kcal: 41, protein: 0.9, carbs: 10, fat: 0.2 },
  { keys: ["broccoli"], kcal: 34, protein: 2.8, carbs: 7, fat: 0.4 },
  { keys: ["spinach"], kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { keys: ["courgette"], kcal: 17, protein: 1.2, carbs: 3, fat: 0.3 },
  { keys: ["mushroom"], kcal: 22, protein: 3.1, carbs: 3.3, fat: 0.3 },
  { keys: ["lemon", "lime"], kcal: 29, protein: 1.1, carbs: 9, fat: 0.3, each: 80 },
  { keys: ["apple"], kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, each: 180 },
  { keys: ["banana"], kcal: 89, protein: 1.1, carbs: 23, fat: 0.3, each: 120 },
  { keys: ["chickpea", "lentil", "beans"], kcal: 120, protein: 8, carbs: 20, fat: 1 },
  { keys: ["peanut butter"], kcal: 588, protein: 25, carbs: 20, fat: 50 },
  { keys: ["dark chocolate", "chocolate"], kcal: 546, protein: 5, carbs: 60, fat: 31 },
  { keys: ["red wine", "white wine", "wine"], kcal: 83, protein: 0.1, carbs: 2.6, fat: 0 },
];

const KEYS = FOODS.flatMap((food) => food.keys.map((key) => ({ key, food }))).sort((a, b) => b.key.length - a.key.length);

const NEGLIGIBLE =
  /peppercorn|black pepper|white pepper|sea salt|(^|[^a-z])salt([^a-z]|$)|(^|[^a-z])water([^a-z]|$)|(^|[^a-z])ice([^a-z]|$)|bay leaf|parsley|coriander|thyme|rosemary|basil|oregano|cumin|paprika|chilli flake|stock cube|to taste/i;

const FALLBACK = { kcal: 150, protein: 8, carbs: 12, fat: 6 };

export type IngredientLike = Pick<Ingredient, "quantity" | "unit" | "item">;

export function recipeFingerprint(recipe: { servings: number; ingredients: IngredientLike[] }): string {
  const lines = recipe.ingredients
    .filter((ingredient) => !isIngredientHeading(ingredient))
    .map((ingredient) => `${ingredient.quantity ?? ""}|${ingredient.unit.trim().toLowerCase()}|${ingredient.item.trim().toLowerCase()}`);
  return `${recipe.servings}\n${lines.join("\n")}`;
}

function matchFood(item: string): Food | null {
  const name = item.toLowerCase();
  for (const entry of KEYS) {
    const escaped = entry.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(^|[^a-z])${escaped}(?:es|s)?([^a-z]|$)`);
    if (pattern.test(name)) return entry.food;
  }
  return null;
}

function gramsOf(ingredient: IngredientLike, food: Food | null): number | null {
  const quantity = ingredient.quantity;
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) return null;
  const unit = ingredient.unit.trim().toLowerCase();
  if (unit === "g" || unit === "ml") return quantity;
  if (unit === "kg" || unit === "l") return quantity * 1000;
  if (unit === "tsp") return quantity * 5;
  if (unit === "tbsp") return quantity * 15;
  if (unit === "clove") return quantity * (food?.each ?? 5);
  if (unit === "slice") return quantity * (food?.each ?? 40);
  if (unit === "rasher") return quantity * (food?.each ?? 25);
  if (unit === "" && food?.each) return quantity * food.each;
  return null;
}

export type Estimate = {
  kcalPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  gramsPerServing: number;
  source: Exclude<NutritionSource, "given">;
  fingerprint: string;
};

/** Null when nothing on the list had a weight the table could use. */
export function estimateRecipe(recipe: { servings: number; ingredients: IngredientLike[] }): Estimate | null {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let grams = 0;
  let rough = false;
  let counted = 0;
  for (const ingredient of recipe.ingredients) {
    if (isIngredientHeading(ingredient)) continue;
    if (NEGLIGIBLE.test(ingredient.item.trim())) continue;
    const food = matchFood(ingredient.item);
    const mass = gramsOf(ingredient, food);
    if (mass === null) continue;
    const per = food ?? FALLBACK;
    if (!food) rough = true;
    const factor = mass / 100;
    kcal += per.kcal * factor;
    protein += per.protein * factor;
    carbs += per.carbs * factor;
    fat += per.fat * factor;
    grams += mass;
    counted += 1;
  }
  if (counted === 0) return null;
  const servings = Math.max(1, recipe.servings || 1);
  const round1 = (value: number) => Math.round((value / servings) * 10) / 10;
  return {
    kcalPerServing: Math.round(kcal / servings),
    proteinPerServing: round1(protein),
    carbsPerServing: round1(carbs),
    fatPerServing: round1(fat),
    gramsPerServing: Math.round(grams / servings),
    source: rough ? "rough" : "estimate",
    fingerprint: recipeFingerprint(recipe),
  };
}

export function nutritionFor(
  recipe: { id: string; servings: number; ingredients: IngredientLike[] },
  stored: RecipeNutrition | undefined,
  now: string,
): RecipeNutrition | null {
  const fingerprint = recipeFingerprint(recipe);
  if (stored?.source === "given") return stored;
  if (stored && stored.fingerprint === fingerprint && stored.kcalPerServing > 0) return stored;
  const estimate = estimateRecipe(recipe);
  if (!estimate) return stored ?? null;
  return {
    recipeId: recipe.id,
    kcalPerServing: estimate.kcalPerServing,
    proteinPerServing: estimate.proteinPerServing,
    carbsPerServing: estimate.carbsPerServing,
    fatPerServing: estimate.fatPerServing,
    gramsPerServing: estimate.gramsPerServing,
    source: estimate.source,
    fingerprint: estimate.fingerprint,
    updatedAt: now,
  };
}
