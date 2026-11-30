import type { Profile } from "./types";
import type { SavedLook } from "./looks";

/** Calendar day in Europe/London, as YYYY-MM-DD. */
export function londonToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** The newest dated look for this person on this London day. */
export function lookForDay(looks: SavedLook[], profile: Profile, day: string): SavedLook | null {
  const matches = looks.filter((look) => look.profile === profile && look.kind === "dated" && look.date === day);
  matches.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return matches[0] ?? null;
}
