import { describe, expect, it } from "vitest";
import type { SavedLook } from "./looks";
import { londonToday, lookForDay } from "./london";
import { addDays } from "./plan";

function look(date: string, name: string): SavedLook {
  return {
    id: name,
    name,
    kind: "dated",
    date,
    profile: "ben",
    group: "work",
    trouserId: "black-herringbone",
    teeId: "tee-black",
    knitId: null,
    knitSkipped: true,
    fleeceId: null,
    fleeceSkipped: true,
    coatId: null,
    coatSkipped: true,
    hatId: null,
    hatSkipped: true,
    shoeId: "shoes-vivos",
    sockId: "sock-navy",
    createdAt: "2026-11-30T22:00:00.000Z",
    updatedAt: "2026-11-30T22:00:00.000Z",
  };
}

describe("London day", () => {
  it("stays on the London date across midnight GMT", () => {
    const night = new Date("2026-11-30T22:30:00.000Z");
    const morning = new Date("2026-12-01T07:00:00.000Z");
    expect(londonToday(night)).toBe("2026-11-30");
    expect(londonToday(morning)).toBe("2026-12-01");
    expect(addDays(londonToday(night), 1)).toBe(londonToday(morning));
  });

  it("rolls the date at midnight British Summer Time", () => {
    const before = new Date("2026-06-30T22:30:00.000Z");
    const after = new Date("2026-06-30T23:30:00.000Z");
    expect(londonToday(before)).toBe("2026-06-30");
    expect(londonToday(after)).toBe("2026-07-01");
  });

  it("opens a look saved the night before for the next morning", () => {
    const night = new Date("2026-11-30T22:30:00.000Z");
    const saved = look(addDays(londonToday(night), 1), "Tomorrow morning");
    expect(lookForDay([saved], "ben", londonToday(night))).toBeNull();
    expect(lookForDay([saved], "ben", londonToday(new Date("2026-12-01T07:00:00.000Z")))?.name).toBe("Tomorrow morning");
  });
});
