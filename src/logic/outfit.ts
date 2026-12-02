import {
  COATS,
  MID_LAYERS,
  HATS,
  KNITS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  isCoat,
  isSock,
  type Coat,
  type Item,
  type PairGroup,
  type PopKind,
  type Sock,
  type Trouser,
} from "../data/wardrobe";
import { luminance } from "./colors";
import { itemVibe, outfitVibe, spreadVibes, type Vibe } from "./vibe";

export const STEP_LABELS = ["Trousers", "Top & knit", "Outer layers", "Shoes & socks"] as const;

export function trousersFor(group: PairGroup): Trouser[] {
  return TROUSERS.filter(
    (item) => item.group === group || (group === "off-duty" && item.alsoOffDuty) || (group === "work" && item.alsoWork),
  );
}

/** Dark green and olive trousers are a neutral base. They are not the outfit's pop. */
export function isGreenBase(trousers: Trouser | null | undefined): boolean {
  if (!trousers) return false;
  return Boolean(trousers.greenMain || trousers.id === "uniqlo-jersey-barrel-olive" || /olive|dark green/i.test(trousers.colorName));
}

function coversTheTee(item: Item): boolean {
  return item.id.startsWith("knit-") || Boolean(item.fleece || item.jacket);
}

/** Charcoal trousers score as a grey neutral. */
function isCharcoal(trousers: Trouser | null | undefined): boolean {
  if (!trousers) return false;
  return trousers.id === "banana-republic-aiden" || /charcoal/i.test(trousers.colorName);
}

/** Uniqlo navy sweats, Vuori joggers, and Edwin jeans. */
function isNavyBottom(trousers: Trouser | null | undefined): boolean {
  if (!trousers) return false;
  return trousers.id === "uniqlo-wide-navy" || trousers.id === "vuori-joggers" || trousers.id === "edwin-jeans";
}

/** Oatmeal knit, cream fleece, or the sheepskin bomber: an earth layer, not a pop. */
function isEarthLayer(item: Item | null | undefined): boolean {
  if (!item) return false;
  return item.id === "knit-oatmeal" || item.id === "fleece-cream" || item.id === "coat-sheepskin";
}

/** A knit or a fleece uses the one pop on a large piece. Hats and socks pay less. */
function popPenalty(item: Item): number {
  if (!item.pop) return 0;
  if (item.fleece || item.id.startsWith("knit-")) return 3;
  return 1;
}

export function popsOf(trousers: Trouser | null, items: Array<Item | null | undefined>): PopKind[] {
  const covered = items.some((item) => item != null && coversTheTee(item));
  const pops: PopKind[] = [];
  for (const item of items) {
    if (!item?.pop) continue;
    if (covered && item.id.startsWith("tee-")) continue;
    pops.push(item.pop);
  }
  void trousers;
  return pops;
}

export type AccentFamily = "green" | "orange" | "rust" | "red" | "yellow" | "teal" | "blue" | "pattern";

/** Checks and plaids. A dark triangle sock is not one of these. */
export function isPatterned(item: Item): boolean {
  if (item.patterned) return true;
  return /\b(checks?|checked|plaids?|gingham|tartan)\b/i.test(`${item.name} ${item.colorName}`);
}

/**
 * The accent colour, or null for a solid neutral.
 * Green and olive are one family. A check takes its colour as that family.
 */
export function accentFamily(item: Item): AccentFamily | null {
  if (item.pop === "orange") return "orange";
  if (item.pop === "rust") return "rust";
  if (item.pop === "yellow" || item.pop === "mustard") return "yellow";
  if (item.pop === "teal") return "teal";
  if (item.pop === "red") return "red";
  if (item.pop === "green") return "green";
  const name = item.colorName.split(",")[0].trim().toLowerCase();
  if (/olive|green|mint|matcha/.test(name)) return "green";
  if (/burgundy|maroon/.test(name)) return "red";
  if (/rust/.test(name)) return "rust";
  if (/mustard|yellow/.test(name)) return "yellow";
  if (/orange/.test(name)) return "orange";
  if (/teal|turquoise/.test(name)) return "teal";
  if (/(royal|bright|cobalt|electric)/.test(name) && /blue/.test(name)) return "blue";
  if (isPatterned(item)) return "pattern";
  return null;
}

/** A second accent family. The same family, including several greens, is one accent. */
export function familyClash(trousers: Trouser | null, chosen: Array<Item | null | undefined>, candidate: Item): boolean {
  const next = accentFamily(candidate);
  if (!next) return false;
  for (const item of [trousers, ...chosen]) {
    if (!item || item.id === candidate.id) continue;
    const family = accentFamily(item);
    if (family && family !== next) return true;
  }
  return false;
}

/** Neutrals plus one accent family. A different family is left out. */
export function blocked(trousers: Trouser, chosen: Item[], candidate: Item): boolean {
  if (candidate.id === "knit-grey" && trousers.noGreyJumper) return true;
  if (familyClash(trousers, chosen, candidate)) return true;
  return false;
}

