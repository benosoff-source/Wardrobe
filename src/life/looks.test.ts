import { describe, expect, it } from "vitest";
import { outfitGroups, type SavedLook } from "./looks";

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

describe("outfit groups", () => {
  it("keeps saved outfits and dated outfits in separate groups", () => {
    const groups = outfitGroups(
      [
        look({ id: "older", kind: "kept", name: "Office", updatedAt: "2026-02-01T00:00:00.000Z" }),
        look({ id: "newer", kind: "kept", name: "Weekend", updatedAt: "2026-03-01T00:00:00.000Z" }),
        look({ id: "later", kind: "dated", name: "Friday", date: "2026-12-11" }),
        look({ id: "sooner", kind: "dated", name: "Thursday", date: "2026-12-10" }),
        look({ id: "undated", kind: "dated", name: "Sometime", date: null }),
        look({ id: "grace", kind: "kept", name: "Grace", profile: "grace" }),
      ],
      "ben",
    );
    expect(groups.saved.map((item) => item.id)).toEqual(["newer", "older"]);
    expect(groups.scheduled.map((item) => item.id)).toEqual(["sooner", "later", "undated"]);
  });
});
