import type { Party, PartyTask } from "./types";

/** Meal-day jobs finish at serving unless a task is tied to arrival. */
export type TaskAnchor = "serve" | "arrival";

const DAY = 24 * 60;

export function clockMinutes(value: string | undefined | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatClock(total: number): string {
  const wrapped = ((total % DAY) + DAY) % DAY;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

export function normaliseClock(value: string | undefined | null): string {
  const minute = clockMinutes(value);
  return minute == null ? "" : formatClock(minute);
}

/** Missing or unknown anchors stay on serving, so older plans do not move. */
export function taskAnchor(task: Pick<PartyTask, "anchor"> | null | undefined): TaskAnchor {
  return task?.anchor === "arrival" ? "arrival" : "serve";
}

export function partyArrivalTime(party: Pick<Party, "arrivalTime" | "serveTime">): string {
  return normaliseClock(party.arrivalTime) || normaliseClock(party.serveTime);
}

function sortTasks(tasks: PartyTask[]): PartyTask[] {
  return tasks.slice().sort((a, b) => a.dayOffset - b.dayOffset || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
}

/**
 * Move a timed task by `delta` minutes.
 * An empty time stays empty, so a prep-day job with no clock stays on that day.
 * Crossing midnight changes `dayOffset` and wraps the clock.
 */
export function shiftTask(task: PartyTask, delta: number): PartyTask {
  if (!delta) return task;
  const start = clockMinutes(task.time);
  if (start == null) return task;
  const total = start + delta;
  const dayDelta = Math.floor(total / DAY);
  return {
    ...task,
    time: formatClock(total),
    dayOffset: task.dayOffset + dayDelta,
  };
}

function applyAnchorTime(party: Party, anchor: TaskAnchor, previous: string, next: string): PartyTask[] {
  const from = clockMinutes(previous);
  const to = clockMinutes(next);
  if (from == null || to == null || from === to) return party.tasks;
  const delta = to - from;
  return sortTasks(party.tasks.map((task) => (taskAnchor(task) === anchor ? shiftTask(task, delta) : task)));
}

/** Change serving time and shift only serving-anchored tasks. */
export function applyServeTime(party: Party, nextTime: string): Party {
  const serveTime = normaliseClock(nextTime);
  if (!serveTime) return party;
  return {
    ...party,
    serveTime,
    tasks: applyAnchorTime(party, "serve", party.serveTime, serveTime),
  };
}

/**
 * Change arrival time and shift only arrival-anchored tasks.
 * The first time arrival is set, there is no previous clock, so tasks stay put.
 * Clearing arrival leaves the tasks where they are.
 */
export function applyArrivalTime(party: Party, nextTime: string): Party {
  const arrivalTime = normaliseClock(nextTime);
  if (!arrivalTime) {
    if (party.arrivalTime == null) return party;
    const { arrivalTime: _removed, ...rest } = party;
    return rest;
  }
  const previous = normaliseClock(party.arrivalTime);
  return {
    ...party,
    arrivalTime,
    tasks: previous ? applyAnchorTime(party, "arrival", previous, arrivalTime) : party.tasks,
  };
}

export function withTaskAnchor(task: PartyTask, anchor: TaskAnchor): PartyTask {
  if (anchor === "arrival") return { ...task, anchor: "arrival" };
  if (task.anchor == null) return task;
  const { anchor: _removed, ...rest } = task;
  return rest;
}

function parseTask(value: unknown): PartyTask | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<PartyTask> & { anchor?: unknown };
  if (typeof raw.id !== "string" || !raw.id) return null;
  const task: PartyTask = {
    ...(raw as PartyTask),
    id: raw.id,
    dayOffset: Number.isFinite(Number(raw.dayOffset)) ? Number(raw.dayOffset) : 0,
    time: typeof raw.time === "string" ? raw.time : "",
    text: typeof raw.text === "string" ? raw.text : "",
    recipeId: typeof raw.recipeId === "string" ? raw.recipeId : "",
    done: Boolean(raw.done),
  };
  if (typeof raw.label === "string" && raw.label) task.label = raw.label;
  else delete task.label;
  if (raw.anchor === "arrival") task.anchor = "arrival";
  else delete task.anchor;
  return task;
}

/** Read a party file. Missing arrival fields are left off. */
export function parseParty(value: unknown): Party | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Party> & { arrivalTime?: unknown; tasks?: unknown };
  if (typeof raw.id !== "string" || !raw.id) return null;
  const serveTime = typeof raw.serveTime === "string" ? raw.serveTime : "";
  const arrivalTime = typeof raw.arrivalTime === "string" ? normaliseClock(raw.arrivalTime) : "";
  const tasks = Array.isArray(raw.tasks) ? raw.tasks.flatMap((task) => {
    const parsed = parseTask(task);
    return parsed ? [parsed] : [];
  }) : [];
  const party: Party = {
    ...(raw as Party),
    schema: 1,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
    date: typeof raw.date === "string" ? raw.date : "",
    serveTime,
    guests: Array.isArray(raw.guests) ? raw.guests.filter((guest): guest is string => typeof guest === "string") : [],
    menu: Array.isArray(raw.menu)
      ? raw.menu.flatMap((entry) => {
          if (!entry || typeof entry !== "object") return [];
          const row = entry as { recipeId?: unknown; servings?: unknown };
          if (typeof row.recipeId !== "string" || !row.recipeId) return [];
          return [{ recipeId: row.recipeId, servings: Number(row.servings) || 0 }];
        })
      : [],
    notes: typeof raw.notes === "string" ? raw.notes : "",
    tasks,
    shopping: Array.isArray(raw.shopping) ? (raw.shopping as Party["shopping"]) : [],
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
  };
  if (arrivalTime) party.arrivalTime = arrivalTime;
  else delete party.arrivalTime;
  if (typeof raw.menuFile === "string") party.menuFile = raw.menuFile;
  return party;
}