export function washesOut(tee: Item, knit: Item): boolean {
  if (tee.id === "tee-cream" && knit.id === "fleece-cream") return true;
  if (tee.id === "tee-cream" && knit.id === "knit-oatmeal") return true;
  if (tee.id === "tee-blue" && (knit.id === "fleece-columbia" || knit.id === "knit-blue-melange-cardigan")) return true;
  if (tee.id === "tee-blue" && knit.id === "knit-passenger") return true;
  return false;
}

function byScore<T>(items: T[], score: (item: T) => number): T[] {
  return items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row) => row.item);
}

export function teeScore(trousers: Trouser | null, tee: Item, group: PairGroup = trousers?.group ?? "off-duty"): number {
  let score = 4;
  if (group === "work" && tee.occasionalWork) score -= 3;
  if (tee.id === "tee-black") score += 3;
  if (tee.id === "tee-blue") score += 2;
  if (trousers?.greenMain && (tee.id === "tee-black" || tee.id === "tee-blue")) score += 2;
  if (group === "off-duty" && (tee.id === "tee-white" || tee.id === "tee-cream")) score += 1;
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && tee.id === "tee-green") score += 6;
  if (creamBase(trousers) && tee.id === "tee-cream") score += 4;
  if (trousers?.id === "black-herringbone" && tee.id === "tee-white") score += 4;
  score -= popPenalty(tee);
  return score;
}

export function knitScore(trousers: Trouser | null, tee: Item | null, knit: Item, group: PairGroup = trousers?.group ?? "off-duty"): number {
  let score = 0;
  if (knit.id === "knit-grey") score += 12;
  if (knit.favourite) score += 2;
  if (trousers?.id === "uniqlo-jersey-barrel-olive" && knit.id === "knit-oatmeal") score += 6;
  if (
    (trousers?.id === "grey-service-works" || trousers?.id === "uniqlo-wide-grey" || isCharcoal(trousers) || isNavyBottom(trousers)) &&
    (knit.pop === "yellow" || knit.pop === "mustard")
  ) {
    score += 5;
  }
  if (trousers?.lounge && !isNavyBottom(trousers) && (knit.pop === "mustard" || knit.pop === "yellow")) score += 5;
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && knit.id === "knit-olive-cardigan") score += 6;
  if (
    isNavyBottom(trousers) &&
    knit.id === "knit-olive-cardigan" &&
    (tee?.id === "tee-white" || tee?.id === "tee-cream")
  ) {
    score += 5;
  }
  if (tee?.id === "tee-white" && knit.id === "knit-grey") score += 3;
  if (tee?.id === "tee-black" && knit.id === "knit-grey") score += 3;
  if (tee?.id === "tee-black" && (knit.pop === "yellow" || knit.pop === "orange" || knit.pop === "mustard")) score += 2;
  if (tee?.id === "tee-white" && (knit.pop === "orange" || knit.pop === "yellow" || knit.pop === "mustard")) score += 2;
  if (group === "work" && knit.occasionalWork) score -= 3;
  if (trousers?.id === "edwin-jeans" && knit.id === "knit-oatmeal") score += 5;
  if (trousers?.id === "edwin-jeans" && knit.id === "knit-passenger") score -= 8;
  score -= popPenalty(knit);
  return score;
}

/** Cream reads as a base on navy, grey, olive, brown, and green. Not on black. */
function creamBase(trousers: Trouser | null | undefined): boolean {
  if (!trousers || trousers.id === "black-herringbone") return false;
  return (
    isNavyBottom(trousers) ||
    isGreenBase(trousers) ||
    trousers.id === "uniqlo-wide-grey" ||
    trousers.id === "grey-service-works" ||
    trousers.id === "uniqlo-pleated-barrel-brown" ||
    isCharcoal(trousers)
  );
}

/** Burgundy is the soft pop on navy, grey, cream, and olive. It still uses the one pop. */
function burgundyGround(trousers: Trouser | null, tee: Item | null): boolean {
  if (tee?.id === "tee-cream") return true;
  if (!trousers) return false;
  return (
    isNavyBottom(trousers) ||
    isGreenBase(trousers) ||
    trousers.id === "uniqlo-wide-grey" ||
    trousers.id === "grey-service-works" ||
    isCharcoal(trousers)
  );
}

function isLightMid(look: { knit?: Item | null; fleece?: Item | null }): boolean {
  return [look.knit, look.fleece].some(
    (item) => item?.id === "knit-grey" || item?.id === "knit-oatmeal" || item?.id === "fleece-cream",
  );
}

export type CoatLook = {
  knit?: Item | null;
  fleece?: Item | null;
  shoe?: Item | null;
  group?: PairGroup;
};

function isSweatBottom(trousers: Trouser): boolean {
  return trousers.lounge || trousers.id === "uniqlo-wide-navy" || trousers.id === "uniqlo-wide-grey";
}

