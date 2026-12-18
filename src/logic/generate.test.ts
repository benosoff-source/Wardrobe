import { describe, expect, it } from "vitest";
import type { Item } from "../data/wardrobe";
import {
  CATEGORY_LABELS,
  generateOutfit,
  outfitsFor,
  wardrobeFor,
  type GeneratedOutfit,
  type OutfitCategory,
} from "./generate";
import {
  blocked,
  fleeceChoices,
  knitChoices,
  popsOf,
  reconcile,
  sockAllowed,
  teeChoices,
  washesOut,
  type OutfitSelection,
} from "./outfit";

const CATEGORIES: OutfitCategory[] = ["smart", "smart-casual", "casual"];
const LOUNGE = ["vuori-joggers", "uniqlo-wide-navy", "uniqlo-wide-grey"];
const CAPS = ["hat-noproblemo", "hat-orange", "hat-green", "hat-yankees"];
const WORK_ONLY = ["black-herringbone", "grey-service-works"];
const JEAN_OR_SWEAT = ["edwin-jeans", "edwin-wide-jeans", "edwin-wide-light", "uniqlo-wide-navy", "uniqlo-wide-grey", "vuori-joggers"];

function present(items: Array<Item | null>): Item[] {
  return items.filter((item): item is Item => item != null);
}

function selectionOf(outfit: GeneratedOutfit): OutfitSelection {
  return {
    trousers: outfit.trousers,
    tee: outfit.tee,
    knit: outfit.knit,
    knitSkipped: outfit.knit == null,
    fleece: outfit.fleece,
    fleeceSkipped: outfit.fleece == null,
    coat: outfit.coat,
    coatSkipped: outfit.coat == null,
    hat: outfit.hat,
    hatSkipped: outfit.hat == null,
    shoe: outfit.shoe,
    sock: outfit.sock,
    group: outfit.group,
  };
}

function expectRules(outfit: GeneratedOutfit) {
  const { trousers, tee, knit, fleece, coat, hat, shoe, sock, group } = outfit;
  const worn = present([tee, knit, fleece, coat, hat]);
  expect(teeChoices(trousers, knit, group).some((item) => item.id === tee.id), outfit.signature).toBe(true);
  if (knit) {
    expect(knitChoices(trousers, tee, group).some((item) => item.id === knit.id), knit.id).toBe(true);
    expect(washesOut(tee, knit)).toBe(false);
    expect(blocked(trousers, [tee], knit)).toBe(false);
  }
  if (fleece) {
    expect(fleeceChoices(trousers, tee, knit, group).some((item) => item.id === fleece.id), fleece.id).toBe(true);
    expect(washesOut(tee, fleece)).toBe(false);
    expect(blocked(trousers, present([tee, knit]), fleece)).toBe(false);
  }
  if (coat) expect(blocked(trousers, present([tee, knit, fleece]), coat), coat.id).toBe(false);
  if (hat) expect(blocked(trousers, present([tee, knit, fleece, coat]), hat), hat.id).toBe(false);
  expect(sockAllowed({ trousers, tee, knit, fleece, coat, hat, shoe, group }, sock), sock.id).toBe(true);
  expect(new Set(popsOf(trousers, [...worn, sock])).size).toBeLessThanOrEqual(1);
  expect(Boolean(knit || fleece || coat), outfit.signature).toBe(true);
  if (trousers.skipGreenCap) {
    expect(tee.id).not.toBe("tee-green");
    expect(hat?.id).not.toBe("hat-green");
  }
  if (trousers.noGreyJumper) expect(knit?.id).not.toBe("knit-grey");

  const next = reconcile(selectionOf(outfit));
  expect(next.trousers?.id).toBe(trousers.id);
  expect(next.tee?.id).toBe(tee.id);
  expect(next.knit?.id ?? null).toBe(knit?.id ?? null);
  expect(next.fleece?.id ?? null).toBe(fleece?.id ?? null);
  expect(next.coat?.id ?? null).toBe(coat?.id ?? null);
  expect(next.hat?.id ?? null).toBe(hat?.id ?? null);
  expect(next.shoe?.id).toBe(shoe.id);
  expect(next.sock?.id).toBe(sock.id);
}

