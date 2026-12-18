import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { COATS, FLEECES, HATS, JACKETS, KNITS, SHOES, SOCKS, TEES, TROUSERS } from "../data/wardrobe";
import { Swatch } from "./Swatch";
import { GARMENT_KINDS, garmentKind, type GarmentKind } from "./garment";

const all = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...JACKETS, ...COATS, ...HATS, ...SHOES, ...SOCKS];

const expected: Record<string, GarmentKind> = {
  "black-herringbone": "trousers",
  "grey-service-works": "trousers",
  "dark-green-cords": "trousers",
  "banana-republic-aiden": "trousers",
  "edwin-jeans": "jeans",
  "edwin-wide-jeans": "jeans-wide",
  "edwin-wide-light": "jeans-wide",
  "uniqlo-barrel-natural": "barrel",
  "knit-uniqlo-skipper-navy": "polo",
  "tee-uniqlo-oxford-blue": "shirt",
  "tee-uniqlo-oxford-stripe": "shirt",
  "tee-uniqlo-flannel-check": "shirt",
  "uniqlo-wide-navy": "sweats",
  "uniqlo-jersey-barrel-olive": "barrel",
  "uniqlo-pleated-barrel-brown": "barrel",
  "uniqlo-wide-grey": "sweats",
  "uniqlo-pleated-wide-grey": "trousers-wide",
  "vuori-joggers": "joggers",
  "tee-black": "tee",
  "knit-grey": "jumper",
  "knit-cream-cable": "roll-neck",
  "knit-black-cardigan": "cardigan",
  "knit-blue-melange-cardigan": "zip",
  "knit-oatmeal": "overshirt",
  "fleece-columbia": "fleece",
  "fleece-burgundy-boucle": "overshirt",
  "fleece-gold-fatigue": "overshirt",
  "jacket-navy-blazer": "blazer",
  "jacket-light-blue-denim": "denim-jacket",
  "jacket-blouson": "bomber",
  "jacket-navy-chore": "overshirt",
  "coat-reiss": "overcoat",
  "coat-sheepskin": "bomber",
  "coat-barbour": "coat",
  "hat-black-beanie": "beanie",
  "hat-orange": "cap",
  "shoes-galaxy": "trainers",
  "shoes-boots": "boots",
  "shoes-brisbane": "loafers",
  "shoes-vivos": "trainers",
  "sock-americano": "sock",
};

describe("garment drawings", () => {
  it("gives every wardrobe item a template", () => {
    const missing = all.filter((item) => garmentKind(item) == null).map((item) => item.id);
    expect(missing).toEqual([]);
    for (const kind of new Set(all.map((item) => garmentKind(item)))) {
      expect(GARMENT_KINDS).toContain(kind);
    }
  });

  it("keeps the known silhouettes", () => {
    for (const [id, kind] of Object.entries(expected)) {
      const item = all.find((entry) => entry.id === id);
      expect(garmentKind(item!), id).toBe(kind);
    }
  });

  it("paints the wardrobe colour inside the studio drawing", () => {
    const gold = all.find((item) => item.id === "fleece-gold-fatigue")!;
    const light = all.find((item) => item.id === "edwin-wide-light")!;
    for (const item of [gold, light, all[0]!]) {
      const html = renderToStaticMarkup(<Swatch item={item} labeled />);
      expect(html, item.id).toContain(`fill="${item.color}"`);
      expect(html, item.id).toContain('fill="#f4f1ec"');
      expect(html, item.id).toContain(`data-garment="${garmentKind(item)}"`);
      expect(html, item.id).not.toContain("clipPath");
      expect(html, item.id).not.toMatch(/background-color/i);
    }
  });
});
