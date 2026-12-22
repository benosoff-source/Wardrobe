import { formatMeasure, guessAisle, isIngredientHeading, tidyMeasure } from "./measure";
import {
  newId,
  type Ingredient,
  type MealPlan,
  type Party,
  type PartyTask,
  type Recipe,
  type ShopItem,
} from "./types";

export function mondayOf(date = new Date()): string {
  const copy = new Date(date);
  const day = copy.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + delta);
  return isoDate(copy);
}

export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export function weekDates(weekOf: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekOf, index));
}

const KEYWORDS: Array<[number, RegExp]> = [
  [-3, /brine|marinat|order |thaw|defrost/i],
  [-2, /stock|dough|ferment|soak|cure/i],
  [-1, /dessert|overnight|the day before|chill|set aside/i],
];

export function hintOffset(text: string): number | null {
  for (const [offset, rule] of KEYWORDS) {
    if (rule.test(text)) return offset;
  }
  return null;
}

export function dayLabel(offset: number): string {
  if (offset === 0) return "On the day";
  if (offset === -1) return "The day before";
  if (offset < 0) return `${Math.abs(offset)} days before`;
  return `${offset} days after`;
}

function durationMinutes(text: string): number {
  const timers = text.match(/(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|minutes?|mins?)/i);
  if (!timers) return 20;
  const amount = Number(timers[1].replace(",", "."));
  return timers[2].toLowerCase().startsWith("h") ? Math.round(amount * 60) : Math.round(amount);
}

function clock(totalMinutes: number): string {
  const wrapped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseClock(value: string): number {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 19 * 60 + 30;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function buildSchedule(recipes: Recipe[], serveTime: string): PartyTask[] {
  const tasks: PartyTask[] = [];
  const dayOf: PartyTask[] = [];
  for (const recipe of recipes) {
    if (recipe.makeAhead.length > 0) {
      for (const hint of recipe.makeAhead) {
        tasks.push({
          id: newId("task"),
          dayOffset: hint.dayOffset,
          time: hint.dayOffset === 0 ? "" : "",
          text: `${recipe.name}: ${hint.text}`,
          recipeId: recipe.id,
          done: false,
        });
      }
    }
    for (const step of recipe.steps) {
      const hinted = recipe.makeAhead.length > 0 ? null : hintOffset(step.text);
      if (hinted == null) {
        if (recipe.makeAhead.length > 0 && hintOffset(step.text) != null) continue;
        dayOf.push({
          id: newId("task"),
          dayOffset: 0,
          time: "",
          text: `${recipe.name}: ${step.text}`,
          recipeId: recipe.id,
          done: false,
        });
      } else {
        tasks.push({
          id: newId("task"),
          dayOffset: hinted,
          time: "",
          text: `${recipe.name}: ${step.text}`,
          recipeId: recipe.id,
          done: false,
        });
      }
    }
  }
  let cursor = parseClock(serveTime);
  for (let index = dayOf.length - 1; index >= 0; index -= 1) {
    const task = dayOf[index];
    cursor -= durationMinutes(task.text);
    task.time = clock(cursor);
  }
  return [...tasks, ...dayOf].sort((a, b) => a.dayOffset - b.dayOffset || a.time.localeCompare(b.time));
}

/** A parenthetical the plan uses when a step was never tied to a recipe. */
const UNLINKED_STEP = /\(no recipe\b[^)]*\)/i;

/**
 * The recipe a plan step should open.
 * A stored recipe id wins when that recipe is still in the library.
 * Older steps that only have text match when the text starts with one recipe's
 * exact name and ": ". A "(no recipe)" note never matches by name.
 */
export function linkedRecipeId(
  task: { recipeId?: string | null; text: string },
  recipes: ReadonlyArray<Pick<Recipe, "id" | "name">>,
): string | null {
  const stored = (task.recipeId ?? "").trim();
  if (stored) return recipes.some((recipe) => recipe.id === stored) ? stored : null;
  if (UNLINKED_STEP.test(task.text)) return null;
  const text = task.text.normalize("NFC").trim();
  let match: { id: string; length: number } | null = null;
  let ambiguous = false;
  for (const recipe of recipes) {
    const name = recipe.name.normalize("NFC").trim();
    if (!name || !text.startsWith(`${name}: `)) continue;
    if (!match || name.length > match.length) {
      match = { id: recipe.id, length: name.length };
      ambiguous = false;
    } else if (name.length === match.length && recipe.id !== match.id) {
      ambiguous = true;
    }
  }
  return match && !ambiguous ? match.id : null;
}

function ingredientKey(item: Ingredient | ShopItem): string {
  return `${item.item.trim().toLowerCase()}|${item.unit}`;
}

export function mergeIngredients(
  groups: Array<{ title: string; ingredients: Ingredient[]; factor: number }>,
  previous: ShopItem[] = [],
): ShopItem[] {
  const checked = new Map(previous.map((item) => [ingredientKey(item), item.checked]));
  const merged = new Map<string, ShopItem>();
  for (const group of groups) {
    for (const ingredient of group.ingredients) {
      if (isIngredientHeading(ingredient)) continue;
      const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, group.factor);
      const draft: ShopItem = {
        id: newId("shop"),
        item: ingredient.item,
        quantity: scaled.quantity,
        unit: scaled.unit,
        aisle: ingredient.aisle || guessAisle(ingredient.item),
        checked: false,
        from: [group.title],
      };
      const key = ingredientKey(draft);
      const existing = merged.get(key);
      if (!existing) {
        draft.checked = checked.get(key) ?? false;
        merged.set(key, draft);
        continue;
      }
      if (existing.quantity != null && draft.quantity != null && existing.unit === draft.unit) {
        const tidy = tidyMeasure(existing.quantity + draft.quantity, existing.unit, 1);
        existing.quantity = tidy.quantity;
        existing.unit = tidy.unit;
      }
      if (!existing.from.includes(group.title)) existing.from.push(group.title);
    }
  }
  return [...merged.values()].sort((a, b) => a.aisle.localeCompare(b.aisle) || a.item.localeCompare(b.item));
}