describe("category wardrobes", () => {
  it("names the three categories in British English", () => {
    expect(CATEGORY_LABELS.smart).toBe("Smart");
    expect(CATEGORY_LABELS["smart-casual"]).toBe("Smart casual");
    expect(CATEGORY_LABELS.casual).toBe("Casual");
  });

  it("keeps loungewear, trainers, and caps out of smart", () => {
    const wardrobe = wardrobeFor("smart");
    expect(wardrobe.trousers.map((item) => item.id)).toEqual([
      "black-herringbone",
      "grey-service-works",
      "dark-green-cords",
      "banana-republic-aiden",
    ]);
    expect(wardrobe.shoes.map((item) => item.id)).toEqual(["shoes-vivos", "shoes-brisbane"]);
    expect(wardrobe.mids.map((item) => item.id)).toEqual(["jacket-navy-blazer", "jacket-navy-cpo"]);
    expect(wardrobe.mids.every((item) => item.jacket && !item.fleece)).toBe(true);
    expect(wardrobe.coats.map((item) => item.id)).toEqual(["coat-reiss", "coat-navy-mac", "coat-barbour"]);
    expect(wardrobe.hats).toEqual([]);
    expect(wardrobe.knits.every((item) => !item.pop)).toBe(true);
    expect(wardrobe.knits.some((item) => item.id === "knit-blue-melange-cardigan")).toBe(false);
  });

  it("uses relaxed trousers and jackets for smart casual, without sweats or caps", () => {
    const wardrobe = wardrobeFor("smart-casual");
    expect(wardrobe.trousers.map((item) => item.id)).toEqual([
      "banana-republic-aiden",
      "dark-green-cords",
      "uniqlo-jersey-barrel-olive",
      "uniqlo-pleated-barrel-brown",
      "uniqlo-barrel-natural",
      "uniqlo-pleated-wide-grey",
      "edwin-jeans",
      "edwin-wide-jeans",
    ]);
    for (const id of LOUNGE) expect(wardrobe.trousers.map((item) => item.id)).not.toContain(id);
    expect(wardrobe.shoes.map((item) => item.id)).toEqual(["shoes-brisbane", "shoes-boots", "shoes-vivos"]);
    expect(wardrobe.shoes.some((item) => item.id === "shoes-galaxy")).toBe(false);
    expect(wardrobe.hats.map((item) => item.id)).toEqual(["hat-black-beanie", "hat-offwhite"]);
    for (const id of CAPS) expect(wardrobe.hats.map((item) => item.id)).not.toContain(id);
    expect(wardrobe.mids.some((item) => item.id === "jacket-navy-blazer")).toBe(true);
    expect(wardrobe.mids.some((item) => item.fleece && item.id !== "fleece-burgundy-boucle")).toBe(false);
  });

  it("gives casual the sweats, jeans, fleeces, caps, and trainers", () => {
    const wardrobe = wardrobeFor("casual");
    for (const id of JEAN_OR_SWEAT) expect(wardrobe.trousers.map((item) => item.id)).toContain(id);
    for (const id of WORK_ONLY) expect(wardrobe.trousers.map((item) => item.id)).not.toContain(id);
    expect(wardrobe.shoes.map((item) => item.id)).toEqual(["shoes-galaxy", "shoes-boots", "shoes-vivos"]);
    expect(wardrobe.mids.some((item) => item.fleece)).toBe(true);
    expect(wardrobe.mids.some((item) => item.id === "jacket-light-blue-denim")).toBe(true);
    expect(wardrobe.mids.some((item) => item.id === "jacket-navy-blazer")).toBe(false);
    for (const id of CAPS) expect(wardrobe.hats.map((item) => item.id)).toContain(id);
    expect(wardrobe.coats.some((item) => item.id === "coat-navy-mac")).toBe(false);
  });
});