export function coatScore(trousers: Trouser | null, coat: Coat, look: CoatLook = {}): number {
  const group = look.group ?? trousers?.group ?? "off-duty";
  let score = 2;
  if (trousers?.id === "black-herringbone" && coat.id === "coat-barbour") score = 5;
  else if ((trousers?.id === "grey-service-works" || isCharcoal(trousers)) && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.greenMain && (coat.id === "coat-sheepskin" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.id === "uniqlo-pleated-barrel-brown" && coat.id === "coat-sheepskin") score = 6;
  else if (trousers?.id === "uniqlo-jersey-barrel-olive" && coat.id === "coat-sheepskin") score = 5;
  else if ((trousers?.id === "edwin-jeans" || trousers?.id === "uniqlo-wide-navy") && coat.id === "coat-reiss") score = 5;
  else if (trousers?.id === "uniqlo-wide-grey" && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.lounge && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;

  if (isNavyBottom(trousers) && coat.id === "coat-sheepskin") score += 4;
  if (coat.id === "coat-reiss") score += 1;
  if (trousers?.id === "edwin-jeans" && coat.id === "coat-reiss" && isLightMid(look)) score += 1;
  if (
    (trousers?.id === "black-herringbone" || trousers?.id === "grey-service-works" || trousers?.id === "uniqlo-wide-grey" || isCharcoal(trousers)) &&
    coat.id === "coat-barbour"
  ) {
    score += 4;
  }
  if (
    (trousers?.id === "edwin-jeans" || trousers?.id === "uniqlo-wide-navy") &&
    coat.id === "coat-barbour" &&
    !isLightMid(look)
  ) {
    score -= 5;
  }
  if (trousers?.id === "vuori-joggers" && coat.id === "coat-reiss" && look.fleece) score -= 2;
  if (coat.id === "coat-navy-mac" && group === "off-duty") score += 2;

  if (coat.length === "long") {
    if (group === "work") score += 3;
    if (look.shoe?.id === "shoes-brisbane") score += 3;
    if (look.knit && !look.fleece) score += 3;
    if (look.fleece && !look.knit) score -= 1;
    if (trousers && isSweatBottom(trousers)) score += 4;
  } else {
    if (group === "off-duty") score += 2;
    if (trousers?.id === "edwin-jeans" || (trousers && isSweatBottom(trousers))) score += 2;
    if (look.shoe?.id === "shoes-galaxy") score += 3;
    if (look.fleece) score += 3;
  }
  return score;
}

/**
 * Against a green or olive base, opposites (orange, red-orange, red) score highest.
 * Neighbours such as yellow sit lower. Teal is kept out in blocked().
 */
function greenWheelScore(hat: Item): number {
  if (hat.pop === "orange" || hat.pop === "rust") return 9;
  if (hat.pop === "red" || hat.id === "hat-yankees") return 8;
  if (hat.pop === "yellow" || hat.pop === "mustard") return 3;
  if (!hat.pop) return 4;
  return 1;
}

/** Orange and rust lead. Red sits just under them. Teal stays available, under the neutrals. */
function navyWheelScore(hat: Item): number {
  if (hat.pop === "orange" || hat.pop === "rust") return 9;
  if (hat.pop === "red" || hat.id === "hat-yankees") return 6;
  if (!hat.pop) return 4;
  if (hat.pop === "teal") return 3;
  return 2;
}

export type HatLook = {
  tee?: Item | null;
  knit?: Item | null;
  fleece?: Item | null;
  coat?: Item | null;
};

function earthHatScore(hat: Item): number {
  if (hat.id === "hat-offwhite" || hat.id === "hat-noproblemo") return 8;
  if (!hat.pop) return 6;
  if (hat.pop === "orange" || hat.pop === "rust") return 4;
  if (hat.pop === "red") return 3;
  return 1;
}

/** Head-to-toe navy or blue, with no grey or earth piece to set against. */
function isTonalNavy(trousers: Trouser | null, look: HatLook): boolean {
  if (!isNavyBottom(trousers)) return false;
  const layers = [look.tee, look.knit, look.fleece, look.coat].filter((item): item is Item => item != null);
  if (layers.length === 0) return false;
  const tonal = new Set([
    "tee-blue",
    "tee-black",
    "knit-black-cardigan",
    "fleece-columbia",
    "knit-blue-melange-cardigan",
    "coat-reiss",
    "coat-barbour",
  ]);
  if (!layers.every((item) => tonal.has(item.id))) return false;
  return layers.some((item) => item.id === "tee-blue" || item.id === "fleece-columbia" || item.id === "coat-reiss");
}

function tonalHatScore(hat: Item): number {
  if (hat.id === "hat-black-beanie" || hat.id === "hat-offwhite" || hat.id === "hat-noproblemo") return 6;
  if (!hat.pop) return 5;
  if (hat.pop === "teal") return 3;
  return 2;
}

export function hatScore(trousers: Trouser | null, hat: Item, look: HatLook = {}): number {
  if (accentFamily(hat)) return 1;
  const earth = isEarthLayer(look.knit) || isEarthLayer(look.fleece) || isEarthLayer(look.coat);
  if (isGreenBase(trousers) && earth) return earthHatScore(hat);
  if (isGreenBase(trousers)) return greenWheelScore(hat);
  if (isTonalNavy(trousers, look) || (trousers?.id === "uniqlo-pleated-barrel-brown" && earth)) return tonalHatScore(hat);
  if (isNavyBottom(trousers)) return navyWheelScore(hat);
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && hat.id === "hat-green") return 5;
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && hat.id === "hat-yankees") return 4;
  if (trousers?.id === "black-herringbone" || trousers?.id === "grey-service-works" || isCharcoal(trousers)) return tonalHatScore(hat);
  if (hat.pop) return 2;
  return 3;
}