export function shopFromPlan(plan: MealPlan, recipes: Recipe[], previous: ShopItem[] = []): ShopItem[] {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const groups = [];
  for (const day of Object.values(plan.days)) {
    for (const id of Object.values(day)) {
      if (!id) continue;
      const recipe = byId.get(id);
      if (!recipe) continue;
      groups.push({ title: recipe.name, ingredients: recipe.ingredients, factor: 1 });
    }
  }
  return mergeIngredients(groups, previous);
}

/** Party menus store a serving count. Missing yield means the recipe as written, which is 1×. */
export function partyScaleFactor(recipeServings: number | null | undefined, menuServings: number | null | undefined): number {
  const written = Number(recipeServings);
  const wanted = Number(menuServings);
  if (!Number.isFinite(written) || written <= 0) return 1;
  if (!Number.isFinite(wanted) || wanted <= 0) return 1;
  return wanted / written;
}

export function shopFromParty(party: Party, recipes: Recipe[]): ShopItem[] {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const groups = party.menu.flatMap((entry) => {
    const recipe = byId.get(entry.recipeId);
    if (!recipe) return [];
    const factor = partyScaleFactor(recipe.servings, entry.servings);
    return [{ title: recipe.name, ingredients: recipe.ingredients, factor }];
  });
  return mergeIngredients(groups, party.shopping);
}

export function describeItem(item: ShopItem): string {
  const amount = formatMeasure(item.quantity, item.unit);
  return amount ? `${amount} ${item.item}` : item.item;
}

export function recipesOnPlan(plan: MealPlan): string[] {
  const ids = new Set<string>();
  for (const day of Object.values(plan.days)) {
    for (const id of Object.values(day)) {
      if (id) ids.add(id);
    }
  }
  return [...ids];
}
