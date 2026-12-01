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

/** One pop in the whole outfit. A green or olive pair does not use that pop. */
export function blocked(trousers: Trouser, chosen: Item[], candidate: Item): boolean {
  if (candidate.id === "knit-grey" && trousers.noGreyJumper) return true;
  if ((trousers.skipGreenCap || isGreenBase(trousers)) && candidate.id === "hat-green") return true;
  if ((trousers.greenMain || trousers.skipGreenCap) && candidate.id === "tee-green") return true;
  if (isGreenBase(trousers) && candidate.pop === "teal") return true;
  const pops = popsOf(trousers, chosen);
  if (candidate.pop && pops.length > 0) return true;
  return false;
}

export function washesOut(tee: Item, knit: Item): boolean {
  if (tee.id === "tee-cream" && knit.id === "fleece-cream") return true;
  if (tee.id === "tee-cream" && knit.id === "knit-oatmeal") return true;
  if (tee.id === "tee-blue" && knit.id === "fleece-columbia") return true;
  if (tee.id === "tee-blue" && knit.id === "knit-passenger") return true;
  if (tee.id === "tee-green" && knit.id === "knit-olive-cardigan") return true;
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
  if (tee.pop) score -= 1;
  return score;
}

export function knitScore(trousers: Trouser | null, tee: Item | null, knit: Item, group: PairGroup = trousers?.group ?? "off-duty"): number {
  let score = 0;
  if (knit.id === "knit-grey") score += 12;
  if (knit.favourite) score += 2;
  if (trousers?.id === "uniqlo-jersey-barrel-olive" && knit.id === "knit-oatmeal") score += 6;
  if (trousers?.id === "grey-service-works" && (knit.pop === "yellow" || knit.pop === "mustard")) score += 5;
  if (trousers?.lounge && (knit.pop === "mustard" || knit.pop === "yellow")) score += 5;
  if (tee?.id === "tee-white" && knit.id === "knit-grey") score += 3;
  if (tee?.id === "tee-black" && knit.id === "knit-grey") score += 3;
  if (tee?.id === "tee-black" && (knit.pop === "yellow" || knit.pop === "orange" || knit.pop === "mustard")) score += 2;
  if (tee?.id === "tee-white" && (knit.pop === "orange" || knit.pop === "yellow" || knit.pop === "mustard")) score += 2;
  if (group === "work" && knit.occasionalWork) score -= 3;
  if (knit.pop) score -= 1;
  return score;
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
  else if (trousers?.id === "grey-service-works" && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.greenMain && (coat.id === "coat-sheepskin" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.id === "uniqlo-pleated-barrel-brown" && coat.id === "coat-sheepskin") score = 6;
  else if (trousers?.id === "uniqlo-jersey-barrel-olive" && coat.id === "coat-sheepskin") score = 5;
  else if ((trousers?.id === "edwin-jeans" || trousers?.id === "uniqlo-wide-navy") && coat.id === "coat-reiss") score = 5;
  else if (trousers?.id === "uniqlo-wide-grey" && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;
  else if (trousers?.lounge && (coat.id === "coat-barbour" || coat.id === "coat-reiss")) score = 5;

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

export function hatScore(trousers: Trouser | null, hat: Item): number {
  if (isGreenBase(trousers)) return greenWheelScore(hat);
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && hat.id === "hat-green") return 5;
  if (trousers?.id === "uniqlo-pleated-barrel-brown" && hat.id === "hat-yankees") return 4;
  if ((trousers?.id === "uniqlo-wide-navy" || trousers?.id === "vuori-joggers") && hat.id === "hat-teal") return 5;
  if (trousers?.id === "edwin-jeans" && hat.id === "hat-orange") return 3;
  if (hat.pop) return 2;
  return 3;
}

export function shoeScore(trousers: Trouser | null, shoes: Item, group: PairGroup = trousers?.group ?? "off-duty"): number {
  if (trousers?.lounge && shoes.id === "shoes-brisbane") return -1;
  if (trousers?.lounge && (shoes.id === "shoes-vivos" || shoes.id === "shoes-galaxy")) return 5;
  if (trousers?.lounge && shoes.id === "shoes-boots") return 3;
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
      trousers?.id === "uniqlo-wide-grey") &&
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

export function teeChoices(trousers: Trouser, knit: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = knit ? [knit] : [];
  const filtered = TEES.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(knit && washesOut(item, knit)),
  );
  return orFallback(
    byScore(filtered, (item) => teeScore(trousers, item, group)),
    TEES.filter((item) => item.id === "tee-black"),
  );
}

export function knitChoices(trousers: Trouser, tee: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = tee ? [tee] : [];
  const filtered = KNITS.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(tee && washesOut(tee, item)),
  );
  return orFallback(
    byScore(filtered, (item) => knitScore(trousers, tee, item, group)),
    KNITS.filter((item) => item.id === "knit-black-cardigan"),
  );
}

