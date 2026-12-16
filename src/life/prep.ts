import { timersIn } from "./measure";
import type { MealPlan, MealSlot, Party, Recipe } from "./types";

export const PREP_PATH = "prep.json";

const SLOT_ORDER: MealSlot[] = ["breakfast", "lunch", "dinner"];

/** Fixed times for meals earlier than the one the serve field controls. */
const EARLIER_SLOT: Partial<Record<MealSlot, number>> = {
  breakfast: 8 * 60 + 30,
  lunch: 13 * 60,
};

export type PrepKind = "hands-on" | "hands-off";

export type PrepDay = {
  /** HH:MM. Empty until the day is given its own serve time. */
  serveTime: string;
  order: string[];
  done: string[];
};

export type PrepFile = {
  schema: 1;
  updatedAt: string;
  days: Record<string, PrepDay>;
};

export type PrepItem = {
  key: string;
  recipeId: string;
  stepId: string;
  recipeName: string;
  text: string;
  kind: PrepKind;
  minutes: number;
  index: number;
  /** Minute of the day this recipe should be ready. */
  readyAt: number;
};

export type TimedPrep = PrepItem & {
  start: number;
  end: number;
};

type Classified = {
  kind: PrepKind;
  minutes: number;
  explicit: boolean;
};

const STRONG_PASSIVE =
  /\b(marinat\w*|prov(?:e|ing|ed)|proof(?:ing)?|rest(?:ing)?|chill\w*|refrigerat\w*|set aside)\b|\b(?:leave|set|put) (?:it |them )?(?:to )?(?:rise|rest|cool|prove|proof)\b|\brising\b|\bto rise\b|\bovernight\b/i;

const PASSIVE_DEFAULT =
  /\b(bak(?:e|ing|ed)|roast\w*|simmer\w*|brais\w*|stew(?:ing|ed)?|slow[-\s]?cook\w*|confit|sous[-\s]?vide)\b|\bin the oven\b|\bin the fridge\b/i;

const PASSIVE_WHEN_TIMED = /\b(boil\w*|poach\w*|steam\w*|reduc\w*)\b/i;

const ATTENDED =
  /\b(chop\w*|dic(?:e|ed|ing)|slic\w*|minc\w*|whisk\w*|knead\w*|grat\w*|peel\w*|fry|frying|saut[eé]\w*|sear\w*|brown\w*|stir-fry|toss(?:ing)?|fold(?:ing)?|beat(?:ing)?|blend\w*|mix(?:ing)?)\b/i;

export function emptyPrep(): PrepFile {
  return { schema: 1, updatedAt: "", days: {} };
}

export function parsePrep(text: string | null | undefined): PrepFile {
  const empty = emptyPrep();
  if (!text) return empty;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return empty;
  }
  if (!value || typeof value !== "object") return empty;
  const record = value as { updatedAt?: unknown; days?: unknown };
  const days: Record<string, PrepDay> = {};
  if (record.days && typeof record.days === "object") {
    for (const [date, day] of Object.entries(record.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !day || typeof day !== "object") continue;
      const raw = day as { serveTime?: unknown; order?: unknown; done?: unknown };
      const serve = typeof raw.serveTime === "string" ? raw.serveTime.trim() : "";
      days[date] = {
        serveTime: /^\d{1,2}:\d{2}$/.test(serve) ? normalizeClock(serve) : "",
        order: stringList(raw.order),
        done: stringList(raw.done),
      };
    }
  }
  return {
    schema: 1,
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : "",
    days,
  };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

export function parseClock(value: string): number | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function normalizeClock(value: string): string {
  const minute = parseClock(value);
  if (minute == null) return "";
  return formatMinute(minute);
}

