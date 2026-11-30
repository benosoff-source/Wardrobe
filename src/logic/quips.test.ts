import { describe, expect, it } from "vitest";
import { BEN_LINE, FINALE_LINES, allQuips } from "./quips";

describe("quips", () => {
  it("keeps Ben's line verbatim and has a drawer of others", () => {
    expect(BEN_LINE).toBe("No one finds their drip without getting wet.");
    expect(FINALE_LINES).toContain(BEN_LINE);
    const more = allQuips().filter((line) => line !== BEN_LINE);
    expect(new Set(more).size).toBeGreaterThanOrEqual(25);
    expect(new Set(more).size).toBeLessThanOrEqual(48);
  });
});