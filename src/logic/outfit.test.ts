import { describe, expect, it } from "vitest";
import {
  COATS,
  FLEECES,
  HATS,
  KNITS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  type Item,
  type PairGroup,
  type Trouser,
} from "../data/wardrobe";
import {
  coatChoices,
  fleeceChoices,
  hatChoices,
  knitChoices,
  popsOf,
  reconcile,
  shoeChoices,
  skippedLine,
  sockChoices,
  trouserShape,
  sockDisplayName,
  sockGroups,
  teeChoices,
  trouserChoices,
  trousersFor,
  type OutfitSelection,
  type Worn,
} from "./outfit";

const all = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...COATS, ...HATS, ...SHOES, ...SOCKS];

function layers(trousers: Trouser, tee: Item | null): Item[] {
  return knitChoices(trousers, tee);
}

describe("wardrobe data", () => {
  it("keeps every id unique", () => {
    const ids = all.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lists the audited socks and nothing that was only a guess", () => {
    expect(SOCKS).toHaveLength(20);
    const ids = SOCKS.map((sock) => sock.id);
    for (const gone of ["sock-argyle", "sock-white-sports", "sock-red", "sock-grey", "sock-black-ms"]) {
      expect(ids).not.toContain(gone);
    }
    expect(SOCKS.filter((sock) => sock.arriving)).toHaveLength(7);
    expect(SOCKS.find((sock) => sock.id === "sock-orange")?.note).toBe("Two pairs");
    expect(SOCKS.find((sock) => sock.id === "sock-ms-navy-triangle")?.pop).toBeUndefined();
    expect(SOCKS.find((sock) => sock.id === "sock-ps-blue-red")?.pop).toBe("red");
    expect(SOCKS.find((sock) => sock.id === "sock-ps-teal")?.pop).toBe("teal");
    expect(SOCKS.every((sock) => sock.thickness === "thin" || sock.thickness === "regular" || sock.thickness === "thick")).toBe(
      true,
    );
  });
});

describe("outfit steps never come up empty", () => {
  it("offers a real choice for every valid path", () => {
    for (const group of ["work", "off-duty"] as PairGroup[]) {
      const pairs = trousersFor(group);
      expect(pairs.length).toBeGreaterThan(0);
      for (const trousers of pairs) {
        const tees = teeChoices(trousers, null);
        expect(tees.length, trousers.id).toBeGreaterThan(0);
        expect(layers(trousers, null).length, trousers.id).toBeGreaterThan(0);
        expect(coatChoices(trousers).length).toBeGreaterThan(0);
        expect(shoeChoices(trousers).length).toBeGreaterThan(0);
        for (const tee of tees) {
          const tops = layers(trousers, tee);
          expect(tops.length, `${trousers.id} ${tee.id}`).toBeGreaterThan(0);
          for (const knit of tops) {
            const fleeces = fleeceChoices(trousers, tee, knit, group);
            expect(fleeces.length, `${trousers.id} ${tee.id} ${knit.id}`).toBeGreaterThan(0);
            for (const fleece of [null, ...fleeces]) {
              const hats = hatChoices(trousers, tee, knit, fleece);
              expect(hats.length, `${trousers.id} ${tee.id} ${knit.id}`).toBeGreaterThan(0);
              for (const hat of hats) {
                for (const shoe of shoeChoices(trousers)) {
                  const socks = sockChoices({ trousers, tee, knit, fleece, hat, shoe, group });
                  expect(socks.length, `${trousers.id} ${tee.id} ${knit.id} ${hat.id} ${shoe.id}`).toBeGreaterThan(0);
                  for (const sock of socks) {
                    const pops = popsOf(trousers, [tee, knit, fleece, hat, sock]);
                    expect(pops.length, `${trousers.id} ${tee.id} ${knit.id} ${hat.id} ${sock.id}`).toBeLessThanOrEqual(1);
                  }
                }
              }
            }
          }
        }
      }
    }
  });
});

