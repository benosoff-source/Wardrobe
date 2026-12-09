import { describe, expect, it } from "vitest";
import { torsoPath } from "../components/Figure";
import {
  DEFAULT_PERSON,
  bodyInset,
  chestWidth,
  normalisePerson,
  parsePerson,
  skinHex,
} from "./person";

describe("person", () => {
  it("keeps the drawn figure as the default: light skin and broad shoulders", () => {
    expect(DEFAULT_PERSON.body).toBe("broad");
    expect(DEFAULT_PERSON.skin).toBe("light");
    expect(skinHex("light")).toBe("#d7c2ae");
    expect(bodyInset("broad")).toBe(0);
    expect(chestWidth("broad")).toBeGreaterThan(chestWidth("regular"));
    expect(chestWidth("regular")).toBeGreaterThan(chestWidth("narrow"));
    expect(torsoPath(196, 0)).toBe("M 76 99 L 91 96 Q 100 108 109 96 L 124 99 L 120 196 L 80 196 Z");
    expect(torsoPath(196, bodyInset("narrow"))).not.toBe(torsoPath(196, 0));
  });

  it("ignores unknown choices and a broken file", () => {
    expect(parsePerson("not json")).toEqual(DEFAULT_PERSON);
    expect(normalisePerson({ skin: "purple", body: "narrow", hair: "curls" })).toMatchObject({
      skin: "light",
      body: "narrow",
      hair: "curls",
      face: "round",
      glasses: "none",
    });
  });
});
