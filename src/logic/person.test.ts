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
    expect(torsoPath(188, 0).startsWith("M 40 128")).toBe(true);
    expect(torsoPath(188, bodyInset("narrow")).startsWith("M 54 128")).toBe(true);
    expect(torsoPath(188, bodyInset("narrow"))).not.toBe(torsoPath(188, 0));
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
