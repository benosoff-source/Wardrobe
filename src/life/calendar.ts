import { addDays, isoDate } from "./plan";
import type { MealPlan, MealSlot, Party, PartyTask, Recipe } from "./types";

const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

export type DayAgenda = {
  date: string;
  meals: Array<{ slot: MealSlot; label: string; recipeId: string; name: string }>;
  parties: Array<{ party: Party; offset: number; tasks: PartyTask[] }>;
};

export function monthMatrix(year: number, month: number): string[][] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(start);
      date.setDate(start.getDate() + week * 7 + day);
      return isoDate(date);
    }),
  );
}

export function agendaFor(date: string, plan: MealPlan, recipes: Recipe[], parties: Party[]): DayAgenda {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const meals: DayAgenda["meals"] = [];
  for (const slot of ["breakfast", "lunch", "dinner"] as MealSlot[]) {
    const recipeId = plan.days[date]?.[slot];
    if (!recipeId) continue;
    meals.push({
      slot,
      label: SLOT_LABEL[slot],
      recipeId,
      name: byId.get(recipeId)?.name ?? "Missing recipe",
    });
  }
  const found: DayAgenda["parties"] = [];
  for (const party of parties) {
    const offsets = new Set(party.tasks.map((task) => task.dayOffset));
    offsets.add(0);
    for (const offset of offsets) {
      if (addDays(party.date, offset) !== date) continue;
      found.push({
        party,
        offset,
        tasks: party.tasks.filter((task) => task.dayOffset === offset),
      });
    }
  }
  return { date, meals, parties: found };
}

function minutes(clock: string): number | null {
  const match = clock.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function clock(total: number): string {
  const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

export type CalendarEvent = {
  uid: string;
  date: string;
  start: string;
  end: string;
  summary: string;
  description: string;
};

function span(tasks: PartyTask[], fallback: string): { start: string; end: string } {
  const times = tasks.map((task) => minutes(task.time)).filter((value): value is number => value != null);
  if (times.length === 0) {
    const start = minutes(fallback) ?? 9 * 60;
    return { start: clock(start), end: clock(start + 60) };
  }
  const start = Math.min(...times);
  const end = Math.max(Math.max(...times) + 45, start + 60);
  return { start: clock(start), end: clock(end) };
}

export function eventsForParty(party: Party): CalendarEvent[] {
  const offsets = [...new Set(party.tasks.map((task) => task.dayOffset)), 0].sort((a, b) => a - b);
  const unique = [...new Set(offsets)];
  return unique.map((offset) => {
    const tasks = party.tasks.filter((task) => task.dayOffset === offset);
    const times = span(tasks, offset === 0 ? party.serveTime || "19:30" : "09:00");
    const when = offset === 0 ? "the party" : `${Math.abs(offset)} day${offset === -1 ? "" : "s"} before`;
    const description = [
      tasks.map((task) => (task.time ? `${task.time} ${task.text}` : task.text)).join("\n"),
      party.guests.length ? `Guests: ${party.guests.join(", ")}` : "",
      party.notes,
    ]
      .filter(Boolean)
      .join("\n");
    return {
      uid: `${party.id}-${offset}@life-data`,
      date: addDays(party.date, offset),
      start: times.start,
      end: times.end,
      summary: offset === 0 ? party.name : `${party.name}: prep`,
      description: description || `Tasks for ${when}.`,
    };
  });
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  let limit = 73;
  while (rest.length > limit) {
    out.push(rest.slice(0, limit));
    rest = ` ${rest.slice(limit)}`;
    limit = 74;
  }
  out.push(rest);
  return out.join("\r\n");
}

function stamp(date: string, time: string): string {
  return `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

export function icsDocument(events: CalendarEvent[]): string {
  const now = new Date();
  const dtstamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}${String(now.getUTCMinutes()).padStart(2, "0")}${String(now.getUTCSeconds()).padStart(2, "0")}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Home//Recipes//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:Europe/London",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0000",
    "TZOFFSETTO:+0100",
    "TZNAME:BST",
    "DTSTART:19700329T010000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0000",
    "TZNAME:GMT",
    "DTSTART:19701025T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Europe/London:${stamp(event.date, event.start)}`,
      `DTEND;TZID=Europe/London:${stamp(event.date, event.end)}`,
      `SUMMARY:${icsEscape(event.summary)}`,
      `DESCRIPTION:${icsEscape(event.description)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(filename: string, events: CalendarEvent[]) {
  const blob = new Blob([icsDocument(events)], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