export function formatMinute(total: number): string {
  const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

/** Clock time, with a weekday when the start falls on another day. */
export function formatPrepWhen(startMinute: number, date: string): string {
  const dayShift = Math.floor(startMinute / (24 * 60));
  const clock = formatMinute(startMinute);
  if (dayShift === 0) return clock;
  const [year, month, day] = date.split("-").map(Number);
  const when = new Date(year, (month ?? 1) - 1, (day ?? 1) + dayShift);
  const weekday = when.toLocaleDateString("en-GB", { weekday: "short" });
  return `${weekday} ${clock}`;
}

function explicitMinutes(text: string): number | null {
  const timers = timersIn(text);
  if (timers.length > 0) {
    const longest = Math.max(...timers.map((timer) => timer.seconds));
    return Math.max(1, Math.round(longest / 60));
  }
  if (/\bovernight\b/i.test(text)) return 8 * 60;
  if (/\bhalf(?:\s+an)?\s+hour\b/i.test(text)) return 30;
  if (/\b(?:an|one)\s+hour\b/i.test(text)) return 60;
  return null;
}

function defaultMinutes(text: string, kind: PrepKind): number {
  if (kind === "hands-off") {
    if (/\bovernight\b/i.test(text)) return 8 * 60;
    if (/\bmarinat/i.test(text)) return 30;
    if (/\bprov|proof|\brise/i.test(text)) return 60;
    if (/\brest/i.test(text)) return 10;
    if (/\bchill|refrigerat|\bfridge\b/i.test(text)) return 30;
    if (/\bcool|set aside/i.test(text)) return 20;
    if (/\broast|\bbak/i.test(text)) return 30;
    if (/\bsimmer|\bbrais|\bstew/i.test(text)) return 30;
    if (/\bboil|\bsteam|\bpoach/i.test(text)) return 12;
    if (/\breduc/i.test(text)) return 15;
    return 20;
  }
  if (/\b(chop|dice|slice|mince|grate|peel)/i.test(text)) return 8;
  if (/\b(fry|saut|sear|brown)/i.test(text)) return 8;
  return 5;
}

/** Hands-off when the step is mostly waiting. Otherwise the cook is busy. */
export function classifyStep(text: string): Classified {
  const parsed = explicitMinutes(text);
  const strong = STRONG_PASSIVE.test(text);
  const passive = PASSIVE_DEFAULT.test(text);
  const timedPassive = PASSIVE_WHEN_TIMED.test(text) && parsed != null && parsed >= 8;
  let kind: PrepKind;
  if (strong || (passive && (parsed == null || parsed >= 8)) || timedPassive) kind = "hands-off";
  else if (parsed != null && parsed >= 20 && !ATTENDED.test(text)) kind = "hands-off";
  else kind = "hands-on";
  const minutes = parsed ?? defaultMinutes(text, kind);
  return { kind, minutes: Math.max(1, minutes), explicit: parsed != null };
}

function scaleGroup(steps: Classified[], kind: PrepKind, total: number | null) {
  if (total == null || total <= 0) return;
  const group = steps.filter((step) => step.kind === kind);
  if (group.length === 0) return;
  const sum = group.reduce((totalMinutes, step) => totalMinutes + step.minutes, 0);
  if (sum <= 0) return;
  let used = 0;
  group.forEach((step, index) => {
    if (index === group.length - 1) {
      step.minutes = Math.max(1, total - used);
      return;
    }
    const share = Math.max(1, Math.round((total * step.minutes) / sum));
    step.minutes = share;
    used += share;
  });
}

function methodSteps(recipe: Recipe): Recipe["steps"] {
  const kept: Recipe["steps"] = [];
  for (const step of recipe.steps) {
    const text = step.text.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const previous = kept.length ? kept[kept.length - 1].text.replace(/\s+/g, " ").trim() : "";
    if (text === previous) continue;
    kept.push({ ...step, text });
  }
  return kept;
}

export function itemsFromRecipe(recipe: Recipe, readyAt: number): PrepItem[] {
  const steps = methodSteps(recipe);
  const classified = steps.map((step) => classifyStep(step.text));
  if (!classified.some((step) => step.explicit)) {
    scaleGroup(classified, "hands-on", recipe.prepMinutes);
    scaleGroup(classified, "hands-off", recipe.cookMinutes);
  }
  const seen = new Set<string>();
  return steps.map((step, index) => {
    const detail = classified[index] ?? classifyStep(step.text);
    let key = `${recipe.id}:${step.id}`;
    if (seen.has(key)) key = `${key}:${index}`;
    seen.add(key);
    return {
      key,
      recipeId: recipe.id,
      stepId: step.id,
      recipeName: recipe.name,
      text: step.text,
      kind: detail.kind,
      minutes: detail.minutes,
      index,
      readyAt,
    };
  });
}

export function slotsFor(plan: MealPlan, date: string, recipeId: string): MealSlot[] {
  return SLOT_ORDER.filter((slot) => plan.days[date]?.[slot] === recipeId);
}

/** The meal the serve field moves. Earlier meals keep their own time. */
export function latestSlot(plan: MealPlan, date: string): MealSlot | null {
  const day = plan.days[date];
  if (!day) return null;
  if (day.dinner) return "dinner";
  if (day.lunch) return "lunch";
  if (day.breakfast) return "breakfast";
  return null;
}

export function defaultServeTime(date: string, plan: MealPlan, parties: Party[]): string {
  const partyTimes = parties
    .filter((party) => party.date === date)
    .map((party) => normalizeClock(party.serveTime))
    .filter(Boolean)
    .sort();
  if (partyTimes.length > 0) return partyTimes[0];
  const latest = latestSlot(plan, date);
  if (latest === "breakfast") return "08:30";
  if (latest === "lunch") return "13:00";
  return "19:30";
}

export function readyMinute(
  recipeId: string,
  date: string,
  plan: MealPlan,
  parties: Party[],
  serveTime: string,
): number {
  const serve = parseClock(serveTime) ?? 19 * 60 + 30;
  const latest = latestSlot(plan, date);
  const slots = slotsFor(plan, date, recipeId);
  const onParty = parties.some((party) => party.date === date && party.menu.some((entry) => entry.recipeId === recipeId));
  const times: number[] = [];
  for (const slot of slots) {
    if (slot === latest || slot === "dinner") times.push(serve);
    else times.push(EARLIER_SLOT[slot] ?? serve);
  }
  if (onParty || times.length === 0) times.push(serve);
  return Math.max(...times);
}

export function recipesForDay(date: string, plan: MealPlan, parties: Party[], recipes: Recipe[]): Recipe[] {
  const ids: string[] = [];
  for (const slot of SLOT_ORDER) {
    const id = plan.days[date]?.[slot];
    if (id) ids.push(id);
  }
  for (const party of parties) {
    if (party.date !== date) continue;
    for (const entry of party.menu) ids.push(entry.recipeId);
  }
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const seen = new Set<string>();
  const found: Recipe[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const recipe = byId.get(id);
    if (recipe) found.push(recipe);
  }
  return found;
}

export function itemsForDay(
  date: string,
  plan: MealPlan,
  parties: Party[],
  recipes: Recipe[],
  serveTime: string,
): PrepItem[] {
  return recipesForDay(date, plan, parties, recipes).flatMap((recipe) =>
    itemsFromRecipe(recipe, readyMinute(recipe.id, date, plan, parties, serveTime)),
  );
}

type Placed = { start: number; end: number };

function overlaps(start: number, end: number, block: Placed): boolean {
  return start < block.end && block.start < end;
}

/**
 * One cook, many dishes.
 * Long hands-off steps (roast, rest, marinate, prove) are pinned so they finish on time.
 * Hands-on work is placed in the gaps, latest first, so it happens while those are already going.
 */
export function schedulePrep(items: PrepItem[]): TimedPrep[] {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const nextKey = new Map<string, string>();
  const grouped = new Map<string, PrepItem[]>();
  for (const item of items) {
    const list = grouped.get(item.recipeId) ?? [];
    list.push(item);
    grouped.set(item.recipeId, list);
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.index - b.index);
    for (let index = 0; index < list.length - 1; index += 1) nextKey.set(list[index].key, list[index + 1].key);
  }

  const remaining = new Set(items.map((item) => item.key));
  const placed = new Map<string, Placed>();
  const busy: Placed[] = [];

  const latestStart = (duration: number, deadline: number, handsOn: boolean): number => {
    let end = deadline;
    if (!handsOn) return end - duration;
    let guard = 0;
    while (guard < 1000) {
      guard += 1;
      const start = end - duration;
      const hit = busy.find((block) => overlaps(start, end, block));
      if (!hit || hit.start >= end) return start;
      end = hit.start;
    }
    return end - duration;
  };

  let guard = 0;
  while (remaining.size > 0 && guard < items.length + 2) {
    guard += 1;
    const candidates: PrepItem[] = [];
    for (const key of remaining) {
      const item = byKey.get(key);
      if (!item) continue;
      const next = nextKey.get(key);
      if (!next || placed.has(next)) candidates.push(item);
    }
    if (candidates.length === 0) break;
    const scored = candidates.map((item) => {
      const next = nextKey.get(item.key);
      const deadline = next ? placed.get(next)!.start : item.readyAt;
      return { item, start: latestStart(item.minutes, deadline, item.kind === "hands-on") };
    });
    scored.sort((a, b) => {
      if (a.start !== b.start) return b.start - a.start;
      if (a.item.minutes !== b.item.minutes) return b.item.minutes - a.item.minutes;
      const name = a.item.recipeName.localeCompare(b.item.recipeName);
      if (name !== 0) return name;
      return a.item.index - b.item.index;
    });
    const chosen = scored[0].item;
    const next = nextKey.get(chosen.key);
    const deadline = next ? placed.get(next)!.start : chosen.readyAt;
    const start = latestStart(chosen.minutes, deadline, chosen.kind === "hands-on");
    const end = start + chosen.minutes;
    placed.set(chosen.key, { start, end });
    if (chosen.kind === "hands-on") busy.push({ start, end });
    remaining.delete(chosen.key);
  }

  return items
    .map((item) => {
      const slot = placed.get(item.key) ?? { start: item.readyAt - item.minutes, end: item.readyAt };
      return { ...item, start: slot.start, end: slot.end };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end || a.recipeName.localeCompare(b.recipeName) || a.index - b.index);
}

/**
 * Times for a list the cook has reordered.
 * Rows stay in the given order. Starts never run backwards down the list.
 * The tightest recipe still finishes at its ready time when the order allows it.
 */
export function timeInOrder(items: PrepItem[]): TimedPrep[] {
  if (items.length === 0) return [];
  const starts = new Array<number>(items.length).fill(0);
  const ends = new Array<number>(items.length).fill(0);
  let cook = 0;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    let start = item.kind === "hands-on" ? cook : 0;
    if (index > 0) start = Math.max(start, starts[index - 1]);
    for (let earlier = 0; earlier < index; earlier += 1) {
      const previous = items[earlier];
      if (previous.recipeId === item.recipeId && previous.index < item.index) start = Math.max(start, ends[earlier]);
    }
    starts[index] = start;
    ends[index] = start + item.minutes;
    if (item.kind === "hands-on") cook = ends[index];
  }

  const latestStart = starts.slice();
  const horizon = Math.max(...ends);
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index];
    let latestEnd = horizon;
    for (let later = index + 1; later < items.length; later += 1) {
      const next = items[later];
      if (next.recipeId === item.recipeId && next.index > item.index) latestEnd = Math.min(latestEnd, latestStart[later]);
    }
    if (item.kind === "hands-on") {
      for (let later = index + 1; later < items.length; later += 1) {
        if (items[later].kind !== "hands-on") continue;
        latestEnd = Math.min(latestEnd, latestStart[later]);
        break;
      }
    }
    let start = latestEnd - item.minutes;
    if (index + 1 < items.length) start = Math.min(start, latestStart[index + 1]);
    if (start < starts[index]) start = starts[index];
    latestStart[index] = start;
  }

  const lastOf = new Map<string, number>();
  items.forEach((item, index) => {
    const previous = lastOf.get(item.recipeId);
    if (previous == null || item.index >= items[previous].index) lastOf.set(item.recipeId, index);
  });
  let shift = Infinity;
  for (const index of lastOf.values()) {
    const end = latestStart[index] + items[index].minutes;
    shift = Math.min(shift, items[index].readyAt - end);
  }
  if (!Number.isFinite(shift)) shift = 0;

  return items.map((item, index) => {
    const start = latestStart[index] + shift;
    return { ...item, start, end: start + item.minutes };
  });
}

/** Keep a saved order, and drop steps that are no longer on the day. New steps sit after the step that precedes them in the automatic order. */
export function mergePrepOrder(saved: string[], automatic: string[]): string[] {
  const live = new Set(automatic);
  const kept = saved.filter((key) => live.has(key));
  if (kept.length === 0) return automatic.slice();
  const result = kept.slice();
  const placed = new Set(kept);
  for (const key of automatic) {
    if (placed.has(key)) continue;
    const autoIndex = automatic.indexOf(key);
    let insertAt = 0;
    for (let index = 0; index < autoIndex; index += 1) {
      const at = result.indexOf(automatic[index]);
      if (at !== -1) insertAt = at + 1;
    }
    result.splice(insertAt, 0, key);
    placed.add(key);
  }
  return result;
}

export function sameOrder(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((key, index) => key === right[index]);
}

export function movePrepItem(order: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return order.slice();
  const next = order.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
