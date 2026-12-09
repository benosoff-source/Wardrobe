import { describe, expect, it } from "vitest";
import { savedOutfits, type SavedLook } from "./looks";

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
});