export function shoeScore(
  trousers: Trouser | null,
  shoes: Item,
  group: PairGroup = trousers?.group ?? "off-duty",
  look: { fleece?: Item | null } = {},
): number {
  if (trousers?.id === "black-herringbone") {
    if (shoes.id === "shoes-vivos") return 6;
    if (shoes.id === "shoes-galaxy" || shoes.id === "shoes-boots" || shoes.id === "shoes-brisbane") {
      return shoes.id === "shoes-galaxy" && look.fleece?.id === "fleece-rust" ? -2 : 0;
    }
  }
  if (trousers?.lounge && shoes.id === "shoes-brisbane") return -1;
  if (trousers?.lounge && (shoes.id === "shoes-vivos" || shoes.id === "shoes-galaxy")) return 5;
  if (trousers?.lounge && shoes.id === "shoes-boots") return isNavyBottom(trousers) ? 4 : 3;
  if (!trousers?.lounge && isNavyBottom(trousers) && shoes.id === "shoes-boots") return 6;
  if (
    (trousers?.id === "uniqlo-pleated-barrel-brown" || trousers?.id === "uniqlo-jersey-barrel-olive" || trousers?.greenMain) &&
    (shoes.id === "shoes-boots" || shoes.id === "shoes-brisbane")
  ) {
    return 5;
  }
  if (
    (trousers?.id === "black-herringbone" ||
      trousers?.id === "grey-service-works" ||
      trousers?.id === "uniqlo-wide-navy" ||
      trousers?.id === "uniqlo-wide-grey" ||
      isCharcoal(trousers)) &&
    shoes.id === "shoes-vivos"
  ) {
    return 5;
  }
  if (group === "off-duty" && shoes.id === "shoes-galaxy") return 4;
  return 2;
}

function orFallback<T extends Item>(items: T[], fallback: T[]): T[] {
  return items.length > 0 ? items : fallback;
}

function shown<T extends Item>(items: T[], group: PairGroup): T[] {
  return spreadVibes(items, group);
}

export function teeChoices(trousers: Trouser, knit: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = knit ? [knit] : [];
  const filtered = TEES.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(knit && washesOut(item, knit)),
  );
  return shown(
    orFallback(
      byScore(filtered, (item) => teeScore(trousers, item, group)),
      TEES.filter((item) => item.id === "tee-black"),
    ),
    group,
  );
}

export function knitChoices(trousers: Trouser, tee: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = tee ? [tee] : [];
  const filtered = KNITS.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(tee && washesOut(tee, item)),
  );
  return shown(
    orFallback(
      byScore(filtered, (item) => knitScore(trousers, tee, item, group)),
      KNITS.filter((item) => item.id === "knit-black-cardigan"),
    ),
    group,
  );
}

function midScore(trousers: Trouser | null, item: Item, tee: Item | null, group: PairGroup): number {
  if (item.jacket) {
    let score = 3;
    if (trousers?.id === "uniqlo-jersey-barrel-olive" || trousers?.greenMain) score += 4;
    if (group === "off-duty") score += 1;
    if (isNavyBottom(trousers) && (tee?.id === "tee-white" || tee?.id === "tee-cream")) score += 5;
    if (trousers?.id === "uniqlo-pleated-barrel-brown") score += 4;
    return score;
  }
  let score = knitScore(trousers, tee, item, group);
  if (isNavyBottom(trousers) && item.id === "fleece-rust") score += 8;
  if (trousers?.id === "edwin-jeans" && item.id === "fleece-cream") score += 5;
  if (trousers?.id === "edwin-jeans" && item.id === "fleece-columbia") score -= 6;
  if (item.id === "fleece-burgundy-boucle" && burgundyGround(trousers, tee)) score += 7;
  return score;
}

/** One fleece or one jacket, over a knit and under a coat. */
export function fleeceChoices(trousers: Trouser, tee: Item | null, knit: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = [tee, knit].filter((item): item is Item => item != null);
  const filtered = MID_LAYERS.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(tee && washesOut(tee, item)),
  );
  return shown(
    orFallback(
      byScore(filtered, (item) => midScore(trousers, item, tee, group)),
      MID_LAYERS.filter((item) => !item.pop),
    ),
    group,
  );
}

export function coatChoices(trousers: Trouser, look: CoatLook = {}): Coat[] {
  const group = look.group ?? trousers.group;
  return shown(byScore([...COATS], (item) => coatScore(trousers, item, look)), group);
}

export function hatChoices(
  trousers: Trouser,
  tee: Item | null,
  knit: Item | null,
  fleece: Item | null = null,
  coat: Item | null = null,
): Item[] {
  const chosen = [tee, knit, fleece, coat].filter((item): item is Item => item != null);
  const filtered = HATS.filter((item) => !blocked(trousers, chosen, item));
  const look: HatLook = { tee, knit, fleece, coat };
  return shown(
    orFallback(
      byScore(filtered, (item) => hatScore(trousers, item, look)),
      HATS.filter((item) => !item.pop),
    ),
    trousers.group,
  );
}

