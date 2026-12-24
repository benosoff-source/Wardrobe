import { describe, expect, it } from "vitest";
import { applyArrivalTime, applyServeTime, parseParty, shiftTask, taskAnchor } from "./partyTime";
import type { Party, PartyTask } from "./types";

function task(partial: Partial<PartyTask> & Pick<PartyTask, "id" | "time">): PartyTask {
  return {
    dayOffset: 0,
    text: partial.id,
    recipeId: "",
    done: false,
    ...partial,
  };
}

function party(tasks: PartyTask[], times: { serveTime?: string; arrivalTime?: string } = {}): Party {
  return {
    schema: 1,
    id: "lunch",
    name: "Lunch",
    date: "2026-06-01",
    serveTime: times.serveTime ?? "13:30",
    ...(times.arrivalTime ? { arrivalTime: times.arrivalTime } : {}),
    guests: [],
    menu: [],
    notes: "",
    tasks,
    shopping: [],
    createdAt: "",
    updatedAt: "",
  };
}

describe("party clocks", () => {
  it("treats a missing anchor as serving", () => {
    expect(taskAnchor({})).toBe("serve");
    expect(taskAnchor({ anchor: "serve" })).toBe("serve");
    expect(taskAnchor({ anchor: "arrival" })).toBe("arrival");
  });

  it("shifts only serving tasks when the serving time moves", () => {
    const next = applyServeTime(
      party(
        [
          task({ id: "canape", time: "12:00", anchor: "arrival" }),
          task({ id: "roast", time: "12:00" }),
          task({ id: "prep", dayOffset: -1, time: "" }),
        ],
        { arrivalTime: "12:00" },
      ),
      "15:00",
    );
    expect(next.serveTime).toBe("15:00");
    expect(next.tasks.find((item) => item.id === "canape")?.time).toBe("12:00");
    expect(next.tasks.find((item) => item.id === "roast")?.time).toBe("13:30");
    expect(next.tasks.find((item) => item.id === "prep")).toMatchObject({ dayOffset: -1, time: "" });
  });

  it("shifts only arrival tasks when the arrival time moves", () => {
    const next = applyArrivalTime(
      party(
        [
          task({ id: "canape", time: "12:00", anchor: "arrival" }),
          task({ id: "roast", time: "12:30" }),
        ],
        { arrivalTime: "12:00" },
      ),
      "12:30",
    );
    expect(next.arrivalTime).toBe("12:30");
    expect(next.tasks.find((item) => item.id === "canape")?.time).toBe("12:30");
    expect(next.tasks.find((item) => item.id === "roast")?.time).toBe("12:30");
  });

  it("does not shift tasks the first time arrival is set", () => {
    const next = applyArrivalTime(
      party([task({ id: "canape", time: "12:00", anchor: "arrival" }), task({ id: "roast", time: "12:00" })]),
      "12:00",
    );
    expect(next.arrivalTime).toBe("12:00");
    expect(next.tasks.map((item) => item.time)).toEqual(["12:00", "12:00"]);
  });

  it("keeps a prep-day task on that day when the clock does not wrap", () => {
    const next = applyServeTime(party([task({ id: "stock", dayOffset: -1, time: "09:00" })]), "15:00");
    expect(next.tasks[0]).toMatchObject({ dayOffset: -1, time: "10:30" });
  });

  it("moves dayOffset when a shift crosses midnight", () => {
    expect(shiftTask(task({ id: "late", time: "00:20" }), -30)).toMatchObject({ dayOffset: -1, time: "23:50" });
    expect(shiftTask(task({ id: "early", dayOffset: -1, time: "23:40" }), 30)).toMatchObject({ dayOffset: 0, time: "00:10" });
  });

  it("reads older party files that have no arrival fields", () => {
    const parsed = parseParty({
      schema: 1,
      id: "sunday",
      name: "Sunday",
      date: "2026-06-01",
      serveTime: "19:30",
      guests: [],
      menu: [],
      notes: "",
      tasks: [{ id: "roast", dayOffset: 0, time: "18:00", text: "Roast", recipeId: "roast", done: false }],
      shopping: [],
      createdAt: "",
      updatedAt: "",
    });
    expect(parsed?.arrivalTime).toBeUndefined();
    expect(parsed?.tasks[0]?.anchor).toBeUndefined();
    expect(parsed?.serveTime).toBe("19:30");
  });
});
