/** Calendar dates as YYYY-MM-DD, computed in UTC so a London date string does not shift. */

export function londonNow(now = new Date()): { date: string; time: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  let hour = Number(value("hour"));
  if (!Number.isFinite(hour) || hour === 24) hour = 0;
  const minute = value("minute") || "00";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    time: `${String(hour).padStart(2, "0")}:${minute}`,
    hour,
  };
}

function utcDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
}

function formatUtc(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** 0 is Sunday, matching Date.getUTCDay. */
export function weekday(iso: string): number {
  return utcDate(iso).getUTCDay();
}

export function addDays(iso: string, days: number): string {
  const date = utcDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatUtc(date);
}

/** The Monday of the week that contains `iso`. */
export function mondayOf(iso: string): string {
  const date = utcDate(iso);
  const day = date.getUTCDay();
  const delta = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + delta);
  return formatUtc(date);
}

export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(utcDate(iso));
}

export function formatKcal(value: number): string {
  return Math.round(value).toLocaleString("en-GB");
}

export function formatKg(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString("en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