export type OutfitSelection = {
  trousers: Trouser | null;
  tee: Item | null;
  knit: Item | null;
  knitSkipped: boolean;
  fleece: Item | null;
  fleeceSkipped: boolean;
  coat: Coat | null;
  coatSkipped: boolean;
  hat: Item | null;
  hatSkipped: boolean;
  shoe: Item | null;
  sock: Sock | null;
  group: PairGroup;
};

function kept<T extends Item>(item: T | null, options: T[]): T | null {
  if (!item) return null;
  return options.some((option) => option.id === item.id) ? item : null;
}

export type Worn = {
  trousers: Trouser | null;
  tee: Item | null;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item | null;
  sock: Sock | null;
  group: PairGroup;
};

function present(items: Array<Item | null | undefined>): Item[] {
  return items.filter((item): item is Item => item != null);
}

/** A candidate pop is blocked when the outfit already has its one pop. */
function popBlocks(trousers: Trouser | null, chosen: Array<Item | null | undefined>, candidate: Item): boolean {
  return familyClash(trousers, chosen, candidate);
}

function preferring<T extends Item>(items: T[], trousers: Trouser | null, chosen: Array<Item | null | undefined>): T[] {
  const filtered = items.filter((item) => !popBlocks(trousers, chosen, item));
  return filtered.length > 0 ? filtered : items;
}

function openTees(group: PairGroup, knit: Item | null): Item[] {
  const filtered = TEES.filter((item) => !popBlocks(null, [knit], item)).filter((item) => !(knit && washesOut(item, knit)));
  return shown(
    orFallback(
      byScore(filtered, (item) => teeScore(null, item, group)),
      TEES.filter((item) => item.id === "tee-black"),
    ),
    group,
  );
}

function openKnits(group: PairGroup, tee: Item | null): Item[] {
  const filtered = KNITS.filter((item) => !popBlocks(null, [tee], item)).filter((item) => !(tee && washesOut(tee, item)));
  return shown(
    orFallback(
      byScore(filtered, (item) => knitScore(null, tee, item, group)),
      KNITS.filter((item) => item.id === "knit-black-cardigan"),
    ),
    group,
  );
}

function openFleeces(group: PairGroup, tee: Item | null, knit: Item | null): Item[] {
  const chosen = present([tee, knit]);
  const filtered = MID_LAYERS.filter((item) => !popBlocks(null, chosen, item)).filter((item) => !(tee && washesOut(tee, item)));
  return shown(
    orFallback(
      byScore(filtered, (item) => midScore(null, item, tee, group)),
      MID_LAYERS.filter((item) => !item.pop),
    ),
    group,
  );
}

function openHats(tee: Item | null, knit: Item | null, fleece: Item | null): Item[] {
  const chosen = present([tee, knit, fleece]);
  const filtered = HATS.filter((item) => !popBlocks(null, chosen, item));
  return shown(
    orFallback(
      byScore(filtered, (item) => hatScore(null, item)),
      HATS.filter((item) => !item.pop),
    ),
    "off-duty",
  );
}

function openShoes(group: PairGroup): Item[] {
  return shown(byScore([...SHOES], (item) => shoeScore(null, item, group)), group);
}

function agrees(trousers: Trouser, worn: Worn): boolean {
  const { group } = worn;
  if (worn.knit && !knitChoices(trousers, worn.tee, group).some((item) => item.id === worn.knit!.id)) return false;
  if (worn.tee && !teeChoices(trousers, worn.knit, group).some((item) => item.id === worn.tee!.id)) return false;
  if (worn.fleece && !fleeceChoices(trousers, worn.tee, worn.knit, group).some((item) => item.id === worn.fleece!.id)) return false;
  if (worn.hat && !hatChoices(trousers, worn.tee, worn.knit, worn.fleece).some((item) => item.id === worn.hat!.id)) return false;
  if (worn.shoe && !shoeChoices(trousers, group).some((item) => item.id === worn.shoe!.id)) return false;
  if (
    worn.sock &&
    !sockChoices({
      trousers,
      tee: worn.tee,
      knit: worn.knit,
      fleece: worn.fleece,
      hat: worn.hat,
      shoe: worn.shoe,
      group,
    }).some((item) => item.id === worn.sock!.id)
  ) {
    return false;
  }
  return true;
}

function agreementScore(trousers: Trouser, worn: Worn): number {
  const { group } = worn;
  let score = 0;
  if (worn.tee) score += teeScore(trousers, worn.tee, group);
  if (worn.knit) score += knitScore(trousers, worn.tee, worn.knit, group);
  if (worn.fleece) score += knitScore(trousers, worn.tee, worn.fleece, group);
  if (worn.coat) score += coatScore(trousers, worn.coat, { knit: worn.knit, fleece: worn.fleece, shoe: worn.shoe, group });
  if (worn.hat) {
    score += hatScore(trousers, worn.hat, { tee: worn.tee, knit: worn.knit, fleece: worn.fleece, coat: worn.coat });
  }
  if (worn.shoe) score += shoeScore(trousers, worn.shoe, group, { fleece: worn.fleece });
  if (worn.sock) {
    score += sockScore(
      { trousers, tee: worn.tee, knit: worn.knit, fleece: worn.fleece, hat: worn.hat, shoe: worn.shoe, group },
      worn.sock,
    );
  }
  if (group === "work" && trousers.group === "work") score += 6;
  if (group === "work" && trousers.occasionalWork) score -= 3;
  return score;
}