describe("generated outfits", () => {
  it("makes a varied, rule-safe outfit for every category", () => {
    for (const category of CATEGORIES) {
      const outfits = outfitsFor(category);
      expect(outfits.length, category).toBeGreaterThanOrEqual(8);
      const signatures = outfits.map((outfit) => outfit.signature);
      expect(new Set(signatures).size, category).toBe(signatures.length);
      const trousers = new Set(outfits.map((outfit) => outfit.trousers.id));
      const shoes = new Set(outfits.map((outfit) => outfit.shoe.id));
      expect(trousers.size, category).toBeGreaterThanOrEqual(3);
      expect(shoes.size, category).toBeGreaterThanOrEqual(2);
      for (let index = 0; index < outfits.length; index += 1) {
        const outfit = outfits[index];
        expect(outfit?.category).toBe(category);
        expect(generateOutfit(category, { salt: index }).signature).toBe(outfit?.signature);
        if (index > 0) expect(outfit?.signature).not.toBe(outfits[index - 1]?.signature);
        if (outfit) expectRules(outfit);
      }
    }
  }, 20000);

  it("does not repeat the outfit just shown", () => {
    for (const category of CATEGORIES) {
      const first = generateOutfit(category, { salt: 0 });
      const again = generateOutfit(category, { salt: 0, avoid: [first.signature] });
      const next = generateOutfit(category, { salt: 1, avoid: [first.signature] });
      expect(again.signature).not.toBe(first.signature);
      expect(next.signature).not.toBe(first.signature);
      expect(generateOutfit(category, { salt: 4 }).signature).toBe(generateOutfit(category, { salt: 4 }).signature);
    }
  }, 20000);

  it("dresses smart in smarter trousers, a jacket or coat, and loafers or Vivos", () => {
    const outfits = outfitsFor("smart");
    expect(outfits.some((outfit) => outfit.shoe.id === "shoes-brisbane")).toBe(true);
    expect(outfits.some((outfit) => outfit.shoe.id === "shoes-vivos")).toBe(true);
    expect(outfits.some((outfit) => outfit.fleece?.id === "jacket-navy-blazer")).toBe(true);
    expect(outfits.some((outfit) => outfit.coat != null)).toBe(true);
    for (const outfit of outfits) {
      expect(outfit.group).toBe("work");
      expect(LOUNGE).not.toContain(outfit.trousers.id);
      expect(outfit.trousers.lounge).toBeFalsy();
      expect(outfit.trousers.id.startsWith("edwin-")).toBe(false);
      expect(["shoes-vivos", "shoes-brisbane"]).toContain(outfit.shoe.id);
      expect(outfit.fleece?.fleece).toBeFalsy();
      expect(outfit.hat).toBeNull();
      expect(Boolean(outfit.fleece || outfit.coat)).toBe(true);
      expect(outfit.knit?.pop).toBeUndefined();
    }
  }, 20000);

  it("keeps smart casual relaxed, and clear of loungewear, trainers, and caps", () => {
    const outfits = outfitsFor("smart-casual");
    expect(outfits.some((outfit) => outfit.shoe.id === "shoes-brisbane" || outfit.shoe.id === "shoes-boots")).toBe(true);
    expect(outfits[0]?.hat ?? null).toBeNull();
    for (const outfit of outfits) {
      expect(outfit.group).toBe("off-duty");
      expect(LOUNGE).not.toContain(outfit.trousers.id);
      expect(WORK_ONLY).not.toContain(outfit.trousers.id);
      expect(outfit.shoe.id).not.toBe("shoes-galaxy");
      expect(CAPS).not.toContain(outfit.hat?.id);
      if (outfit.fleece?.fleece) expect(outfit.fleece.id).toBe("fleece-burgundy-boucle");
    }
  }, 20000);

  it("builds casual from sweats or jeans, with trainers, fleece, and a cap in the mix", () => {
    const outfits = outfitsFor("casual");
    expect(JEAN_OR_SWEAT).toContain(outfits[0]?.trousers.id);
    expect(["shoes-galaxy", "shoes-boots"]).toContain(outfits[0]?.shoe.id);
    expect(outfits.some((outfit) => outfit.shoe.id === "shoes-galaxy")).toBe(true);
    expect(outfits.some((outfit) => outfit.hat != null && CAPS.includes(outfit.hat.id))).toBe(true);
    expect(outfits.some((outfit) => outfit.fleece?.fleece || outfit.fleece?.id === "jacket-light-blue-denim")).toBe(true);
    expect(outfits.some((outfit) => JEAN_OR_SWEAT.includes(outfit.trousers.id))).toBe(true);
    for (const outfit of outfits) {
      expect(outfit.group).toBe("off-duty");
      expect(WORK_ONLY).not.toContain(outfit.trousers.id);
      expect(outfit.shoe.id).not.toBe("shoes-brisbane");
      expect(outfit.fleece?.id).not.toBe("jacket-navy-blazer");
      expect(outfit.coat?.id).not.toBe("coat-navy-mac");
    }
  }, 20000);
});
