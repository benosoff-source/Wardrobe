import { describe, expect, it } from "vitest";
import {
  COATS,
  FLEECES,
  HATS,
  JACKETS,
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
  lookVibe,
  accentFamily,
  blocked,
  colourFamily,
  isPatterned,
  reconcile,
  shoeChoices,
  suggestedCoats,
  suggestedFleeces,
  suggestedHats,
  suggestedKnits,
  suggestedShoes,
  suggestedSocks,
  suggestedTees,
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
import { itemVibe } from "./vibe";

const all = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...JACKETS, ...COATS, ...HATS, ...SHOES, ...SOCKS];

function layers(trousers: Trouser, tee: Item | null): Item[] {
  return knitChoices(trousers, tee);
}

describe("wardrobe data", () => {
  it("adds the seven owned outer layers in one slot each", () => {
    const owned = [
      ["jacket-navy-blazer", "Navy textured blazer"],
      ["jacket-navy-cpo", "Navy wool shirt jacket"],
      ["fleece-burgundy-boucle", "Burgundy boucle overshirt"],
      ["coat-navy-mac", "Navy smart spring/autumn jacket"],
      ["jacket-navy-chore", "Navy chore jacket"],
      ["knit-charcoal-cardigan", "Charcoal flecked cardigan"],
      ["knit-blue-melange-cardigan", "Blue melange zip cardigan"],
    ] as const;
    for (const [id, name] of owned) {
      const item = all.find((piece) => piece.id === id);
      expect(item?.name, id).toBe(name);
      expect(item?.arriving, id).toBeUndefined();
    }
    const jacketIds = JACKETS.map((item) => item.id);
    expect(jacketIds).toEqual([
      "jacket-blouson",
      "jacket-navy-cpo",
      "jacket-navy-blazer",
      "jacket-navy-chore",
      "jacket-light-blue-denim",
    ]);
    const denim = JACKETS.find((item) => item.id === "jacket-light-blue-denim")!;
    expect(denim.name).toBe("Light blue denim jacket");
    expect(denim.colorName).toBe("Light blue");
    expect(denim.texture).toBe("denim");
    expect(denim.jacket).toBe(true);
    expect(denim.arriving).toBeUndefined();
    expect(COATS.some((item) => item.id === "jacket-light-blue-denim")).toBe(false);
    const rollNeck = KNITS.find((item) => item.id === "knit-cream-cable")!;
    expect(rollNeck.name).toBe("Cream cable roll neck");
    expect(rollNeck.color).toBe("#EFE6D2");
    expect(rollNeck.colorName).toBe("Cream");
    expect(rollNeck.texture).toBe("cable");
    expect(rollNeck.arriving).toBeUndefined();
    expect(JACKETS.every((item) => item.jacket)).toBe(true);
    expect(FLEECES.find((item) => item.id === "fleece-burgundy-boucle")?.pop).toBe("red");
    expect(FLEECES.some((item) => item.id === "knit-blue-melange-cardigan" || item.id === "fleece-blue-melange")).toBe(false);
    expect(KNITS.find((item) => item.id === "knit-blue-melange-cardigan")?.pop).toBeUndefined();
    expect(KNITS.find((item) => item.id === "knit-blue-melange-cardigan")?.fleece).toBeUndefined();
    expect(KNITS.some((item) => item.id === "knit-charcoal-cardigan")).toBe(true);
    const blazer = JACKETS.find((item) => item.id === "jacket-navy-blazer")!;
    expect(itemVibe(blazer, "off-duty")).toBe("Casual");
    expect(itemVibe(blazer, "off-duty", { trousers: TROUSERS.find((item) => item.id === "edwin-jeans") })).toBe("Casual");
    expect(itemVibe(blazer, "work", { trousers: TROUSERS[0] })).toBe("Smarter");
    expect(itemVibe(blazer, "off-duty", { shoe: SHOES.find((item) => item.id === "shoes-galaxy") })).toBe("Casual");
    expect(itemVibe(JACKETS.find((item) => item.id === "jacket-navy-chore")!, "off-duty")).toBe("Casual");

    const greyKnit = KNITS.find((item) => item.id === "knit-grey")!;
    const burgundy = FLEECES.find((item) => item.id === "fleece-burgundy-boucle")!;
    const navySweats = TROUSERS.find((item) => item.id === "uniqlo-wide-navy")!;
    const blueTee = TEES.find((item) => item.id === "tee-blue")!;
    const offered = fleeceChoices(navySweats, blueTee, greyKnit).map((item) => item.id);
    for (const id of jacketIds) expect(offered, id).toContain(id);
    expect(offered).toContain("fleece-burgundy-boucle");
    expect(offered).toContain("jacket-blouson");
    expect(offered).toContain("jacket-navy-cpo");
    expect(offered).not.toContain("knit-blue-melange-cardigan");
    const edwin = TROUSERS.find((item) => item.id === "edwin-jeans")!;
    const underCpo = coatChoices(edwin, {
      knit: greyKnit,
      fleece: JACKETS.find((item) => item.id === "jacket-navy-cpo")!,
      group: "off-duty",
    }).map((item) => item.id);
    expect(underCpo).toContain("coat-reiss");
    expect(COATS.some((item) => item.id === "jacket-navy-cpo" || item.id === "jacket-blouson")).toBe(false);
    expect(offered).toContain("jacket-navy-blazer");
    expect(offered).not.toContain("coat-navy-mac");
    expect(COATS.find((item) => item.id === "coat-navy-mac")?.length).toBe("waist");
    expect(coatChoices(edwin, { knit: greyKnit, group: "off-duty" }).some((item) => item.id === "coat-navy-mac")).toBe(true);
    const hats = hatChoices(navySweats, TEES[0], greyKnit, burgundy).map((item) => item.id);
    expect(hats).not.toContain("hat-orange");
    expect(hats).toContain("hat-yankees");
    expect(hats).toContain("hat-black-beanie");
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    expect(knitChoices(navySweats, blue).some((item) => item.id === "knit-blue-melange-cardigan")).toBe(false);
    expect(knitChoices(navySweats, TEES[0]).some((item) => item.id === "knit-blue-melange-cardigan")).toBe(true);
    expect(knitChoices(navySweats, TEES[0])[0]?.id).toBe("knit-grey");
    expect(knitChoices(navySweats, TEES[0]).some((item) => item.id === "knit-charcoal-cardigan")).toBe(true);
  });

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
    expect(SOCKS.filter((sock) => sock.arriving)).toHaveLength(0);
    for (const id of ["sock-matcha", "sock-mocha", "sock-latte", "sock-vanilla", "sock-earl-grey", "sock-americano", "sock-milk"]) {
      expect(SOCKS.find((sock) => sock.id === id)?.arriving, id).toBeUndefined();
    }
    expect(SHOES.find((item) => item.id === "shoes-galaxy")?.arriving).toBeUndefined();
    expect(SHOES.find((item) => item.id === "shoes-brisbane")?.arriving).toBeUndefined();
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
                }
              }
            }
          }
        }
      }
    }
  }, 90000);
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
      "banana-republic-aiden",
      "edwin-jeans",
      "edwin-wide-jeans",
    ]);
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
    const workOrder = trouserChoices("work", blank).map((item) => item.id);
    expect(workOrder.at(-1)).toBe("edwin-wide-jeans");
    expect(workOrder.indexOf("edwin-jeans")).toBeLessThan(workOrder.indexOf("edwin-wide-jeans"));
    expect(workOrder.indexOf("black-herringbone")).toBeLessThan(workOrder.indexOf("edwin-jeans"));
    expect(workOrder).not.toContain("uniqlo-pleated-barrel-brown");
    const off = trousersFor("off-duty").map((item) => item.id);
    expect(off).not.toContain("black-herringbone");
    expect(off).not.toContain("grey-service-works");
    expect(off).not.toContain("green-wide-legs");
    expect(TROUSERS.some((item) => item.id === "green-wide-legs" || item.name === "Green wide-legs")).toBe(false);
    expect(off).toContain("dark-green-cords");
    expect(off).toContain("banana-republic-aiden");
    expect(off).toContain("uniqlo-jersey-barrel-olive");
    expect(off).toContain("uniqlo-pleated-barrel-brown");
    expect(off).toContain("edwin-jeans");
    expect(off).toContain("edwin-wide-jeans");
    expect(TROUSERS.find((item) => item.id === "edwin-jeans")?.name).toBe("Edwin fitted jeans");
    expect(TROUSERS.find((item) => item.id === "edwin-wide-jeans")?.name).toBe("Edwin wide jeans");
    expect(TROUSERS.find((item) => item.id === "edwin-wide-jeans")?.color).toBe("#1F2A44");
    expect(TROUSERS.find((item) => item.id === "edwin-wide-jeans")?.colorName).toBe("Dark blue");
    expect(TROUSERS.find((item) => item.id === "edwin-wide-jeans")?.arriving).toBeUndefined();
    const light = TROUSERS.find((item) => item.id === "edwin-wide-light");
    expect(light?.name).toBe("Edwin wide light jeans");
    expect(light?.color).toBe("#8FB4D4");
    expect(light?.colorName).toBe("Light blue");
    expect(light?.caption).toBe("Blue Light Used. Wide leg. Off duty.");
    expect(light?.arriving).toBeUndefined();
    expect(light?.alsoWork).toBeUndefined();
    const natural = TROUSERS.find((item) => item.id === "uniqlo-barrel-natural");
    expect(natural?.name).toBe("Uniqlo natural barrel-legs");
    expect(natural?.color).toBe("#E6D5B8");
    expect(natural?.colorName).toBe("Stone");
    expect(natural?.caption).toBe("Natural. Barrel leg. Off duty, smart casual.");
    expect(natural?.arriving).toBeUndefined();
    expect(natural?.alsoWork).toBeUndefined();
    expect(off).toContain("uniqlo-barrel-natural");
    expect(off).toContain("edwin-wide-light");
    expect(trousersFor("work").map((item) => item.id)).not.toContain("edwin-wide-light");
    const fatigue = FLEECES.find((item) => item.id === "fleece-gold-fatigue");
    expect(fatigue?.name).toBe("Gold fatigue overshirt");
    expect(fatigue?.color).toBe("#C4A15A");
    expect(fatigue?.colorName).toBe("Gold");
    expect(fatigue?.pop).toBe("mustard");
    expect(fatigue?.arriving).toBeUndefined();
    expect(fatigue?.note).toBe("Brushed Boban");
    expect(TEES.find((item) => item.id === "tee-uniqlo-oxford-blue")?.arriving).toBeUndefined();
    expect(TEES.find((item) => item.id === "tee-uniqlo-oxford-stripe")?.arriving).toBeUndefined();
    expect(TEES.find((item) => item.id === "tee-uniqlo-flannel-check")?.arriving).toBeUndefined();
    expect(KNITS.find((item) => item.id === "knit-uniqlo-skipper-navy")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-pleated-barrel-brown")?.alsoWork).toBeUndefined();
    expect(off).toContain("uniqlo-pleated-wide-grey");
    expect(off.filter((id) => id.startsWith("uniqlo-wide"))).toEqual(["uniqlo-wide-navy", "uniqlo-wide-grey"]);
    expect(TROUSERS.find((item) => item.id === "uniqlo-wide-navy")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-pleated-barrel-brown")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-wide-grey")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-pleated-wide-grey")?.arriving).toBeUndefined();
    expect(TROUSERS.find((item) => item.id === "uniqlo-pleated-wide-grey")?.colorName).toBe("Dark grey");
    const aiden = TROUSERS.find((item) => item.id === "banana-republic-aiden");
    expect(aiden?.colorName).toBe("Charcoal grey");
    expect(aiden?.color).toBe("#3C3C3C");
    expect(`${aiden?.colorName} ${aiden?.name}`.toLowerCase()).not.toContain("navy");
    expect(KNITS.find((item) => item.id === "knit-oatmeal")?.arriving).toBeUndefined();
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

  it("keeps greens together and leaves a second colour out", () => {
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    const grey = KNITS.find((item) => item.id === "knit-grey")!;
    const greenTee = TEES.find((item) => item.id === "tee-green")!;
    const oatmeal = KNITS.find((item) => item.id === "knit-oatmeal")!;
    const greenHat = HATS.find((item) => item.id === "hat-green")!;
    const orangeHat = HATS.find((item) => item.id === "hat-orange")!;
    expect(blue.pop).toBeUndefined();
    const ids = hatChoices(cords, blue, grey).map((item) => item.id);
    expect(ids).toContain("hat-green");
    expect(ids).not.toContain("hat-orange");
    expect(ids).not.toContain("hat-yankees");
    expect(ids).not.toContain("hat-teal");
    expect(ids).toEqual(["hat-green"]);
    const olive = TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")!;
    const oliveHats = hatChoices(olive, blue, grey).map((item) => item.id);
    expect(oliveHats).toContain("hat-green");
    expect(oliveHats).not.toContain("hat-orange");
    expect(oliveHats).not.toContain("hat-teal");
    expect(teeChoices(cords, null).some((item) => item.id === "tee-green")).toBe(true);
    const together = hatChoices(edwin, greenTee, oatmeal).map((item) => item.id);
    expect(together).toContain("hat-green");
    expect(together).not.toContain("hat-orange");
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(together[0]);
    const check: Item = {
      id: "green-check-overshirt",
      name: "Green check overshirt",
      color: "#2F4F2F",
      colorName: "Green",
      texture: "weave",
      patterned: true,
    };
    expect(isPatterned(check)).toBe(true);
    expect(accentFamily(check)).toBe("green");
    expect(blocked(edwin, [check, greenTee, oatmeal], greenHat)).toBe(false);
    expect(blocked(edwin, [check, greenTee, oatmeal], orangeHat)).toBe(true);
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
    expect(besideOrange).toContain("sock-orange");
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
    expect(ids).toContain("sock-ps-blue-red");
    expect(ids).toContain("sock-burgundy-blue");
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
    expect(reconcile(base).fleece?.id).toBe("fleece-rust");
    const kept = reconcile({ ...base, tee: blue });
    expect(kept.knit?.id).toBe("knit-grey");
    expect(kept.fleece).toBeNull();
    expect(kept.coat?.id).toBe("coat-barbour");
    const green = TEES.find((item) => item.id === "tee-green")!;
    const covered = reconcile({ ...base, tee: green });
    expect(covered.knit?.id).toBe("knit-grey");
    expect(covered.fleece).toBeNull();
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
    expect(trouserShape(TROUSERS.find((item) => item.id === "uniqlo-pleated-wide-grey")!)).toBe("wide");
    expect(trouserShape(TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")!)).toBe("barrel");
    expect(trouserShape(TROUSERS.find((item) => item.id === "vuori-joggers")!)).toBe("jogger");
    expect(trouserShape(TROUSERS.find((item) => item.id === "edwin-jeans")!)).toBe("slim");
    expect(trouserShape(TROUSERS.find((item) => item.id === "edwin-wide-jeans")!)).toBe("wide");
    const aiden = TROUSERS.find((item) => item.id === "banana-republic-aiden")!;
    expect(trouserShape(aiden)).toBe("slim");
    const aidenHats = hatChoices(aiden, null, null).map((item) => item.id);
    expect(aidenHats.indexOf("hat-black-beanie")).toBeLessThan(aidenHats.indexOf("hat-orange"));
    const aidenShoes = shoeChoices(aiden).map((item) => item.id);
    expect(aidenShoes[0]).toBe("shoes-vivos");
    expect(aidenShoes.indexOf("shoes-vivos")).toBeLessThan(aidenShoes.indexOf("shoes-boots"));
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
    expect(besideOrange).not.toContain("sock-ms-dark-green");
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

  it("ranks navy and jeans by the colour wheel, and keeps teal off the top", () => {
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    const greyKnit = KNITS.find((item) => item.id === "knit-grey")!;
    const columbia = FLEECES.find((item) => item.id === "fleece-columbia")!;
    const hats = hatChoices(navy, blue, greyKnit).map((item) => item.id);
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(hats[0]);
    expect(hats).toContain("hat-orange");
    expect(hats).toContain("hat-teal");
    expect(hats).toContain("hat-yankees");
    expect(hats.indexOf("hat-black-beanie")).toBeLessThan(hats.indexOf("hat-orange"));
    expect(hats.indexOf("hat-black-beanie")).toBeLessThan(hats.indexOf("hat-teal"));
    const tonal = hatChoices(navy, blue, null, columbia).map((item) => item.id);
    expect(tonal[0]).toBe("hat-black-beanie");
    expect(tonal.indexOf("hat-offwhite")).toBeLessThan(tonal.indexOf("hat-orange"));
    expect(tonal.indexOf("hat-noproblemo")).toBeLessThan(tonal.indexOf("hat-orange"));
    expect(tonal).toContain("hat-teal");
    expect(tonal.indexOf("hat-black-beanie")).toBeLessThan(tonal.indexOf("hat-teal"));

    const jeansHats = hatChoices(edwin, blue, greyKnit).map((item) => item.id);
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(jeansHats[0]);
    expect(jeansHats).toContain("hat-orange");
    expect(jeansHats.indexOf("hat-black-beanie")).toBeLessThan(jeansHats.indexOf("hat-orange"));
    expect(jeansHats.indexOf("hat-black-beanie")).toBeLessThan(jeansHats.indexOf("hat-teal"));
    const wide = TROUSERS.find((item) => item.id === "edwin-wide-jeans")!;
    const wideHats = hatChoices(wide, blue, greyKnit).map((item) => item.id);
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(wideHats[0]);
    expect(wideHats).toContain("hat-orange");
    expect(wideHats.indexOf("hat-black-beanie")).toBeLessThan(wideHats.indexOf("hat-orange"));
    const greenTee = TEES.find((item) => item.id === "tee-green")!;
    const greenCheck: Item = {
      id: "green-check-overshirt",
      name: "Green check overshirt",
      color: "#2F4F2F",
      colorName: "Green",
      texture: "weave",
      patterned: true,
    };
    expect(blocked(wide, [greenTee, greenCheck], HATS.find((item) => item.id === "hat-orange")!)).toBe(true);

    const coats = coatChoices(edwin, { knit: greyKnit, group: "off-duty" }).map((item) => item.id);
    expect(coats.indexOf("coat-sheepskin")).toBeLessThan(coats.indexOf("coat-barbour"));
    expect(shoeChoices(navy)[0]?.id).toBe("shoes-boots");
    expect(shoeChoices(edwin)[0]?.id).toBe("shoes-boots");
    const vuori = TROUSERS.find((item) => item.id === "vuori-joggers")!;
    const loungeShoes = shoeChoices(vuori).map((item) => item.id);
    expect(loungeShoes.indexOf("shoes-vivos")).toBeLessThan(loungeShoes.indexOf("shoes-boots"));

    const blueTee = TEES.find((item) => item.id === "tee-blue")!;
    const rust = fleeceChoices(navy, blueTee, greyKnit).map((item) => item.id);
    expect(rust[0]).toBe("fleece-rust");
    const cream = TEES.find((item) => item.id === "tee-cream")!;
    const withCream = fleeceChoices(navy, cream, null).map((item) => item.id);
    expect(withCream[0]).toBe("jacket-blouson");
    expect(knitChoices(navy, cream).map((item) => item.id).indexOf("knit-olive-cardigan")).toBeLessThan(
      knitChoices(navy, cream).map((item) => item.id).indexOf("knit-black-cardigan"),
    );
  });

  it("boosts mustard on navy, jeans, and the grey sweats, and never with rust", () => {
    const mustard = "knit-mustard";
    const orange = "knit-orange";
    for (const trousers of [edwin, navy, TROUSERS.find((item) => item.id === "uniqlo-wide-grey")!]) {
      const ids = knitChoices(trousers, TEES[0]).map((item) => item.id);
      expect(ids[0], trousers.id).toBe("knit-grey");
      expect(ids.indexOf(mustard), trousers.id).toBeLessThan(ids.indexOf(orange));
    }
    const service = knitChoices(grey, TEES[0]).map((item) => item.id);
    expect(service).not.toContain("knit-grey");
    expect(service.indexOf("knit-mustard")).toBeLessThan(service.indexOf("knit-orange"));
    const mustardKnit = KNITS.find((item) => item.id === "knit-mustard")!;
    expect(fleeceChoices(edwin, TEES[0], mustardKnit).map((item) => item.id)).not.toContain("fleece-rust");
    const blue = TEES.find((item) => item.id === "tee-blue")!;
    const columbia = FLEECES.find((item) => item.id === "fleece-columbia")!;
    expect(fleeceChoices(navy, blue, KNITS[0]).some((item) => item.id === "fleece-columbia")).toBe(false);
    expect(columbia.id).toBe("fleece-columbia");
  });

  it("lets an earth layer lead with a neutral hat, and keeps the pop in the small piece", () => {
    const oatmeal = KNITS.find((item) => item.id === "knit-oatmeal")!;
    const creamTee = TEES.find((item) => item.id === "tee-cream")!;
    const olive = TROUSERS.find((item) => item.id === "uniqlo-jersey-barrel-olive")!;
    const earth = hatChoices(olive, creamTee, oatmeal).map((item) => item.id);
    expect(earth).toContain("hat-offwhite");
    expect(earth).toContain("hat-green");
    expect(earth).toContain("hat-orange");
    expect(earth).toContain("hat-yankees");
    expect(earth).toContain("hat-teal");
    expect(earth.indexOf("hat-orange")).toBeLessThan(earth.indexOf("hat-yankees"));
    expect(earth.indexOf("hat-yankees")).toBeLessThan(earth.indexOf("hat-teal"));
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(earth[0]);
    const sheepskin = COATS.find((item) => item.id === "coat-sheepskin")!;
    const withSheepskin = hatChoices(cords, TEES[0], KNITS[0], null, sheepskin).map((item) => item.id);
    expect(withSheepskin).toContain("hat-green");
    expect(withSheepskin).not.toContain("hat-orange");

    const brown = TROUSERS.find((item) => item.id === "uniqlo-pleated-barrel-brown")!;
    const plainBrown = hatChoices(brown, TEES[0], KNITS[0]).map((item) => item.id);
    expect(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]).toContain(plainBrown[0]);
    expect(plainBrown).toContain("hat-black-beanie");
    expect(plainBrown).not.toContain("hat-green");
    expect(plainBrown).not.toContain("hat-offwhite");
    const tonalBrown = hatChoices(brown, creamTee, oatmeal).map((item) => item.id);
    expect(tonalBrown.indexOf("hat-black-beanie")).toBeLessThan(tonalBrown.indexOf("hat-green"));
    expect(tonalBrown.indexOf("hat-offwhite")).toBeLessThan(tonalBrown.indexOf("hat-green"));
    const oliveCardigan = KNITS.find((item) => item.id === "knit-olive-cardigan")!;
    expect(knitChoices(brown, TEES[0]).map((item) => item.id).indexOf("knit-olive-cardigan")).toBeLessThan(
      knitChoices(brown, TEES[0]).map((item) => item.id).indexOf("knit-black-cardigan"),
    );
    expect(teeChoices(brown, null)[0]?.id).toBe("tee-green");
    expect(fleeceChoices(brown, TEES[0], oliveCardigan)[0]?.id).toBe("jacket-blouson");

    const workHats = hatChoices(herringbone, TEES[0], KNITS[0]).map((item) => item.id);
    expect(workHats.slice(0, 3)).toEqual(["hat-black-beanie", "hat-offwhite", "hat-noproblemo"]);

    const offDuty = sockChoices({
      trousers: edwin,
      tee: TEES[0],
      knit: null,
      hat: HATS[0],
      shoe: SHOES[0],
      group: "off-duty",
    }).map((item) => item.id);
    expect(offDuty.indexOf("sock-orange")).toBeLessThan(offDuty.indexOf("sock-americano"));
    expect(offDuty.indexOf("sock-rust-red")).toBeLessThan(offDuty.indexOf("sock-americano"));
    expect(offDuty.indexOf("sock-orange")).toBeLessThan(offDuty.indexOf("sock-burgundy-blue"));
    expect(offDuty.indexOf("sock-burgundy-blue")).toBeLessThan(offDuty.indexOf("sock-americano"));
    expect(offDuty.indexOf("sock-ps-blue-red")).toBeLessThan(offDuty.indexOf("sock-ms-thick-black"));
    const atWork = sockChoices({
      trousers: cords,
      tee: TEES[0],
      knit: KNITS[0],
      hat: HATS[0],
      shoe: SHOES[0],
      group: "work",
    }).map((item) => item.id);
    expect(atWork).not.toContain("sock-orange");
    expect(atWork).toContain("sock-matcha");
  });

  it("tags a piece and the finished outfit in one word, and keeps more than one vibe in view", () => {
    expect(itemVibe(KNITS.find((item) => item.id === "knit-orange")!, "off-duty")).toBe("Fun");
    expect(itemVibe(HATS.find((item) => item.id === "hat-yankees")!, "off-duty")).toBe("Fun");
    expect(itemVibe(HATS.find((item) => item.id === "hat-teal")!, "off-duty")).toBe("Fun");
    expect(itemVibe(TEES.find((item) => item.id === "tee-green")!, "work")).toBe("Fun");
    expect(itemVibe(SOCKS.find((item) => item.id === "sock-orange")!, "off-duty")).toBe("Fun");
    expect(itemVibe(herringbone, "work")).toBe("Smarter");
    expect(itemVibe(grey, "work")).toBe("Smarter");
    expect(itemVibe(COATS.find((item) => item.id === "coat-reiss")!, "off-duty")).toBe("Smarter");
    expect(itemVibe(SHOES.find((item) => item.id === "shoes-brisbane")!, "off-duty")).toBe("Smarter");
    expect(itemVibe(SHOES.find((item) => item.id === "shoes-vivos")!, "work")).toBe("Smarter");
    expect(itemVibe(SOCKS.find((item) => item.id === "sock-navy")!, "work")).toBe("Smarter");
    expect(itemVibe(KNITS.find((item) => item.id === "knit-grey")!, "work")).toBe("Smarter");
    expect(itemVibe(KNITS.find((item) => item.id === "knit-black-cardigan")!, "work")).toBe("Smarter");
    expect(itemVibe(KNITS.find((item) => item.id === "knit-grey")!, "off-duty")).toBe("Casual");
    expect(itemVibe(edwin, "off-duty")).toBe("Casual");
    expect(itemVibe(cords, "off-duty")).toBe("Casual");
    expect(itemVibe(cords, "work")).toBe("Casual");
    expect(itemVibe(COATS.find((item) => item.id === "coat-sheepskin")!, "off-duty")).toBe("Casual");
    expect(itemVibe(COATS.find((item) => item.id === "coat-barbour")!, "work")).toBe("Casual");
    expect(itemVibe(SHOES.find((item) => item.id === "shoes-boots")!, "off-duty")).toBe("Casual");
    expect(itemVibe(SHOES.find((item) => item.id === "shoes-galaxy")!, "off-duty")).toBe("Casual");
    expect(itemVibe(SOCKS.find((item) => item.id === "sock-americano")!, "off-duty")).toBe("Casual");
    expect(itemVibe(KNITS.find((item) => item.id === "knit-oatmeal")!, "off-duty")).toBe("Casual");

    const black = TEES[0];
    const jumper = KNITS[0];
    const quiet = lookVibe("off-duty", navy, [navy, black, jumper, SHOES[0]]);
    expect(quiet).toBe("Smarter");
    const orangeCap = HATS.find((item) => item.id === "hat-orange")!;
    expect(lookVibe("off-duty", navy, [navy, black, jumper, orangeCap])).toBe("Fun");
    expect(lookVibe("work", cords, [cords, black, jumper])).toBe("Smarter");
    expect(lookVibe("off-duty", cords, [cords, black, jumper])).toBe("Casual");
    const reiss = COATS.find((item) => item.id === "coat-reiss")!;
    expect(lookVibe("off-duty", edwin, [edwin, black, reiss])).toBe("Smarter");
    const green = TEES.find((item) => item.id === "tee-green")!;
    expect(lookVibe("off-duty", herringbone, [herringbone, green, jumper])).toBe("Casual");

    for (const group of ["work", "off-duty"] as PairGroup[]) {
      for (const trousers of trousersFor(group)) {
        const lists = [
          teeChoices(trousers, null, group),
          knitChoices(trousers, null, group),
          fleeceChoices(trousers, null, null, group),
          coatChoices(trousers, { group }),
          hatChoices(trousers, null, null),
          shoeChoices(trousers, group),
        ];
        for (const list of lists) {
          const vibes = new Set(list.slice(0, 4).map((item) => itemVibe(item, group)));
          const possible = new Set(list.map((item) => itemVibe(item, group)));
          if (possible.size < 2) continue;
          expect(vibes.size, `${group} ${trousers.id}`).toBeGreaterThan(1);
        }
      }
    }
  });

  it("softens contrast and formality without hiding the piece", () => {
    const greyKnit = KNITS.find((item) => item.id === "knit-grey")!;
    const passenger = KNITS.find((item) => item.id === "knit-passenger")!;
    const columbia = FLEECES.find((item) => item.id === "fleece-columbia")!;
    const boots = SHOES.find((item) => item.id === "shoes-boots")!;
    const galaxy = SHOES.find((item) => item.id === "shoes-galaxy")!;
    const knits = knitChoices(edwin, TEES[0]).map((item) => item.id);
    expect(knits[0]).toBe("knit-grey");
    expect(knits).toContain("knit-passenger");
    expect(knits.indexOf("knit-oatmeal")).toBeLessThan(knits.indexOf("knit-passenger"));
    const mids = fleeceChoices(edwin, TEES[0], greyKnit).map((item) => item.id);
    expect(mids).toContain("fleece-columbia");
    expect(mids.indexOf("fleece-cream")).toBeLessThan(mids.indexOf("fleece-columbia"));
    expect(passenger.id).toBe("knit-passenger");

    const withGrey = coatChoices(edwin, { knit: greyKnit, group: "off-duty" }).map((item) => item.id);
    expect(withGrey.indexOf("coat-reiss")).toBeLessThan(withGrey.indexOf("coat-barbour"));
    const withBlue = coatChoices(edwin, { fleece: columbia, group: "off-duty" }).map((item) => item.id);
    expect(withBlue[0]).not.toBe("coat-barbour");
    expect(withBlue.indexOf("coat-reiss")).toBeLessThan(withBlue.indexOf("coat-barbour"));
    expect(withBlue.indexOf("coat-sheepskin")).toBeLessThan(withBlue.indexOf("coat-barbour"));
    expect(coatChoices(herringbone)[0]?.id).toBe("coat-barbour");
    expect(coatChoices(grey)[0]?.id).toBe("coat-barbour");
    const navyBlue = coatChoices(navy, { fleece: columbia, group: "off-duty" }).map((item) => item.id);
    expect(navyBlue[0]).not.toBe("coat-barbour");

    const office = shoeChoices(herringbone).map((item) => item.id);
    expect(office[0]).toBe("shoes-vivos");
    expect(office).toContain("shoes-galaxy");
    expect(office).toContain("shoes-boots");
    expect(office).toContain("shoes-brisbane");
    const rust = FLEECES.find((item) => item.id === "fleece-rust")!;
    const clashing = shoeChoices(herringbone, "work", rust).map((item) => item.id);
    expect(clashing).toContain("shoes-galaxy");
    expect(clashing.indexOf("shoes-vivos")).toBeLessThan(clashing.indexOf("shoes-galaxy"));
    const jeansShoes = shoeChoices(edwin).map((item) => item.id);
    expect(jeansShoes.indexOf("shoes-boots")).toBeLessThan(jeansShoes.indexOf("shoes-vivos"));

    const herringSocks = sockChoices({
      trousers: herringbone,
      tee: TEES[0],
      knit: greyKnit,
      hat: HATS[0],
      shoe: SHOES[0],
      group: "work",
    }).map((item) => item.id);
    expect(herringSocks.indexOf("sock-navy")).toBeLessThan(herringSocks.indexOf("sock-americano"));
    expect(herringSocks.indexOf("sock-ms-navy")).toBeLessThan(herringSocks.indexOf("sock-ms-thick-black"));
    const greenSock = sockChoices({
      trousers: edwin,
      tee: TEES[0],
      knit: greyKnit,
      shoe: boots,
      group: "off-duty",
    }).map((item) => item.id);
    expect(greenSock.indexOf("sock-ms-dark-green")).toBeLessThan(greenSock.indexOf("sock-americano"));
    expect(SOCKS.find((item) => item.id === "sock-ms-dark-green")?.pop).toBeUndefined();
    const trainers = sockChoices({ trousers: edwin, shoe: galaxy, group: "off-duty" });
    expect(trainers.slice(0, 2).map((item) => item.id).sort()).toEqual(["sock-milk", "sock-vanilla"]);

    const creamBeforeWhite = ["uniqlo-wide-navy", "uniqlo-wide-grey", "uniqlo-jersey-barrel-olive", "dark-green-cords"];
    for (const id of creamBeforeWhite) {
      const trousers = TROUSERS.find((item) => item.id === id)!;
      const group = id === "dark-green-cords" ? "off-duty" : trousers.group;
      const tees = teeChoices(trousers, null, group).map((item) => item.id);
      expect(tees.indexOf("tee-cream"), id).toBeLessThan(tees.indexOf("tee-white"));
    }
    const officeTees = teeChoices(herringbone, null).map((item) => item.id);
    expect(officeTees.indexOf("tee-black")).toBeLessThan(officeTees.indexOf("tee-white"));
    expect(officeTees.indexOf("tee-white")).toBeLessThan(officeTees.indexOf("tee-cream"));

    const vuori = TROUSERS.find((item) => item.id === "vuori-joggers")!;
    const overFleece = coatChoices(vuori, { fleece: rust, group: "off-duty" }).map((item) => item.id);
    expect(overFleece).toContain("coat-reiss");
    const orangeHat = HATS.find((item) => item.id === "hat-orange")!;
    const echoed = sockChoices({
      trousers: edwin,
      tee: TEES[0],
      knit: greyKnit,
      hat: orangeHat,
      shoe: boots,
      group: "off-duty",
    }).map((item) => item.id);
    expect(echoed).toContain("sock-orange");
    expect(echoed).not.toContain("sock-matcha");
  });

  it("reads camel and stone as the cream neutral", () => {
    const camel: Item = { id: "camel-trousers", name: "Camel trousers", color: "#C4A574", colorName: "Camel", texture: "weave" };
    const stone: Item = { id: "stone-trousers", name: "Stone trousers", color: "#D8C7A3", colorName: "Stone", texture: "weave" };
    expect(colourFamily(camel)).toBe("cream");
    expect(colourFamily(stone)).toBe("cream");
    expect(accentFamily(camel)).toBeNull();
    expect(accentFamily(stone)).toBeNull();
  });

  it("gives a green base two further colours, and keeps a neutral base to one strong colour", () => {
    const greenTee = TEES.find((item) => item.id === "tee-green")!;
    const creamTee = TEES.find((item) => item.id === "tee-cream")!;
    const whiteTee = TEES.find((item) => item.id === "tee-white")!;
    const creamFleece = FLEECES.find((item) => item.id === "fleece-cream")!;
    const oatmeal = KNITS.find((item) => item.id === "knit-oatmeal")!;
    const withCream = hatChoices(cords, greenTee, null, creamFleece).map((item) => item.id);
    expect(withCream).toContain("hat-orange");
    expect(withCream).toContain("hat-yankees");
    expect(withCream.indexOf("hat-orange")).toBeLessThan(withCream.indexOf("hat-yankees"));
    expect(withCream.indexOf("hat-yankees")).toBeLessThan(withCream.indexOf("hat-teal"));

    const onGreen = hatChoices(cords, greenTee, null).map((item) => item.id);
    expect(onGreen[0]).toBe("hat-orange");
    expect(onGreen.indexOf("hat-orange")).toBeLessThan(onGreen.indexOf("hat-yankees"));
    expect(onGreen.indexOf("hat-yankees")).toBeLessThan(onGreen.indexOf("hat-teal"));

    const check: Item = {
      id: "green-check-overshirt",
      name: "Green check overshirt",
      color: "#2F4F2F",
      colorName: "Green",
      texture: "weave",
      patterned: true,
    };
    const orangeHat = HATS.find((item) => item.id === "hat-orange")!;
    expect(blocked(edwin, [greenTee, check], orangeHat)).toBe(true);
    expect(hatChoices(edwin, greenTee, null, check).map((item) => item.id)).not.toContain("hat-orange");

    const reiss = COATS.find((item) => item.id === "coat-reiss")!;
    const underCoat = hatChoices(cords, null, null, null, reiss).map((item) => item.id);
    expect(underCoat).not.toContain("hat-orange");
    expect(underCoat).toContain("hat-black-beanie");
    const bare = hatChoices(cords, null, null).map((item) => item.id);
    expect(bare.indexOf("hat-orange")).toBeLessThan(bare.indexOf("hat-yankees"));

    const tees = teeChoices(cords, creamFleece, "off-duty").map((item) => item.id);
    expect(tees).toContain("tee-cream");
    expect(tees).toContain("tee-white");
    expect(tees.indexOf("tee-white")).toBeLessThan(tees.indexOf("tee-cream"));
    expect(teeChoices(cords, oatmeal).map((item) => item.id)).not.toContain("tee-cream");
    const overWhite = fleeceChoices(edwin, whiteTee, null).map((item) => item.id);
    const overCream = fleeceChoices(edwin, creamTee, null).map((item) => item.id);
    expect(overCream).toContain("fleece-cream");
    expect(overWhite.indexOf("fleece-cream")).toBeLessThan(overCream.indexOf("fleece-cream"));
  });

  it("keeps the piece an outfit was started from, including the light blue denim jacket", () => {
    const denim = JACKETS.find((item) => item.id === "jacket-light-blue-denim")!;
    const white = TEES.find((item) => item.id === "tee-white")!;
    const grey = KNITS.find((item) => item.id === "knit-grey")!;
    const blank = (group: PairGroup): Worn => ({
      trousers: null,
      tee: null,
      knit: null,
      fleece: null,
      coat: null,
      hat: null,
      shoe: null,
      sock: null,
      group,
    });
    const picked = (worn: Worn, extra: Partial<OutfitSelection> = {}): OutfitSelection => ({
      trousers: worn.trousers,
      tee: worn.tee,
      knit: worn.knit,
      knitSkipped: false,
      fleece: worn.fleece,
      fleeceSkipped: false,
      coat: worn.coat,
      coatSkipped: false,
      hat: worn.hat,
      hatSkipped: false,
      shoe: worn.shoe,
      sock: worn.sock,
      group: worn.group,
      ...extra,
    });

    const aroundDenim: Worn = { ...blank("work"), trousers: herringbone, tee: white, fleece: denim };
    const dropped = reconcile(picked({ ...aroundDenim, knit: grey }));
    expect(dropped.fleece).toBeNull();
    expect(dropped.knit?.id).toBe("knit-grey");

    const held = reconcile(picked({ ...aroundDenim, knit: grey }), denim, grey);
    expect(held.fleece?.id).toBe("jacket-light-blue-denim");
    expect(held.knit).toBeNull();
    expect(held.tee?.id).toBe("tee-white");
    expect(held.trousers?.id).toBe("black-herringbone");

    const knits = suggestedKnits(aroundDenim, denim);
    expect(knits.map((item) => item.id)).not.toContain("knit-grey");
    expect(knits.length).toBeGreaterThan(0);
    for (const knit of knits) {
      const next = reconcile(picked({ ...aroundDenim, knit }), denim, knit);
      expect(next.fleece?.id, knit.id).toBe(denim.id);
      expect(next.knit?.id, knit.id).toBe(knit.id);
      expect(next.tee?.id, knit.id).toBe(white.id);
    }

    const fromTrousers = suggestedKnits({ ...blank("work"), trousers: herringbone, tee: white }, herringbone);
    expect(fromTrousers.map((item) => item.id)).toEqual(
      suggestedKnits({ ...blank("work"), trousers: herringbone, tee: white }).map((item) => item.id),
    );
    expect(fromTrousers.map((item) => item.id)).toContain("knit-grey");

    const oatmeal = KNITS.find((item) => item.id === "knit-oatmeal")!;
    const cream = TEES.find((item) => item.id === "tee-cream")!;
    const fromKnit: Worn = { ...blank("off-duty"), knit: oatmeal };
    expect(suggestedTees(fromKnit, oatmeal).map((item) => item.id)).not.toContain("tee-cream");
    const jumperStays = reconcile(picked({ ...fromKnit, tee: cream }), oatmeal, cream);
    expect(jumperStays.knit?.id).toBe("knit-oatmeal");
    expect(jumperStays.tee).toBeNull();

    const boots = SHOES.find((item) => item.id === "shoes-boots")!;
    const fromShoes: Worn = { ...blank("off-duty"), shoe: boots };
    for (const trousers of trouserChoices("off-duty", fromShoes, boots)) {
      const next = reconcile(picked({ ...fromShoes, trousers }), boots, trousers);
      expect(next.shoe?.id, trousers.id).toBe(boots.id);
      expect(next.trousers?.id, trousers.id).toBe(trousers.id);
    }

    const orange = HATS.find((item) => item.id === "hat-orange")!;
    const fromHat: Worn = { ...blank("off-duty"), hat: orange, trousers: edwin };
    for (const knit of suggestedKnits(fromHat, orange)) {
      const next = reconcile(picked({ ...fromHat, knit }), orange, knit);
      expect(next.hat?.id, knit.id).toBe(orange.id);
      expect(next.knit?.id, knit.id).toBe(knit.id);
    }

    let worn: Worn = { ...blank("off-duty"), fleece: denim };
    const firstTrousers = trouserChoices("off-duty", worn, denim)[0];
    expect(firstTrousers).toBeTruthy();
    worn = { ...worn, trousers: firstTrousers };
    const firstTee = suggestedTees(worn, denim)[0];
    expect(firstTee).toBeTruthy();
    worn = { ...worn, tee: firstTee };
    const firstKnit = suggestedKnits(worn, denim)[0];
    expect(firstKnit).toBeTruthy();
    const built = reconcile(picked({ ...worn, knit: firstKnit }), denim, firstKnit);
    expect(built.fleece?.id).toBe(denim.id);
    expect(built.knit?.id).toBe(firstKnit.id);
    expect(suggestedFleeces(worn, denim).map((item) => item.id)).toContain(denim.id);
    expect(suggestedCoats(worn, denim).length).toBeGreaterThan(0);
    expect(suggestedHats({ ...worn, knit: firstKnit }, denim).length).toBeGreaterThan(0);
    expect(suggestedShoes({ ...worn, knit: firstKnit }, denim).length).toBeGreaterThan(0);
    expect(suggestedSocks({ ...worn, knit: firstKnit, shoe: boots }, denim).suggested.length).toBeGreaterThan(0);
  });

  it("drops the Brisbane loafers for lounge pairs but still offers shoes", () => {
    const vuori = TROUSERS.find((item) => item.id === "vuori-joggers")!;
    const ids = shoeChoices(vuori).map((item) => item.id);
    expect(ids).not.toContain("shoes-brisbane");
    expect(ids.length).toBeGreaterThan(0);
  });
});