/** Trousers that can live with whatever is already chosen. Full list if nothing else is picked. */
export function trouserChoices(group: PairGroup, worn: Worn): Trouser[] {
  const pool = trousersFor(group);
  const fitting = pool.filter((trousers) => agrees(trousers, { ...worn, group }));
  return shown(
    byScore(fitting.length > 0 ? fitting : pool, (trousers) => agreementScore(trousers, { ...worn, group })),
    group,
  );
}

export function suggestedTees(worn: Worn): Item[] {
  const base = worn.trousers ? teeChoices(worn.trousers, worn.knit, worn.group) : openTees(worn.group, worn.knit);
  return preferring(base, worn.trousers, [worn.fleece, worn.hat, worn.sock]);
}

export function suggestedKnits(worn: Worn): Item[] {
  const base = worn.trousers ? knitChoices(worn.trousers, worn.tee, worn.group) : openKnits(worn.group, worn.tee);
  return preferring(base, worn.trousers, [worn.fleece, worn.hat, worn.sock]);
}

export function suggestedFleeces(worn: Worn): Item[] {
  const base = worn.trousers
    ? fleeceChoices(worn.trousers, worn.tee, worn.knit, worn.group)
    : openFleeces(worn.group, worn.tee, worn.knit);
  return preferring(base, worn.trousers, [worn.hat, worn.sock]);
}

export function suggestedCoats(worn: Worn): Coat[] {
  if (!worn.trousers) {
    return shown(
      byScore([...COATS], (coat) =>
        coatScore(null, coat, { knit: worn.knit, fleece: worn.fleece, shoe: worn.shoe, group: worn.group }),
      ),
      worn.group,
    );
  }
  return coatChoices(worn.trousers, { knit: worn.knit, fleece: worn.fleece, shoe: worn.shoe, group: worn.group });
}

export function suggestedHats(worn: Worn): Item[] {
  const base = worn.trousers
    ? hatChoices(worn.trousers, worn.tee, worn.knit, worn.fleece, worn.coat)
    : openHats(worn.tee, worn.knit, worn.fleece);
  return preferring(base, worn.trousers, [worn.sock]);
}

export function suggestedShoes(worn: Worn): Item[] {
  if (!worn.trousers) return openShoes(worn.group);
  return shoeChoices(worn.trousers, worn.group, worn.fleece);
}

export function suggestedSocks(worn: Worn): { suggested: Sock[]; more: Sock[] } {
  return sockGroups({
    trousers: worn.trousers,
    tee: worn.tee,
    knit: worn.knit,
    fleece: worn.fleece,
    hat: worn.hat,
    shoe: worn.shoe,
    group: worn.group,
  });
}

function reconcileOpen(state: OutfitSelection): OutfitSelection {
  const group = state.group;
  let tee = kept(state.tee, openTees(group, null));
  let knit = kept(state.knit, openKnits(group, tee));
  if (tee && knit && !openTees(group, knit).some((item) => item.id === tee!.id)) knit = null;
  tee = kept(tee, openTees(group, knit));
  const fleece = kept(state.fleece, openFleeces(group, tee, knit));
  const hat = kept(state.hat, openHats(tee, knit, fleece));
  const shoe = kept(state.shoe, openShoes(group));
  const sock = kept(state.sock, sockChoices({ trousers: null, tee, knit, fleece, hat, shoe, group }));
  return {
    trousers: null,
    tee,
    knit,
    knitSkipped: state.knit == null && state.knitSkipped,
    fleece,
    fleeceSkipped: state.fleece == null && state.fleeceSkipped,
    coat: state.coat,
    coatSkipped: state.coat == null && state.coatSkipped,
    hat,
    hatSkipped: state.hat == null && state.hatSkipped,
    shoe,
    sock,
    group,
  };
}

/** Keep later pieces that still fit. Drop a choice only when the new earlier piece rules it out. */
export function reconcile(state: OutfitSelection): OutfitSelection {
  const { trousers, group } = state;
  if (!trousers) return reconcileOpen(state);

  let tee = kept(state.tee, teeChoices(trousers, null, group));
  let knit = kept(state.knit, knitChoices(trousers, tee, group));
  if (tee && knit && !teeChoices(trousers, knit, group).some((item) => item.id === tee!.id)) knit = null;
  tee = kept(tee, teeChoices(trousers, knit, group));
  const knitSkipped = state.knit == null && state.knitSkipped;

  let fleece = kept(state.fleece, fleeceChoices(trousers, tee, knit, group));
  const fleeceSkipped = state.fleece == null && state.fleeceSkipped;

  const coat = kept(state.coat, coatChoices(trousers, { knit, fleece, shoe: state.shoe, group }));
  const coatSkipped = state.coat == null && state.coatSkipped;

  let hat = kept(state.hat, hatChoices(trousers, tee, knit, fleece));
  const hatSkipped = state.hat == null && state.hatSkipped;

  const shoe = kept(state.shoe, shoeChoices(trousers, group));
  const sock = kept(
    state.sock,
    sockChoices({ trousers, tee, knit, fleece, hat, shoe, group }),
  );

  return {
    trousers,
    tee,
    knit,
    knitSkipped,
    fleece,
    fleeceSkipped,
    coat,
    coatSkipped,
    hat,
    hatSkipped,
    shoe,
    sock,
    group,
  };
}