describe("colour rules", () => {
  const herringbone = TROUSERS[0];
  const grey = TROUSERS[1];
  const cords = TROUSERS[2];
  const edwin = TROUSERS.find((item) => item.id === "edwin-jeans")!;
  const navy = TROUSERS.find((item) => item.id === "uniqlo-wide-navy")!;

  it("keeps herringbone and grey at work, and the green cords in both", () => {
    expect(trousersFor("work").map((item) => item.id)).toEqual([
      "black-herringbone",
      "grey-service-works",
      "dark-green-cords",
      "uniqlo-pleated-barrel-brown",
    ]);
    const off = trousersFor("off-duty").map((item) => item.id);
    expect(off).not.toContain("black-herringbone");
    expect(off).not.toContain("grey-service-works");
    expect(off).not.toContain("green-wide-legs");
    expect(TROUSERS.some((item) => item.id === "green-wide-legs" || item.name === "Green wide-legs")).toBe(false);
    expect(off).toContain("dark-green-cords");
    expect(off).toContain("uniqlo-jersey-barrel-olive");
    expect(off).toContain("uniqlo-pleated-barrel-brown");
    expect(off.filter((id) => id.startsWith("uniqlo-wide"))).toEqual(["uniqlo-wide-navy", "uniqlo-wide-grey"]);
    expect(TROUSERS.find((item) => item.id === "uniqlo-wide-navy")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-pleated-barrel-brown")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-wide-grey")?.arriving).toBe(true);
  });

  it("leads with the grey wool jumper wherever it is not grey on grey", () => {
    for (const trousers of TROUSERS) {
      const knits = knitChoices(trousers, null);
      if (trousers.noGreyJumper) expect(knits.some((item) => item.id === "knit-grey")).toBe(false);
      else expect(knits[0]?.id).toBe("knit-grey");
    }
  });

  it("puts darker tees first at work", () => {
    const tees = teeChoices(herringbone, null).map((item) => item.id);
    expect(tees.indexOf("tee-black")).toBeLessThan(tees.indexOf("tee-white"));
    expect(tees.indexOf("tee-black")).toBeLessThan(tees.indexOf("tee-cream"));
  });

  it("offers orange and the Yankees cap with green cords, and not teal or the green cap", () => {
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    const grey = KNITS.find((item) => item.id === "knit-grey")!;
    expect(blue.pop).toBeUndefined();
    const hats = hatChoices(cords, blue, grey);
    const ids = hats.map((item) => item.id);
    expect(ids).toContain("hat-orange");
    expect(ids).toContain("hat-yankees");
    expect(ids).not.toContain("hat-teal");
    expect(ids).not.toContain("hat-green");
    expect(ids.indexOf("hat-orange")).toBeLessThan(ids.indexOf("hat-black-beanie"));
    expect(ids.indexOf("hat-yankees")).toBeLessThan(ids.indexOf("hat-black-beanie"));
    expect(ids.indexOf("hat-orange")).toBeLessThan(ids.indexOf("hat-yankees"));
    const olive = TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")!;
    const oliveHats = hatChoices(olive, blue, grey).map((item) => item.id);
    expect(oliveHats).not.toContain("hat-green");
    expect(oliveHats).not.toContain("hat-teal");
    expect(oliveHats.indexOf("hat-orange")).toBeLessThan(oliveHats.indexOf("hat-black-beanie"));
  });

  it("does not stack pops", () => {
    expect(KNITS.some((item) => item.id === "knit-yellow")).toBe(false);
    expect(KNITS.some((item) => item.id === "knit-mustard")).toBe(true);
    const yellow = KNITS.find((item) => item.id === "knit-passenger")!;
    const hats = hatChoices(herringbone, TEES[0], yellow).map((item) => item.id);
    expect(hats).not.toContain("hat-orange");
    expect(hats).not.toContain("hat-yankees");
    expect(HATS.some((item) => item.id === "hat-yankees-beige")).toBe(false);
    expect(HATS.find((item) => item.id === "hat-yankees")?.name).toBe("Yankees cap");
    expect(hats).not.toContain("hat-green");
    expect(hats).not.toContain("hat-teal");
    expect(teeChoices(cords, null).some((item) => item.id === "tee-green")).toBe(false);
    expect(TROUSERS.some((item) => item.id === "olive-barrel-legs" || item.id === "dark-brown-barrel-legs")).toBe(false);
  });

  it("suggests Matcha with the green cords and not beside another pop", () => {
    const withCords = sockChoices({
      trousers: cords,
      tee: TEES[0],
      knit: KNITS[0],
      hat: HATS[0],
      shoe: SHOES[3],
      group: "work",
    }).map((sock) => sock.id);
    expect(withCords).toContain("sock-matcha");
    expect(withCords).not.toContain("sock-orange");
    expect(withCords).not.toContain("sock-mint");

    const orange = KNITS.find((item) => item.id === "knit-orange")!;
    const besideOrange = sockChoices({
      trousers: herringbone,
      tee: TEES[0],
      knit: orange,
      hat: HATS[0],
      shoe: SHOES[0],
      group: "off-duty",
    }).map((sock) => sock.id);
    expect(besideOrange).not.toContain("sock-matcha");
    expect(besideOrange).not.toContain("sock-orange");
  });

  it("keeps work socks dark, with Earl Grey for the grey trousers", () => {
    const work = sockChoices({
      trousers: herringbone,
      tee: TEES[0],
      knit: KNITS[0],
      hat: HATS[0],
      shoe: SHOES[0],
      group: "work",
    }).map((sock) => sock.id);
    expect(work).not.toContain("sock-milk");
    expect(work).not.toContain("sock-vanilla");
    expect(work).not.toContain("sock-orange");
    expect(work).toContain("sock-americano");
    expect(work).toContain("sock-ms-thick-black");
    expect(work).toContain("sock-navy");

    const greySocks = sockChoices({
      trousers: grey,
      tee: TEES[0],
      knit: KNITS[1],
      hat: HATS[0],
      shoe: SHOES[0],
      group: "work",
    }).map((sock) => sock.id);
    expect(greySocks).toContain("sock-earl-grey");
  });

  it("leads the white trainers with Milk and Vanilla", () => {
    const socks = sockChoices({
      trousers: edwin,
      tee: null,
      knit: null,
      hat: null,
      shoe: SHOES[2],
      group: "off-duty",
    });
    expect(socks.slice(0, 2).map((sock) => sock.id).sort()).toEqual(["sock-milk", "sock-vanilla"]);
  });

  it("puts Mocha and a fine rib ahead of Milk with the loafers", () => {
    const socks = sockChoices({
      trousers: edwin,
      tee: null,
      knit: null,
      hat: null,
      shoe: SHOES[3],
      group: "off-duty",
    });
    const ids = socks.map((sock) => sock.id);
    expect(ids.indexOf("sock-mocha")).toBeLessThan(ids.indexOf("sock-milk"));
    expect(ids.indexOf("sock-navy")).toBeLessThan(ids.indexOf("sock-milk"));
  });

  it("treats red socks and the Yankees logo as the same pop", () => {
    const yankees = HATS.find((item) => item.id === "hat-yankees")!;
    const ids = sockChoices({
      trousers: navy,
      tee: TEES[0],
      knit: KNITS[0],
      hat: yankees,
      shoe: SHOES[3],
      group: "off-duty",
    }).map((sock) => sock.id);
    expect(ids).not.toContain("sock-ps-blue-red");
    expect(ids).not.toContain("sock-burgundy-blue");
    expect(ids).not.toContain("sock-rust-red");
    expect(ids).toContain("sock-navy");
  });

  it("marks only the Reiss as long, and still offers it with the joggers", () => {
    expect(COATS.find((coat) => coat.id === "coat-reiss")?.length).toBe("long");
    expect(COATS.map((coat) => coat.id)).not.toContain("coat-blouson");
    expect(COATS.filter((coat) => coat.id !== "coat-reiss").every((coat) => coat.length === "waist")).toBe(true);
    expect(fleeceChoices(herringbone, null, null).some((item) => item.id === "jacket-blouson")).toBe(true);
    const vuori = TROUSERS.find((item) => item.id === "vuori-joggers")!;
    const jumper = KNITS.find((item) => item.id === "knit-grey")!;
    const coats = coatChoices(vuori, { knit: jumper, group: "off-duty" });
    const reiss = coats.findIndex((coat) => coat.id === "coat-reiss");
    const barbour = coats.findIndex((coat) => coat.id === "coat-barbour");
    expect(reiss).toBeGreaterThanOrEqual(0);
    expect(reiss).toBeLessThan(barbour);
  });

  it("wears a fleece over a jumper, and not as a second pop", () => {
    const grey = KNITS.find((item) => item.id === "knit-grey")!;
    const orange = KNITS.find((item) => item.id === "knit-orange")!;
    const overGrey = fleeceChoices(herringbone, TEES[0], grey).map((item) => item.id);
    expect(overGrey).toContain("fleece-rust");
    expect(overGrey).toContain("fleece-columbia");
    expect(fleeceChoices(herringbone, TEES[0], orange).map((item) => item.id)).not.toContain("fleece-rust");
    const rust = FLEECES.find((item) => item.id === "fleece-rust")!;
    expect(hatChoices(herringbone, TEES[0], grey, rust).every((item) => !item.pop)).toBe(true);
  });

  it("keeps a later knit when the tee changes, and drops a pop fleece that no longer fits", () => {
    const base: OutfitSelection = {
      trousers: herringbone,
      tee: TEES[0],
      knit: KNITS.find((item) => item.id === "knit-grey") ?? null,
      knitSkipped: false,
      fleece: FLEECES.find((item) => item.id === "fleece-rust") ?? null,
      fleeceSkipped: false,
      coat: COATS[0],
      coatSkipped: false,
      hat: HATS[0],
      hatSkipped: false,
      shoe: SHOES[0],
      sock: SOCKS.find((item) => item.id === "sock-americano") ?? null,
      group: "work",
    };
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    const kept = reconcile({ ...base, tee: blue });
    expect(kept.knit?.id).toBe("knit-grey");
    expect(kept.fleece?.id).toBe("fleece-rust");
    expect(kept.coat?.id).toBe("coat-barbour");
    const green = TEES.find((item) => item.id === "tee-green")!;
    const covered = reconcile({ ...base, tee: green });
    expect(covered.knit?.id).toBe("knit-grey");
    expect(covered.fleece?.id).toBe("fleece-rust");
    const dropped = reconcile({ ...base, tee: green, knit: null, knitSkipped: true });
    expect(dropped.fleece).toBeNull();
    expect(dropped.hat?.id).toBe("hat-black-beanie");
  });

  it("still offers hats and socks with no knit and no hat", () => {
    for (const trousers of TROUSERS) {
      const tee = teeChoices(trousers, null)[0];
      expect(tee).toBeTruthy();
      expect(hatChoices(trousers, tee, null).length).toBeGreaterThan(0);
      expect(coatChoices(trousers).length).toBeGreaterThan(0);
      for (const shoe of shoeChoices(trousers)) {
        const socks = sockChoices({ trousers, tee, knit: null, hat: null, shoe, group: trousers.group });
        expect(socks.length, `${trousers.id} ${shoe.id}`).toBeGreaterThan(0);
      }
    }
  });

  it("names a plain navy sock as more than the colour", () => {
    const navy = SOCKS.find((sock) => sock.id === "sock-navy")!;
    expect(navy.name).toBe("Navy M&S");
    expect(sockDisplayName(navy)).toBe("Navy M&S");
    expect(sockDisplayName(SOCKS.find((sock) => sock.id === "sock-turquoise")!)).toBe("Turquoise");
    expect(sockDisplayName(SOCKS.find((sock) => sock.id === "sock-orange")!)).toBe("Orange");
    expect(trouserShape(TROUSERS.find((item) => item.id === "uniqlo-wide-navy")!)).toBe("wide");
    expect(trouserShape(TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")!)).toBe("barrel");
    expect(trouserShape(TROUSERS.find((item) => item.id === "vuori-joggers")!)).toBe("jogger");
    expect(trouserShape(TROUSERS.find((item) => item.id === "edwin-jeans")!)).toBe("slim");
    expect(skippedLine(["No knit", "No coat"])).toBe("No knit. No coat.");
  });

  it("offers plain dark green M&S socks as an everyday neutral", () => {
    const green = SOCKS.find((sock) => sock.id === "sock-ms-dark-green");
    expect(green?.name).toBe("M&S dark green");
    expect(green?.color.toLowerCase()).toBe("#2f4a35");
    expect(green?.pop).toBeUndefined();
    expect(green?.thickness).toBe("regular");
    const withCords = sockGroups({
      trousers: cords,
      tee: TEES[0],
      knit: KNITS[0],
      hat: HATS[0],
      shoe: SHOES[3],
      group: "work",
    }).suggested.map((sock) => sock.id);
    expect(withCords).toContain("sock-ms-dark-green");
    const orange = KNITS.find((item) => item.id === "knit-orange")!;
    const besideOrange = sockChoices({
      trousers: herringbone,
      tee: TEES[0],
      knit: orange,
      hat: HATS[0],
      shoe: SHOES[0],
      group: "off-duty",
    }).map((sock) => sock.id);
    expect(besideOrange).toContain("sock-ms-dark-green");
  });

  it("lets a jumper be chosen before the trousers, and hides pairs that clash", () => {
    const grey = KNITS.find((item) => item.id === "knit-grey")!;
    const orange = KNITS.find((item) => item.id === "knit-orange")!;
    const blank: Worn = {
      trousers: null,
      tee: null,
      knit: null,
      fleece: null,
      coat: null,
      hat: null,
      shoe: null,
      sock: null,
      group: "work",
    };
    const kept = reconcile({ ...blank, knit: grey, knitSkipped: false, fleeceSkipped: false, coatSkipped: false, hatSkipped: false });
    expect(kept.knit?.id).toBe("knit-grey");
    const withGrey = trouserChoices("work", { ...blank, knit: grey }).map((item) => item.id);
    expect(withGrey).not.toContain("grey-service-works");
    expect(withGrey).toContain("black-herringbone");
    expect(withGrey).not.toContain("green-wide-legs");
    const withOrange = trouserChoices("work", { ...blank, knit: orange }).map((item) => item.id);
    expect(withOrange).toContain("dark-green-cords");
    expect(withOrange).toContain("black-herringbone");
    const dressed = reconcile({ ...kept, trousers: herringbone });
    expect(dressed.trousers?.id).toBe("black-herringbone");
    expect(dressed.knit?.id).toBe("knit-grey");
  });

  it("drops the Brisbane loafers for lounge pairs but still offers shoes", () => {
    const vuori = TROUSERS.find((item) => item.id === "vuori-joggers")!;
    const ids = shoeChoices(vuori).map((item) => item.id);
    expect(ids).not.toContain("shoes-brisbane");
    expect(ids.length).toBeGreaterThan(0);
  });
});
