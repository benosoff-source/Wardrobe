import { describe, expect, it } from "vitest";
import { HATS, KNITS, SHOES, SOCKS, TEES, TROUSERS, type Item, type Trouser } from "../data/wardrobe";
import { trouserShape } from "./outfit";
import { familyOf, liveWardrobe, lookFits, shoppingInsights, type ShopSource } from "./shop";

const shirt = /\b(shirts?|oxfords?|button-downs?|overshirts?)\b/i;

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new Error(id);
  return item;
}

describe("shopping insights", () => {
  const insights = shoppingInsights();

  it("names the gaps in the loaded wardrobe", () => {
    expect(insights.map((item) => item.id)).toEqual([
      "colour-teal",
      "trousers-camel",
      "pattern-check",
      "pattern-cable",
      "pattern-stripe",
    ]);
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

    const camel = insights.find((item) => item.id === "trousers-camel")!;
    expect(familyOf(find(HATS, "hat-yankees"))).toBe("cream");
    expect(trouserShape(camel.piece as Trouser)).toBe("slim");
    expect(camel.why).toMatch(/shoulder/);
    expect(camel.why).toMatch(/neutral base/);
    expect(camel.why).toMatch(/Yankees cap is cream/);
    expect(camel.look.hat?.id).toBe("hat-yankees");
    expect(camel.why).not.toMatch(/red accent is the Yankees|Yankees.*\bred pop\b/i);
  });

  it("ranks a cream layer below the white tee and still allows it", () => {
    const cable = insights.find((item) => item.id === "pattern-cable")!;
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
    const check = insights.find((item) => item.id === "pattern-check")!;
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