export function shoeChoices(trousers: Trouser, group: PairGroup = trousers.group, fleece: Item | null = null): Item[] {
  const filtered = SHOES.filter((item) => !(trousers.lounge && item.id === "shoes-brisbane"));
  return shown(
    orFallback(
      byScore(filtered, (item) => shoeScore(trousers, item, group, { fleece })),
      SHOES.filter((item) => item.id === "shoes-vivos"),
    ),
    group,
  );
}

export type SockLook = {
  trousers: Trouser | null;
  tee?: Item | null;
  knit?: Item | null;
  fleece?: Item | null;
  hat?: Item | null;
  shoe?: Item | null;
  group: PairGroup;
};

const LIGHT_SOCKS = new Set(["sock-milk", "sock-vanilla", "sock-earl-grey", "sock-latte", "sock-mint"]);

function isLightSock(sock: Sock): boolean {
  return LIGHT_SOCKS.has(sock.id) || luminance(sock.color) > 0.62;
}

export function sockAllowed(look: SockLook, sock: Sock): boolean {
  if (familyClash(look.trousers, [look.tee, look.knit, look.fleece, look.hat], sock)) return false;

  const shoe = look.shoe;
  if (shoe?.id === "shoes-galaxy") return true;

  if (look.group === "work") {
    if (sock.pop && !(sock.id === "sock-matcha" && look.trousers?.greenMain)) return false;
    if (isLightSock(sock) && !(sock.id === "sock-earl-grey" && (look.trousers?.id === "grey-service-works" || isCharcoal(look.trousers)))) return false;
  }
  return true;
}

function tonalBoost(look: SockLook, sock: Sock): number {
  let score = 0;
  const { trousers, knit, tee } = look;
  if (sock.id === "sock-matcha" && (trousers?.greenMain || trousers?.id === "uniqlo-jersey-barrel-olive")) score += 8;
  if (sock.id === "sock-ms-dark-green" && (trousers?.greenMain || trousers?.id === "uniqlo-jersey-barrel-olive")) score += 6;
  if (
    sock.id === "sock-earl-grey" &&
    (trousers?.id === "grey-service-works" ||
      trousers?.id === "uniqlo-wide-navy" ||
      trousers?.id === "uniqlo-wide-grey" ||
      trousers?.id === "vuori-joggers" ||
      trousers?.id === "edwin-jeans" ||
      isCharcoal(trousers))
  ) {
    score += 6;
  }
  if (
    (sock.id === "sock-latte" || sock.id === "sock-vanilla") &&
    (knit?.id === "knit-oatmeal" ||
      tee?.id === "tee-cream" ||
      tee?.id === "tee-white" ||
      trousers?.id === "uniqlo-pleated-barrel-brown" ||
      trousers?.id === "uniqlo-jersey-barrel-olive")
  ) {
    score += 5;
  }
  if (sock.id === "sock-mocha" && (trousers?.id === "uniqlo-pleated-barrel-brown" || trousers?.id === "uniqlo-jersey-barrel-olive")) {
    score += 4;
  }
  if (
    (sock.id === "sock-americano" || sock.id === "sock-ms-thick-black" || sock.id === "sock-ms-black-triangle") &&
    trousers?.id === "black-herringbone"
  ) {
    score += 3;
  }
  if (
    (sock.id === "sock-navy" || sock.id === "sock-ms-navy" || sock.id === "sock-ms-navy-triangle") &&
    (trousers?.colorName === "Navy" || trousers?.colorName === "Dark blue" || trousers?.colorName === "Blue")
  ) {
    score += 4;
  }
  if (
    (sock.id === "sock-navy" || sock.id === "sock-ms-navy" || sock.id === "sock-ms-navy-triangle") &&
    trousers?.id === "black-herringbone"
  ) {
    score += 6;
  }
  if (
    sock.id === "sock-ms-dark-green" &&
    look.shoe?.id === "shoes-boots" &&
    (trousers?.id === "uniqlo-wide-navy" || trousers?.id === "edwin-jeans")
  ) {
    score += 6;
  }
  return score;
}

export function sockScore(look: SockLook, sock: Sock): number {
  let score = tonalBoost(look, sock);
  const dark = !sock.pop && luminance(sock.color) < 0.4;
  if (dark) score += 3;
  if (look.group === "work" && dark) score += 3;
  if (look.group === "work" && (sock.thickness === "thin" || sock.thickness === "regular")) score += 1;

  const shoe = look.shoe?.id;
  if (shoe === "shoes-brisbane") {
    if (sock.thickness === "thin") score += 6;
    if (sock.thickness === "regular") score += 3;
    if (sock.id === "sock-mocha" || sock.id === "sock-americano") score += 8;
    if (sock.id === "sock-ms-thick-black") score += 5;
    if (sock.thickness === "thick" && sock.id !== "sock-mocha" && sock.id !== "sock-americano" && sock.id !== "sock-ms-thick-black") {
      score -= 2;
    }
  }
  if (shoe === "shoes-galaxy") {
    if (sock.id === "sock-milk") score += 20;
    if (sock.id === "sock-vanilla") score += 18;
    if (sock.thickness === "thick") score += 4;
    if (sock.id === "sock-ms-thick-black" || sock.id === "sock-americano") score += 3;
    if (sock.id === "sock-earl-grey" || sock.id === "sock-latte") score += 2;
    if (sock.thickness === "thin") score -= 1;
  }
  if (shoe === "shoes-boots") {
    if (sock.id === "sock-mocha" || sock.id === "sock-latte" || sock.id === "sock-americano") score += 3;
  }
  if (shoe === "shoes-vivos") {
    if (sock.id === "sock-americano" || sock.id === "sock-ms-thick-black" || sock.id === "sock-navy" || sock.id === "sock-ms-navy") {
      score += 4;
    }
  }
  score += complementSock(look, sock);
  score -= popPenalty(sock);
  return score;
}

