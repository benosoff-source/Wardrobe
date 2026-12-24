import { timersIn } from "./measure";
import { addDays, linkedRecipeId } from "./plan";
import { partyArrivalTime, taskAnchor } from "./partyTime";
import type { MealPlan, MealSlot, Party, PartyTask, Recipe } from "./types";

export const PREP_PATH = "prep.json";

const SLOT_ORDER: MealSlot[] = ["breakfast", "lunch", "dinner"];

const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

/** Fixed times for meals earlier than the one the serve field controls. */
const EARLIER_SLOT: Partial<Record<MealSlot, number>> = {
  breakfast: 8 * 60 + 30,
  lunch: 13 * 60,
};

/** Advance jobs, the ones before the meal day, start in the morning. */
export const AHEAD_START = 9 * 60;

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

export type PrepAnchor = "serve" | "ahead";

export type PrepItem = {
  key: string;
  recipeId: string;
  stepId: string;
  recipeName: string;
  /** The meal or party this job belongs to, such as "Christmas dinner". */
  occasion: string;
  /** Short to-do shown on the row. */
  label: string;
  /** Full instructions, shown in the sheet. */
  text: string;
  kind: PrepKind;
  minutes: number;
  index: number;
  /**
   * "serve" jobs are on the meal day and finish at readyAt.
   * "ahead" jobs were scheduled on an earlier day and run from the morning.
   */
  anchor: PrepAnchor;
  /** Minute of the day a serve-anchored job should be ready. */
  readyAt: number;
  /** Meal-day party jobs tied to guest arrival, rather than serving. */
  arrival?: boolean;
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

export function itemsFromRecipe(
  recipe: Recipe,
  readyAt: number,
  extra?: { occasion?: string; anchor?: PrepAnchor; keyPrefix?: string },
): PrepItem[] {
  const steps = methodSteps(recipe);
  const classified = steps.map((step) => classifyStep(step.text));
  if (!classified.some((step) => step.explicit)) {
    scaleGroup(classified, "hands-on", recipe.prepMinutes);
    scaleGroup(classified, "hands-off", recipe.cookMinutes);
  }
  const seen = new Set<string>();
  const prefix = extra?.keyPrefix ?? recipe.id;
  return steps.map((step, index) => {
    const detail = classified[index] ?? classifyStep(step.text);
    let key = `${prefix}:${step.id}`;
    if (seen.has(key)) key = `${key}:${index}`;
    seen.add(key);
    return {
      key,
      recipeId: recipe.id,
      stepId: step.id,
      recipeName: recipe.name,
      occasion: extra?.occasion ?? "",
      label: shortPrepLabel(step.text),
      text: step.text,
      kind: detail.kind,
      minutes: detail.minutes,
      index,
      anchor: extra?.anchor ?? "serve",
      readyAt,
    };
  });
}

const TRAILING_FILLER = /^(the|a|an|to|for|and|with|of|in|on|then)$/i;

/** A few words for the row. An explicit label is kept. Otherwise the first clause of the instructions, capped at four words. */
export function shortPrepLabel(text: string, explicit?: string | null): string {
  const given = (explicit ?? "").replace(/\s+/g, " ").trim();
  if (given) return given;
  let body = text.replace(/\s+/g, " ").trim();
  const named = body.match(/^([^:]{1,48}):\s+([\s\S]+)$/);
  if (named && !named[1].includes(",")) body = named[2].trim();
  body = (body.split(/[.;]|,\s/)[0] ?? body).trim();
  body = body.replace(/\s+for\s+(?:about\s+)?\d.*$/i, "").replace(/\s+overnight$/i, "").trim();
  body = body.replace(/[.:]+$/g, "").trim();
  const words = body.split(/\s+/).filter(Boolean);
  const clipped = words.slice(0, 4);
  while (clipped.length > 1 && TRAILING_FILLER.test(clipped[clipped.length - 1] ?? "")) clipped.pop();
  return clipped.join(" ") || words.slice(0, 4).join(" ");
}

function stepIdFor(text: string, recipe: Recipe | undefined): string {
  if (!recipe) return "";
  const name = recipe.name.trim();
  const body = name && text.startsWith(`${name}: `) ? text.slice(name.length + 2) : text;
  const wanted = body.trim();
  return recipe.steps.find((step) => step.text.trim() === wanted)?.id ?? "";
}

function taskBody(text: string, recipe: Recipe | undefined): string {
  const name = recipe?.name.trim() ?? "";
  if (name && text.startsWith(`${name}: `)) return text.slice(name.length + 2);
  return text;
}

function taskItem(
  party: Party,
  task: PartyTask,
  recipes: Recipe[],
  serveReady: number,
  arrivalReady: number,
  index: number,
): PrepItem {
  const recipeId = linkedRecipeId(task, recipes) ?? "";
  const recipe = recipes.find((item) => item.id === recipeId);
  const text = taskBody(task.text, recipe);
  const detail = classifyStep(text);
  const onMealDay = task.dayOffset === 0;
  const arrival = onMealDay && taskAnchor(task) === "arrival";
  return {
    key: `task:${party.id}:${task.id}`,
    recipeId,
    stepId: stepIdFor(task.text, recipe),
    recipeName: recipe?.name ?? "",
    occasion: party.name,
    label: shortPrepLabel(text, task.label),
    text: task.text,
    kind: detail.kind,
    minutes: detail.minutes,
    index,
    anchor: onMealDay ? "serve" : "ahead",
    readyAt: onMealDay ? (arrival ? arrivalReady : serveReady) : AHEAD_START,
    arrival,
  };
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

function partyCoversRecipe(date: string, recipeId: string, parties: Party[]): boolean {
  return parties.some(
    (party) => party.date === date && party.tasks.length > 0 && party.menu.some((entry) => entry.recipeId === recipeId),
  );
}

export function itemsForDay(
  date: string,
  plan: MealPlan,
  parties: Party[],
  recipes: Recipe[],
  serveTime: string,
): PrepItem[] {
  const items: PrepItem[] = [];
  for (const slot of SLOT_ORDER) {
    const id = plan.days[date]?.[slot];
    if (!id || partyCoversRecipe(date, id, parties)) continue;
    const recipe = recipes.find((item) => item.id === id);
    if (!recipe) continue;
    items.push(
      ...itemsFromRecipe(recipe, readyMinute(id, date, plan, parties, serveTime), {
        occasion: SLOT_LABEL[slot],
        anchor: "serve",
        keyPrefix: `meal:${slot}:${recipe.id}`,
      }),
    );
  }

  for (const party of parties) {
    const serveReady = parseClock(party.date === date ? serveTime : party.serveTime) ?? parseClock(serveTime) ?? 19 * 60 + 30;
    const arrivalReady = parseClock(partyArrivalTime(party)) ?? serveReady;
    if (party.tasks.length === 0) {
      if (party.date !== date) continue;
      for (const entry of party.menu) {
        if (plan.days[date] && Object.values(plan.days[date]).includes(entry.recipeId)) continue;
        const recipe = recipes.find((item) => item.id === entry.recipeId);
        if (!recipe) continue;
        items.push(
          ...itemsFromRecipe(recipe, serveReady, {
            occasion: party.name,
            anchor: "serve",
            keyPrefix: `party:${party.id}:${recipe.id}`,
          }),
        );
      }
      continue;
    }
    const indexByRecipe = new Map<string, number>();
    for (const task of party.tasks) {
      if (addDays(party.date, task.dayOffset) !== date) continue;
      const chain = (task.recipeId ?? "").trim() || `loose:${task.id}`;
      const index = indexByRecipe.get(chain) ?? 0;
      indexByRecipe.set(chain, index + 1);
      items.push(taskItem(party, task, recipes, serveReady, arrivalReady, index));
    }
  }
  return items;
}

type Placed = { start: number; end: number };

/** Loose steps have no recipe, so each one is its own chain. */
function chainId(item: Pick<PrepItem, "recipeId" | "key">): string {
  return item.recipeId || item.key;
}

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
    const chain = chainId(item);
    const list = grouped.get(chain) ?? [];
    list.push(item);
    grouped.set(chain, list);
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

function downstreamHandsOff(key: string, nextKey: Map<string, string>, byKey: Map<string, PrepItem>): number {
  let total = 0;
  let cursor = nextKey.get(key);
  while (cursor) {
    const next = byKey.get(cursor);
    if (!next) break;
    if (next.kind === "hands-off") total += next.minutes;
    cursor = nextKey.get(cursor);
  }
  return total;
}

/**
 * Jobs for a day before the meal. They start in the morning, long waits first,
 * and are not pulled back from the meal's serve time.
 */
export function scheduleAhead(items: PrepItem[], dayStart = AHEAD_START, blocked: Placed[] = []): TimedPrep[] {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const nextKey = new Map<string, string>();
  const grouped = new Map<string, PrepItem[]>();
  for (const item of items) {
    const list = grouped.get(item.recipeId || item.key) ?? [];
    list.push(item);
    grouped.set(item.recipeId || item.key, list);
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.index - b.index);
    for (let index = 0; index < list.length - 1; index += 1) nextKey.set(list[index].key, list[index + 1].key);
  }

  const remaining = new Set(items.map((item) => item.key));
  const placed = new Map<string, Placed>();
  const busy: Placed[] = blocked.map((block) => ({ ...block }));
  let cook = dayStart;

  const earliest = (duration: number, ready: number, handsOn: boolean): number => {
    let start = Math.max(dayStart, ready, handsOn ? cook : dayStart);
    if (!handsOn) return start;
    let guard = 0;
    while (guard < 1000) {
      guard += 1;
      const end = start + duration;
      const hit = busy.find((block) => overlaps(start, end, block));
      if (!hit) return start;
      if (hit.end <= start) return start;
      start = hit.end;
    }
    return start;
  };

  const predEnd = (key: string): number => {
    for (const [previous, next] of nextKey) {
      if (next === key) return placed.get(previous)?.end ?? dayStart;
    }
    return dayStart;
  };
  const predReady = (key: string): boolean => {
    for (const [previous, next] of nextKey) {
      if (next === key) return placed.has(previous);
    }
    return true;
  };

  let guard = 0;
  while (remaining.size > 0 && guard < items.length * 3 + 2) {
    guard += 1;
    let progressed = false;
    for (const key of [...remaining]) {
      const item = byKey.get(key);
      if (!item || item.kind !== "hands-off" || !predReady(key)) continue;
      const start = earliest(item.minutes, predEnd(key), false);
      placed.set(key, { start, end: start + item.minutes });
      remaining.delete(key);
      progressed = true;
    }
    const hands = [...remaining]
      .map((key) => byKey.get(key))
      .filter((item): item is PrepItem => !!item && item.kind === "hands-on" && predReady(item.key));
    if (hands.length > 0) {
      hands.sort((a, b) => {
        const passive = downstreamHandsOff(b.key, nextKey, byKey) - downstreamHandsOff(a.key, nextKey, byKey);
        if (passive !== 0) return passive;
        return a.index - b.index;
      });
      const chosen = hands[0];
      const start = earliest(chosen.minutes, predEnd(chosen.key), true);
      const end = start + chosen.minutes;
      placed.set(chosen.key, { start, end });
      busy.push({ start, end });
      cook = Math.max(cook, end);
      remaining.delete(chosen.key);
      progressed = true;
    }
    if (!progressed) break;
  }

  return items.map((item) => {
    const slot = placed.get(item.key) ?? { start: dayStart, end: dayStart + item.minutes };
    return { ...item, start: slot.start, end: slot.end };
  });
}

/** Meal-day jobs finish at the serve time. Earlier days run forward from the morning. */
export function scheduleDay(items: PrepItem[]): TimedPrep[] {
  const serving = items.filter((item) => item.anchor !== "ahead");
  const ahead = items.filter((item) => item.anchor === "ahead");
  const served = schedulePrep(serving);
  const blocked = served.filter((item) => item.kind === "hands-on").map((item) => ({ start: item.start, end: item.end }));
  const early = scheduleAhead(ahead, AHEAD_START, blocked);
  return [...served, ...early].sort(
    (a, b) => a.start - b.start || a.end - b.end || a.occasion.localeCompare(b.occasion) || a.index - b.index,
  );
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
      if (chainId(previous) === chainId(item) && previous.index < item.index) start = Math.max(start, ends[earlier]);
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
      if (chainId(next) === chainId(item) && next.index > item.index) latestEnd = Math.min(latestEnd, latestStart[later]);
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
    const previous = lastOf.get(chainId(item));
    if (previous == null || item.index >= items[previous].index) lastOf.set(chainId(item), index);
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

/** Manual order. A day of advance jobs stays in the morning instead of sliding to a serve time. */
export function timeList(items: PrepItem[]): TimedPrep[] {
  const timed = timeInOrder(items);
  if (timed.length === 0 || timed.some((item) => item.anchor !== "ahead")) return timed;
  const earliest = Math.min(...timed.map((item) => item.start));
  const shift = AHEAD_START - earliest;
  return timed.map((item) => ({ ...item, start: item.start + shift, end: item.end + shift }));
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