function midScore(trousers: Trouser | null, item: Item, tee: Item | null, group: PairGroup): number {
  if (item.jacket) {
    let score = 3;
    if (trousers?.id === "uniqlo-jersey-barrel-olive" || trousers?.greenMain) score += 4;
    if (group === "off-duty") score += 1;
    return score;
  }
  return knitScore(trousers, tee, item, group);
}

/** One fleece or one jacket, over a knit and under a coat. */
export function fleeceChoices(trousers: Trouser, tee: Item | null, knit: Item | null, group: PairGroup = trousers.group): Item[] {
  const chosen = [tee, knit].filter((item): item is Item => item != null);
  const filtered = MID_LAYERS.filter((item) => !blocked(trousers, chosen, item)).filter(
    (item) => !(tee && washesOut(tee, item)),
  );
  return orFallback(
    byScore(filtered, (item) => midScore(trousers, item, tee, group)),
    MID_LAYERS.filter((item) => !item.pop),
  );
}

export function coatChoices(trousers: Trouser, look: CoatLook = {}): Coat[] {
  return byScore([...COATS], (item) => coatScore(trousers, item, look));
}

export function hatChoices(trousers: Trouser, tee: Item | null, knit: Item | null, fleece: Item | null = null): Item[] {
  const chosen = [tee, knit, fleece].filter((item): item is Item => item != null);
  const filtered = HATS.filter((item) => !blocked(trousers, chosen, item));
  return orFallback(
    byScore(filtered, (item) => hatScore(trousers, item)),
    HATS.filter((item) => !item.pop),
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
  if (!candidate.pop) return false;
  const pops = popsOf(trousers, chosen);
  if (candidate.id === "sock-matcha") {
    const foreign = pops.filter((pop) => pop !== "green");
    if (foreign.length > 0) return true;
    if (pops.includes("green") && !trousers?.greenMain) return true;
    return false;
  }
  if (isGreenBase(trousers) && candidate.pop === "teal") return true;
  return pops.length > 0;
}

function preferring<T extends Item>(items: T[], trousers: Trouser | null, chosen: Array<Item | null | undefined>): T[] {
  const filtered = items.filter((item) => !popBlocks(trousers, chosen, item));
  return filtered.length > 0 ? filtered : items;
}

function openTees(group: PairGroup, knit: Item | null): Item[] {
  const filtered = TEES.filter((item) => !popBlocks(null, [knit], item)).filter((item) => !(knit && washesOut(item, knit)));
  return orFallback(
    byScore(filtered, (item) => teeScore(null, item, group)),
    TEES.filter((item) => item.id === "tee-black"),
  );
}

function openKnits(group: PairGroup, tee: Item | null): Item[] {
  const filtered = KNITS.filter((item) => !popBlocks(null, [tee], item)).filter((item) => !(tee && washesOut(tee, item)));
  return orFallback(
    byScore(filtered, (item) => knitScore(null, tee, item, group)),
    KNITS.filter((item) => item.id === "knit-black-cardigan"),
  );
}

function openFleeces(group: PairGroup, tee: Item | null, knit: Item | null): Item[] {
  const chosen = present([tee, knit]);
  const filtered = MID_LAYERS.filter((item) => !popBlocks(null, chosen, item)).filter((item) => !(tee && washesOut(tee, item)));
  return orFallback(
    byScore(filtered, (item) => midScore(null, item, tee, group)),
    MID_LAYERS.filter((item) => !item.pop),
  );
}

function openHats(tee: Item | null, knit: Item | null, fleece: Item | null): Item[] {
  const chosen = present([tee, knit, fleece]);
  const filtered = HATS.filter((item) => !popBlocks(null, chosen, item));
  return orFallback(
    byScore(filtered, (item) => hatScore(null, item)),
    HATS.filter((item) => !item.pop),
  );
}

function openShoes(group: PairGroup): Item[] {
  return byScore([...SHOES], (item) => shoeScore(null, item, group));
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
  if (worn.hat) score += hatScore(trousers, worn.hat);
  if (worn.shoe) score += shoeScore(trousers, worn.shoe, group);
  if (worn.sock) {
    score += sockScore(
      { trousers, tee: worn.tee, knit: worn.knit, fleece: worn.fleece, hat: worn.hat, shoe: worn.shoe, group },
      worn.sock,
    );
  }
  return score;
}

/** Trousers that can live with whatever is already chosen. Full list if nothing else is picked. */
export function trouserChoices(group: PairGroup, worn: Worn): Trouser[] {
  const pool = trousersFor(group);
  const fitting = pool.filter((trousers) => agrees(trousers, { ...worn, group }));
  return byScore(fitting.length > 0 ? fitting : pool, (trousers) => agreementScore(trousers, { ...worn, group }));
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
    return byScore([...COATS], (coat) =>
      coatScore(null, coat, { knit: worn.knit, fleece: worn.fleece, shoe: worn.shoe, group: worn.group }),
    );
  }
  return coatChoices(worn.trousers, { knit: worn.knit, fleece: worn.fleece, shoe: worn.shoe, group: worn.group });
}

