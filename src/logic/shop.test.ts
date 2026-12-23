import { describe, expect, it } from "vitest";
import { HATS, KNITS, SHOES, SOCKS, TEES, TROUSERS, type Item, type Trouser } from "../data/wardrobe";
import { trouserShape } from "./outfit";
import { familyOf, liveWardrobe, lookFits, shoppingInsights, type ShopSource } from "./shop";
import { parseShop, reconcileShop, resolveLook, shopSignature } from "./shopList";

const shirt = /\b(shirts?|oxfords?|button-downs?|overshirts?)\b/i;

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new Error(id);
  return item;
}

describe("shopping insights", () => {
  const insights = shoppingInsights();

  it("names the gaps in the loaded wardrobe", () => {
    expect(insights.map((item) => item.id)).toEqual(["colour-teal"]);
  });

  it("keeps every sample inside the area rule, and names real clothes", () => {
    const owned = new Set([...TROUSERS, ...TEES, ...KNITS, ...SHOES, ...HATS, ...SOCKS].map((item) => item.id));
    for (const suggestion of insights) {
      expect(lookFits(suggestion.look), suggestion.id).toBe(true);
      expect(shirt.test(suggestion.title), suggestion.title).toBe(false);
      expect(suggestion.why).not.toMatch(/\b(color|gray|pants|turtleneck|favorite)\b/i);
      const worn = [suggestion.look.trousers, suggestion.look.tee, suggestion.look.knit, suggestion.look.hat, suggestion.look.shoe, suggestion.look.sock];
      for (const item of worn) {
        if (!item || item.id === suggestion.piece.id) continue;
        expect(owned.has(item.id), `${suggestion.id} ${item.id}`).toBe(true);
      }
      for (const item of [suggestion.look.trousers, suggestion.look.tee, suggestion.look.hat]) {
        if (!item || item.id === suggestion.piece.id) continue;
        expect(suggestion.why, suggestion.id).toContain(item.name);
      }
    }
  });

  it("treats the teal beanie as a colour and the Yankees cap as cream", () => {
    const teal = insights.find((item) => item.id === "colour-teal")!;
    expect(familyOf(find(HATS, "hat-teal"))).toBe("teal");
    expect(teal.why).toContain("Teal beanie");
    expect(teal.why).toMatch(/not a navy neutral/);
    expect(teal.look.knit?.id).toBe(teal.piece.id);
    expect(teal.piece.name).toMatch(/chunky roll neck/);

    const camel = shoppingInsights({
      ...liveWardrobe(),
      trousers: TROUSERS.filter((item) => item.id !== "uniqlo-barrel-natural"),
    }).find((item) => item.id === "trousers-camel")!;
    expect(familyOf(find(HATS, "hat-yankees"))).toBe("cream");
    expect(trouserShape(camel.piece as Trouser)).toBe("slim");
    expect(camel.why).toMatch(/shoulder/);
    expect(camel.why).toMatch(/neutral base/);
    expect(camel.why).toMatch(/Yankees cap is cream/);
    expect(camel.look.hat?.id).toBe("hat-yankees");
    expect(camel.why).not.toMatch(/red accent is the Yankees|Yankees.*\bred pop\b/i);
  });

  it("ranks a cream layer below the white tee and still allows it", () => {
    const withoutCable = shoppingInsights({
      ...liveWardrobe(),
      knits: KNITS.filter((item) => item.id !== "knit-cream-cable"),
    });
    const cable = withoutCable.find((item) => item.id === "pattern-cable")!;
    const cream = find(TEES, "tee-cream");
    const white = find(TEES, "tee-white");
    expect(cable.why).toContain(cream.name);
    expect(cable.why).toContain(white.name);
    expect(cable.why).toMatch(/ranks below/);
    expect(cable.why).toMatch(/small accent/);
    expect(cable.why).toMatch(/not blocked/);
    expect(cable.why).toContain("Cream Passenger fleece");
    expect(cable.look.tee?.id).not.toBe(cream.id);
    expect(
      lookFits({
        ...cable.look,
        tee: cream,
        hat: null,
        shoe: null,
        sock: null,
      }),
    ).toBe(true);
  });

  it("lets a green check keep the orange cap on the green cords", () => {
    const check = shoppingInsights({
      ...liveWardrobe(),
      tees: TEES.filter((item) => item.id !== "tee-uniqlo-flannel-check"),
    }).find((item) => item.id === "pattern-check")!;
    expect(check.piece.patterned).toBe(true);
    expect(check.why).toContain("Dark green cords");
    expect(check.why).toContain("Orange cap");
    expect(check.why).toMatch(/chunky roll neck/);
  });

  it("does not suggest a wide leg, a shirt, or a colour already owned", () => {
    for (const suggestion of insights) {
      if ("group" in suggestion.piece) {
        expect(trouserShape(suggestion.piece as Trouser)).toBe("slim");
        expect(suggestion.piece.name).not.toMatch(/wide|barrel/i);
      }
    }
    expect(insights.some((item) => item.id === "colour-orange")).toBe(false);
    expect(insights.some((item) => item.id === "colour-red")).toBe(false);
  });

  it("stops suggesting a gap once the wardrobe has it", () => {
    const source = liveWardrobe();
    const filled: ShopSource = {
      ...source,
      trousers: [
        ...source.trousers,
        {
          id: "camel-straight",
          name: "Camel straight trousers",
          color: "#C4A574",
          colorName: "Camel",
          texture: "weave",
          group: "off-duty",
          caption: "Straight.",
        },
      ],
      knits: [
        ...source.knits,
        knit("knit-teal-roll", "Teal chunky roll neck", "#1F7A7A", "Teal", "knit", "teal"),
        knit("knit-green-check", "Green check chunky roll neck", "#2F4F2F", "Green", "check", "green", true),
        knit("knit-cream-cable", "Cream cable chunky roll neck", "#EFE6D2", "Cream", "cable"),
        knit("knit-navy-stripe", "Navy stripe chunky roll neck", "#1F2A44", "Navy", "stripe", undefined, true),
      ],
    };
    expect(shoppingInsights(filled)).toEqual([]);
  });

  it("splits a wide reach from a strong match, and keeps the list line short", () => {
    const versatile = insights.filter((item) => item.group === "versatile").map((item) => item.id);
    const matches = insights.filter((item) => item.group === "match").map((item) => item.id);
    expect(versatile).toEqual(["colour-teal"]);
    expect(matches).toEqual([]);
    for (const item of insights) {
      expect(item.line.length, item.id).toBeLessThan(120);
      expect(item.line.startsWith("With "), item.id).toBe(true);
      expect(item.why.length, item.id).toBeGreaterThan(item.line.length);
    }
    for (const item of insights.filter((entry) => entry.group === "match")) {
      expect(item.look.trousers, item.id).toBeTruthy();
    }
  });

  it("keeps an ongoing list, and marks an ordered piece as on the way", () => {
    const first = reconcileShop([], liveWardrobe(), "2026-12-09T00:00:00.000Z");
    expect(first.map((item) => item.id)).toEqual(insights.map((item) => item.id));
    expect(first.every((item) => item.status === "open" && item.addedAt === "2026-12-09T00:00:00.000Z")).toBe(true);
    const again = reconcileShop(first, liveWardrobe(), "2026-12-10T00:00:00.000Z");
    expect(shopSignature(again)).toBe(shopSignature(first));
    expect(again.map((item) => item.addedAt)).toEqual(first.map((item) => item.addedAt));

    const withoutCable: ShopSource = {
      ...liveWardrobe(),
      knits: KNITS.filter((item) => item.id !== "knit-cream-cable"),
    };
    const open = reconcileShop([], withoutCable, "2026-12-09T00:00:00.000Z");
    expect(open.find((item) => item.id === "pattern-cable")?.status).toBe("open");

    const orderedKnit: Item = {
      id: "knit-ms-cable",
      name: "M&S cable roll neck",
      color: "#EFE6D2",
      colorName: "Cream",
      texture: "cable",
      arriving: true,
    };
    const ordered = reconcileShop(open, { ...withoutCable, knits: [...withoutCable.knits, orderedKnit] }, "2026-12-10T00:00:00.000Z");
    const cable = ordered.find((item) => item.id === "pattern-cable");
    expect(cable?.status).toBe("covered");
    expect(cable?.onTheWay).toBe(true);
    expect(cable?.coveredBy).toBe("M&S cable roll neck");
    expect(ordered.filter((item) => item.status === "open").map((item) => item.id)).not.toContain("pattern-cable");
    expect(shoppingInsights({ ...withoutCable, knits: [...withoutCable.knits, orderedKnit] }).map((item) => item.id)).not.toContain("pattern-cable");

    const bought = { ...orderedKnit, arriving: undefined };
    const owned = reconcileShop(open, { ...withoutCable, knits: [...withoutCable.knits, bought] }, "2026-12-10T00:00:00.000Z");
    expect(owned.find((item) => item.id === "pattern-cable")?.status).toBe("covered");
    expect(owned.find((item) => item.id === "pattern-cable")?.onTheWay).toBe(false);

    const landed = reconcileShop(open, liveWardrobe(), "2026-12-10T00:00:00.000Z");
    expect(landed.find((item) => item.id === "pattern-cable")?.status).toBe("covered");
    expect(landed.find((item) => item.id === "pattern-cable")?.onTheWay).toBe(false);
    expect(landed.find((item) => item.id === "pattern-cable")?.coveredBy).toBe("Cream cable roll neck");

    const round = parseShop(`${JSON.stringify({ schema: 1, updatedAt: "2026-12-09T00:00:00.000Z", suggestions: first }, null, 2)}\n`);
    expect(round.suggestions.map((item) => item.id)).toEqual(first.map((item) => item.id));
    expect(resolveLook(first[0])?.trousers.id).toBe(insights[0].look.trousers.id);
  });

  it("adds a new gap without forgetting when the earlier ones were added", () => {
    const edwin = find(TROUSERS, "edwin-jeans");
    const small: ShopSource = {
      trousers: [edwin],
      tees: [find(TEES, "tee-white"), find(TEES, "tee-black"), find(TEES, "tee-blue")],
      knits: [],
      mid: [],
      coats: [],
      hats: [find(HATS, "hat-yankees")],
      shoes: [find(SHOES, "shoes-vivos")],
      socks: [find(SOCKS, "sock-navy")],
    };
    const early = reconcileShop([], small, "2026-12-01T00:00:00.000Z");
    expect(early.some((item) => item.id === "colour-teal")).toBe(true);
    const later = reconcileShop(early, liveWardrobe(), "2026-12-09T00:00:00.000Z");
    expect(later.find((item) => item.id === "colour-teal")?.addedAt).toBe("2026-12-01T00:00:00.000Z");
    const opened = reconcileShop(
      later,
      { ...liveWardrobe(), trousers: TROUSERS.filter((item) => item.id !== "uniqlo-barrel-natural") },
      "2026-12-10T00:00:00.000Z",
    );
    expect(opened.find((item) => item.id === "colour-teal")?.addedAt).toBe("2026-12-01T00:00:00.000Z");
    expect(opened.find((item) => item.id === "trousers-camel")?.addedAt).toBe("2026-12-10T00:00:00.000Z");
    expect(opened.find((item) => item.id === "trousers-camel")?.status).toBe("open");
  });

  it("includes the owned cream cable roll neck, not an arriving order", () => {
    const cable = KNITS.find((item) => item.id === "knit-cream-cable");
    expect(cable?.name).toBe("Cream cable roll neck");
    expect(cable?.color).toBe(find(TEES, "tee-cream").color);
    expect(cable?.texture).toBe("cable");
    expect(cable?.arriving).toBeUndefined();
    expect(KNITS.find((item) => item.id === "knit-uniqlo-skipper-navy")?.arriving).toBeUndefined();
    expect(shoppingInsights().some((item) => item.id === "pattern-cable")).toBe(false);
    expect(SOCKS.some((item) => /sports/i.test(item.name))).toBe(false);
  });

  it("does not count the Yankees logo as the red you already own", () => {
    const edwin = find(TROUSERS, "edwin-jeans");
    const source: ShopSource = {
      trousers: [edwin],
      tees: [find(TEES, "tee-white"), find(TEES, "tee-black"), find(TEES, "tee-blue")],
      knits: [
        knit("knit-orange-roll", "Orange chunky roll neck", "#D2691E", "Orange", "knit", "orange"),
        knit("knit-rust-roll", "Rust chunky roll neck", "#B85C38", "Rust", "knit", "rust"),
        knit("knit-mustard-roll", "Mustard chunky roll neck", "#C5A035", "Mustard", "knit", "mustard"),
        knit("knit-green-roll", "Green chunky roll neck", "#2F4F2F", "Green", "knit", "green"),
        knit("knit-teal-roll", "Teal chunky roll neck", "#1F7A7A", "Teal", "knit", "teal"),
      ],
      mid: [],
      coats: [],
      hats: [find(HATS, "hat-yankees")],
      shoes: [find(SHOES, "shoes-vivos"), find(SHOES, "shoes-galaxy")],
      socks: [find(SOCKS, "sock-navy")],
    };
    const red = shoppingInsights(source).find((item) => item.id === "colour-red");
    expect(red?.title).toBe("Burgundy chunky roll neck");
    expect(red?.why).toMatch(/not in the wardrobe/);
    expect(red?.why).not.toMatch(/only in the Yankees|Yankees cap is the red/i);
    expect(lookFits(red!.look)).toBe(true);

    const covered: ShopSource = {
      ...source,
      mid: [
        {
          id: "fleece-burgundy-boucle",
          name: "Burgundy boucle overshirt",
          color: "#6B2C3E",
          colorName: "Burgundy",
          texture: "fleece",
          pop: "red",
          fleece: true,
        },
      ],
    };
    expect(shoppingInsights(covered).some((item) => item.id === "colour-red")).toBe(false);
  });
});

function knit(id: string, name: string, color: string, colorName: string, texture: Item["texture"], pop?: Item["pop"], patterned?: boolean): Item {
  return { id, name, color, colorName, texture, ...(pop ? { pop } : {}), ...(patterned ? { patterned: true } : {}) };
}
