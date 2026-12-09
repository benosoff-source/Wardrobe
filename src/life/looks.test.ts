import { describe, expect, it } from "vitest";
import { clearScheduledDay, parseLooks, savedOutfits, scheduleLook, type SavedLook } from "./looks";

function look(partial: Partial<SavedLook> & Pick<SavedLook, "id" | "kind">): SavedLook {
  return {
    name: partial.id,
    date: null,
    profile: "ben",
    group: "work",
    trouserId: null,
    teeId: null,
    knitId: null,
    knitSkipped: true,
    fleeceId: null,
    fleeceSkipped: true,
    coatId: null,
    coatSkipped: true,
    hatId: null,
    hatSkipped: true,
    shoeId: null,
    sockId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("saved outfits", () => {
  it("keeps dated looks in the same list, with their dates", () => {
    const friday = look({ id: "friday", kind: "dated", name: "Friday", date: "2026-12-11", updatedAt: "2026-02-01T00:00:00.000Z" });
    const saved = savedOutfits(
      [
        look({ id: "older", kind: "kept", name: "Office", updatedAt: "2026-01-02T00:00:00.000Z" }),
        look({ id: "newer", kind: "kept", name: "Weekend", updatedAt: "2026-03-01T00:00:00.000Z" }),
        friday,
        look({ id: "grace", kind: "dated", name: "Grace", date: "2026-12-12", profile: "grace" }),
      ],
      "ben",
    );
    expect(saved.map((item) => item.id)).toEqual(["newer", "friday", "older"]);
    expect(saved.find((item) => item.id === "friday")?.date).toBe("2026-12-11");
    expect(saved.find((item) => item.id === "friday")?.kind).toBe("dated");
  });

  it("reads an older looks file without dropping outfits, clothes, or a scheduled day", () => {
    const office = {
      id: "office",
      name: "Office",
      kind: "dated",
      date: "2026-12-01",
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
      note: "from the old file",
    };
    const weekend = { ...office, id: "weekend", name: "Weekend", kind: "kept", date: null, note: "kept as well" };
    const parsed = parseLooks(JSON.stringify({ schema: 1, updatedAt: office.updatedAt, looks: [office, weekend] }));
    expect(parsed.looks).toHaveLength(2);
    expect(parsed.looks[0]).toMatchObject({
      id: "office",
      date: "2026-12-01",
      kind: "dated",
      trouserId: "black-herringbone",
      sockId: "sock-navy",
      note: "from the old file",
    });
    expect(parsed.looks[1]).toMatchObject({ id: "weekend", date: null, kind: "kept", teeId: "tee-black" });

    const scheduled = scheduleLook(parsed.looks[1], "2026-12-18", "2026-12-09T12:00:00.000Z");
    expect(scheduled).toMatchObject({
      id: "weekend",
      name: "Weekend",
      kind: "dated",
      date: "2026-12-18",
      trouserId: "black-herringbone",
      shoeId: "shoes-vivos",
      note: "kept as well",
      updatedAt: "2026-12-09T12:00:00.000Z",
    });

    const cleared = clearScheduledDay(parsed.looks[0], "2026-12-09T12:00:00.000Z");
    expect(cleared).toMatchObject({
      id: "office",
      kind: "kept",
      date: null,
      trouserId: "black-herringbone",
      sockId: "sock-navy",
      note: "from the old file",
    });
  });
});