export function suggestedHats(worn: Worn): Item[] {
  const base = worn.trousers
    ? hatChoices(worn.trousers, worn.tee, worn.knit, worn.fleece)
    : openHats(worn.tee, worn.knit, worn.fleece);
  return preferring(base, worn.trousers, [worn.sock]);
}

export function suggestedShoes(worn: Worn): Item[] {
  if (!worn.trousers) return openShoes(worn.group);
  return shoeChoices(worn.trousers, worn.group);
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

export function shoeChoices(trousers: Trouser, group: PairGroup = trousers.group): Item[] {
  const filtered = SHOES.filter((item) => !(trousers.lounge && item.id === "shoes-brisbane"));
  return orFallback(
    byScore(filtered, (item) => shoeScore(trousers, item, group)),
    SHOES.filter((item) => item.id === "shoes-vivos"),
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

/**
 * Matcha may sit with the green cords (it tones, it is not a second pop)
 * and may be the muted pop when nothing else is. Any other pop blocks it.
 */
function matchaAllowed(look: SockLook, pops: PopKind[]): boolean {
  const foreign = pops.filter((pop) => pop !== "green");
  if (foreign.length > 0) return false;
  if (pops.includes("green") && !look.trousers?.greenMain) return false;
  return true;
}

export function sockAllowed(look: SockLook, sock: Sock): boolean {
  if (isGreenBase(look.trousers) && sock.pop === "teal") return false;
  const pops = popsOf(look.trousers, [look.tee, look.knit, look.fleece, look.hat]);
  if (sock.id === "sock-matcha") {
    if (!matchaAllowed(look, pops)) return false;
  } else if (sock.pop && pops.length > 0) {
    return false;
  }

  const shoe = look.shoe;
  if (shoe?.id === "shoes-galaxy") return true;

  if (look.group === "work") {
    if (sock.pop && !(sock.id === "sock-matcha" && look.trousers?.greenMain)) return false;
    if (isLightSock(sock) && !(sock.id === "sock-earl-grey" && look.trousers?.id === "grey-service-works")) return false;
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
      trousers?.id === "edwin-jeans")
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
  if (sock.pop) score -= 1;
  return score;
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
  const ids = new Set(suggested.map((sock) => sock.id));
  return { suggested, more: ranked.filter((sock) => !ids.has(sock.id)) };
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
  if (trousers.id === "uniqlo-wide-navy" || trousers.id === "uniqlo-wide-grey") return "wide";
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