/**
 * Off duty, with the pop still free, an opposite sock beats a plain dark sock.
 * Orange and rust lead on green and on navy. Red is the smaller lift.
 * Work keeps every pop sock out, so this adds nothing there.
 */
function complementSock(look: SockLook, sock: Sock): number {
  if (!sock.pop || look.group === "work") return 0;
  const pops = popsOf(look.trousers, [look.tee, look.knit, look.fleece, look.hat]);
  if (pops.length > 0) return 0;
  if (!isGreenBase(look.trousers) && !isNavyBottom(look.trousers)) return 0;
  if (sock.pop === "orange" || sock.pop === "rust") return 10;
  if (sock.pop === "red") return 9;
  return 0;
}

const SOCK_FALLBACK = SOCKS.filter((sock) =>
  ["sock-ms-thick-black", "sock-americano", "sock-navy", "sock-ms-navy"].includes(sock.id),
);

export function sockChoices(look: SockLook): Sock[] {
  const filtered = SOCKS.filter((sock) => sockAllowed(look, sock));
  return orFallback(
    byScore(filtered, (sock) => sockScore(look, sock)),
    SOCK_FALLBACK,
  );
}

export function sockGroups(look: SockLook): { suggested: Sock[]; more: Sock[] } {
  const ranked = sockChoices(look);
  if (ranked.length <= 8) return { suggested: ranked, more: [] };
  const best = sockScore(look, ranked[0]);
  let suggested = ranked.filter((sock) => sockScore(look, sock) >= best - 4);
  if (suggested.length < 4) suggested = ranked.slice(0, 4);
  suggested = spreadVibes(suggested, look.group);
  const covered = new Set(suggested.map((sock) => sock.id));
  const vibes = new Set(suggested.map((sock) => itemVibe(sock, look.group)));
  for (const sock of ranked) {
    const vibe = itemVibe(sock, look.group);
    if (vibes.has(vibe)) continue;
    suggested = [...suggested, sock];
    covered.add(sock.id);
    vibes.add(vibe);
  }
  const ids = covered;
  return { suggested, more: ranked.filter((sock) => !ids.has(sock.id)) };
}

export function lookVibe(group: PairGroup, trousers: Trouser | null, items: Item[]): Vibe {
  return outfitVibe(group, items, popsOf(trousers, items));
}

export function popLine(trousers: Trouser, items: Item[]): string {
  const pops = popsOf(trousers, items);
  const unique = [...new Set(pops)];
  if (unique.length === 0) return "Neutrals only.";
  return `One pop: ${unique[0]}.`;
}

export function trouserShape(trousers: Trouser | null): "slim" | "wide" | "barrel" | "jogger" {
  if (!trousers) return "slim";
  if (trousers.lounge || trousers.id === "vuori-joggers") return "jogger";
  if (trousers.id.includes("wide")) return "wide";
  if (trousers.id.includes("barrel")) return "barrel";
  return "slim";
}

export function coatLengthLabel(coat: Coat): string {
  return coat.length === "long" ? "Long, below the hip" : "Waist length";
}

/** The name on the card is the name in the wardrobe. Cloth texture is only for the drawing. */
export function sockDisplayName(sock: Sock): string {
  return sock.name;
}

export function displayName(item: Item): string {
  if (isCoat(item)) return `${item.name} · ${item.length === "long" ? "Long" : "Waist"}`;
  if (isSock(item)) return sockDisplayName(item);
  return item.name;
}

function spoken(item: Item): string {
  if (item.id === "uniqlo-wide-navy" || item.id === "uniqlo-wide-grey") return `${item.colorName} ${item.name.toLowerCase()}`;
  if (isCoat(item)) return `${item.name} (${item.length === "long" ? "long" : "waist length"})`;
  if (isSock(item)) return sockDisplayName(item);
  return item.name;
}

export function skippedLine(parts: string[]): string | null {
  const lines = parts.filter(Boolean);
  if (lines.length === 0) return null;
  return `${lines.join(". ")}.`;
}

export function outfitLine(items: Item[]): string {
  const names = items.map(spoken);
  const arriving = items.filter((item) => item.arriving).map(spoken);
  const sentence = `${names.join(", ")}.`;
  if (arriving.length === 0) return sentence;
  return `${sentence} Still on the way: ${arriving.join(", ")}.`;
}
