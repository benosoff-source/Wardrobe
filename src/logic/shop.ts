/**
 * What to buy next, read from the wardrobe that is actually loaded.
 * Pairing uses the area rule in outfit.ts. A neutral base keeps one strong colour.
 * A coloured base, such as the green cords, may take a further accent.
 * The Yankees cap is cream here: the small red logo is not a red accent.
 * The teal beanie stays teal. Cream may layer over cream, below a white tee.
 * Knits are chunky roll necks. New trousers are straight, inside the shoulder.
 */

import {
  COATS,
  HATS,
  KNITS,
  MID_LAYERS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  isCoat,
  isSock,
  isTrouser,
  type Coat,
  type Item,
  type Sock,
  type Texture,
  type Trouser,
} from "../data/wardrobe";
import {
  accentFamily,
  blocked,
  colourFamily,
  isGreenBase,
  isPatterned,
  knitScore,
  shoeScore,
  teeScore,
  trouserShape,
  washesOut,
  hatScore,
} from "./outfit";

export type ShopSource = {
  trousers: Trouser[];
  tees: Item[];
  knits: Item[];
  mid: Item[];
  coats: Coat[];
  hats: Item[];
  shoes: Item[];
  socks: Sock[];
};

export type ShopLook = {
  trousers: Trouser;
  tee: Item | null;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item | null;
  sock: Sock | null;
};

export type ShopKind = "colour" | "pattern" | "garment";

/** Works with many owned pieces, or a strong outfit with a few of them. */
export type ShopGroup = "versatile" | "match";

export type ShopSuggestion = {
  id: string;
  title: string;
  kind: ShopKind;
  group: ShopGroup;
  why: string;
  /** One line for the list. The longer why waits until the suggestion is opened. */
  line: string;
  piece: Item;
  look: ShopLook;
  /** Owned pieces this suggestion can legally sit with. */
  reach: number;
};

const POPS: Array<{ family: string; title: string; color: string; colorName: string; pop: Item["pop"] }> = [
  { family: "orange", title: "Orange chunky roll neck", color: "#D2691E", colorName: "Orange", pop: "orange" },
  { family: "rust", title: "Rust chunky roll neck", color: "#B85C38", colorName: "Rust", pop: "rust" },
  { family: "red", title: "Burgundy chunky roll neck", color: "#6B2C3E", colorName: "Burgundy", pop: "red" },
  { family: "yellow", title: "Mustard chunky roll neck", color: "#C5A035", colorName: "Mustard", pop: "mustard" },
  { family: "green", title: "Green chunky roll neck", color: "#2F4F2F", colorName: "Green", pop: "green" },
  { family: "teal", title: "Teal chunky roll neck", color: "#1F7A7A", colorName: "Teal", pop: "teal" },
];

export function liveWardrobe(): ShopSource {
  return {
    trousers: TROUSERS,
    tees: TEES,
    knits: KNITS,
    mid: MID_LAYERS,
    coats: COATS,
    hats: HATS,
    shoes: SHOES,
    socks: SOCKS,
  };
}

/** Yankees is cream. Everything else uses the outfit colour family. */
export function familyOf(item: Item): ReturnType<typeof colourFamily> {
  if (item.id === "hat-yankees") return colourFamily(ruleItem(item));
  return colourFamily(item);
}

function ruleItem(item: Item): Item {
  if (item.id !== "hat-yankees") return item;
  return { ...item, pop: undefined, colorName: "Cream" };
}

function ruled(item: Item): Item {
  return ruleItem(item);
}

export function lookFits(look: ShopLook): boolean {
  const items = [look.tee, look.knit, look.fleece, look.coat, look.hat, look.shoe, look.sock];
  const chosen: Item[] = [];
  const trousers = ruled(look.trousers) as Trouser;
  for (const item of items) {
    if (!item) continue;
    const piece = ruled(item);
    if (blocked(trousers, chosen, piece)) return false;
    chosen.push(piece);
  }
  return true;
}

function fits(trousers: Trouser, items: Array<Item | null | undefined>): boolean {
  return lookFits({
    trousers,
    tee: null,
    knit: null,
    fleece: null,
    coat: null,
    hat: null,
    shoe: null,
    sock: null,
    ...spread(items),
  });
}

function spread(items: Array<Item | null | undefined>): Partial<ShopLook> {
  const look: Partial<ShopLook> = {};
  for (const item of items) {
    if (!item) continue;
    if (isTrouser(item)) look.trousers = item;
    else if (isCoat(item)) look.coat = item;
    else if (isSock(item)) look.sock = item;
    else if (item.fleece || item.jacket) look.fleece = item;
    else if (item.id.startsWith("tee-")) look.tee = item;
    else if (item.id.startsWith("knit-")) look.knit = item;
    else if (item.id.startsWith("hat-")) look.hat = item;
    else if (item.id.startsWith("shoes-")) look.shoe = item;
  }
  return look;
}

function substantial(item: Item): boolean {
  return isTrouser(item) || isCoat(item) || Boolean(item.fleece || item.jacket) || item.id.startsWith("tee-") || item.id.startsWith("knit-");
}

function pieces(source: ShopSource): Item[] {
  return [...source.trousers, ...source.tees, ...source.knits, ...source.mid, ...source.coats, ...source.hats, ...source.shoes, ...source.socks];
}

function ownsFamily(source: ShopSource, family: string, onlySubstantial: boolean): boolean {
  return pieces(source).some((item) => (onlySubstantial ? substantial(item) : true) && familyOf(item) === family);
}

function isStrong(item: Item): boolean {
  const piece = ruled(item);
  return isPatterned(piece) || accentFamily(piece) != null;
}

function join(parts: string[]): string {
  const names = parts.filter(Boolean);
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function companions(look: ShopLook, piece: Item): string[] {
  const items = [look.trousers, look.tee, look.knit, look.hat].filter((item): item is Item => item != null && item.id !== piece.id);
  return items.map((item) => item.name);
}

function brief(look: ShopLook, piece: Item): string {
  const names = companions(look, piece).slice(0, 3);
  return names.length ? `With ${the(names)}` : "";
}

function the(names: string[]): string {
  return join(names.map((name) => `the ${name}`));
}

function areaNote(look: ShopLook, piece: Item): string {
  if (piece.id === look.trousers.id) {
    const accent = [look.knit, look.hat].find((item) => item != null && isStrong(item));
    if (!isStrong(look.trousers) && accent) return ` They are a neutral base, and the ${accent.name} is the one strong colour.`;
    return "";
  }
  if (isStrong(look.trousers) && look.hat && isStrong(look.hat) && !isStrong(piece)) {
    return ` The ${look.trousers.name} are the base colour, and the ${look.hat.name} is the small accent.`;
  }
  if (!isStrong(look.trousers) && isStrong(piece)) {
    return ` The ${look.trousers.name} are a neutral base, so this is the one strong colour.`;
  }
  return "";
}

function offDuty(trousers: Trouser[]): Trouser[] {
  return trousers.filter((item) => item.group === "off-duty" || item.alsoOffDuty);
}

function trouserRank(trousers: Trouser, piece: Item): number {
  if (!fits(trousers, [piece])) return -100;
  let score = 0;
  const shape = trouserShape(trousers);
  if (shape === "slim") score += 6;
  else if (shape === "jogger") score += 1;
  if (trousers.lounge) score -= 3;
  if (!isStrong(trousers)) score += 4;
  if (familyOf(trousers) !== familyOf(piece)) score += 2;
  return score;
}

function teeRank(trousers: Trouser, tee: Item, knit: Item | null): number {
  let score = teeScore(trousers, tee, "off-duty", knit);
  if (familyOf(tee) === familyOf(trousers)) score += 3;
  if (knit && familyOf(knit) === "cream") {
    if (tee.id === "tee-white") score += 2;
    else if (familyOf(tee) === "cream") score -= 6;
  }
  return score;
}

function teeOrder(a: Item, b: Item, trousers: Trouser, knit: Item | null): number {
  const score = teeRank(trousers, b, knit) - teeRank(trousers, a, knit);
  if (score !== 0) return score;
  if (a.id === "tee-white") return -1;
  if (b.id === "tee-white") return 1;
  return 0;
}

function knitRank(trousers: Trouser, knit: Item): number {
  let score = knitScore(trousers, null, knit, "off-duty");
  if (/shirt/i.test(knit.name)) score -= 8;
  if (familyOf(trousers) === "cream" && knit.pop) score += 18;
  return score;
}

type HatBias = "echo" | "accent" | "neutral" | "yankees";

function hatRank(hat: Item, trousers: Trouser, tee: Item | null, knit: Item | null, bias: HatBias, focus: Item): number {
  let score = hatScore(trousers, hat, { tee, knit });
  if (bias === "echo" && familyOf(hat) === familyOf(focus)) score += 12;
  if (bias === "accent" && (hat.pop === "orange" || hat.pop === "rust")) score += 12;
  if (bias === "yankees" && hat.id === "hat-yankees") score += 14;
  if (bias === "neutral" && !isStrong(hat)) score += 8;
  return score;
}

function sockRank(sock: Sock, shoe: Item | null, piece: Item): number {
  let score = sock.pop ? 0 : 3;
  if (familyOf(sock) === familyOf(piece)) score += 2;
  if (shoe?.id === "shoes-galaxy" && (sock.id === "sock-milk" || sock.id === "sock-vanilla")) score += 4;
  if (shoe?.id === "shoes-boots" && familyOf(sock) === "brown") score += 3;
  if (shoe?.id === "shoes-vivos" && !sock.pop) score += 2;
  return score;
}

function bestLook(source: ShopSource, piece: Item, role: "knit" | "trousers", bias: HatBias): { look: ShopLook | null; scores: Map<string, number> } {
  const trousers = role === "trousers" ? [piece as Trouser] : [...offDuty(source.trousers)].sort((a, b) => trouserRank(b, piece) - trouserRank(a, piece)).slice(0, 8);
  const scores = new Map<string, number>();
  let best: { look: ShopLook; score: number } | null = null;
  for (const pair of trousers) {
    const knits = role === "knit" ? [piece] : [...source.knits].sort((a, b) => knitRank(pair, b) - knitRank(pair, a)).slice(0, 4);
    for (const knit of knits) {
      const tees = [...source.tees]
        .filter((tee) => !(knit && washesOut(tee, knit)))
        .sort((a, b) => teeOrder(a, b, pair, knit))
        .slice(0, 4);
      for (const tee of tees) {
        const hats = [
          ...[...source.hats].sort((a, b) => hatRank(b, pair, tee, knit, bias, piece) - hatRank(a, pair, tee, knit, bias, piece)).slice(0, 4),
          null,
        ];
        for (const hat of hats) {
          const shoes = [...source.shoes].sort((a, b) => shoeScore(pair, b, "off-duty") - shoeScore(pair, a, "off-duty")).slice(0, 4);
          for (const shoe of [...shoes, null]) {
            const socks = [...source.socks].sort((a, b) => sockRank(b, shoe, piece) - sockRank(a, shoe, piece)).slice(0, 4);
            for (const sock of [...socks, null]) {
              const look: ShopLook = { trousers: pair, tee, knit, fleece: null, coat: null, hat, shoe, sock };
              if (!lookFits(look)) continue;
              const score =
                trouserRank(pair, role === "knit" ? piece : knit) +
                teeRank(pair, tee, knit) +
                (role === "trousers" ? knitRank(pair, knit) : 0) +
                (hat ? hatRank(hat, pair, tee, knit, bias, piece) : 0) +
                (shoe ? shoeScore(pair, shoe, "off-duty") : 0) +
                (sock ? sockRank(sock, shoe, piece) : 0);
              const previous = scores.get(pair.id) ?? Number.NEGATIVE_INFINITY;
              if (score > previous) scores.set(pair.id, score);
              if (!best || score > best.score) best = { look, score };
            }
          }
        }
      }
    }
  }
  return { look: best?.look ?? null, scores };
}

/**
 * Many partners and no standout outfit: versatile.
 * A clear best outfit, or only a few partners: a strong match, and the outfit is shown.
 */
/** A strong match uses a coloured piece he already owns. Otherwise a wide reach is the versatile group. */
function isStrongMatch(look: ShopLook, piece: Item): boolean {
  if (look.trousers.id !== piece.id && isStrong(look.trousers)) return true;
  if (look.knit && look.knit.id !== piece.id && isStrong(look.knit)) return true;
  if (look.hat && isStrong(look.hat) && familyOf(look.hat) !== familyOf(piece)) return true;
  return false;
}

function groupFor(reach: number, look: ShopLook, piece: Item): ShopGroup {
  if (isStrongMatch(look, piece)) return "match";
  if (reach >= 4) return "versatile";
  return "match";
}

function partnerReach(source: ShopSource, piece: Item, role: "knit" | "trousers", scores: Map<string, number>): number {
  if (role === "knit") return scores.size;
  const trousers = piece as Trouser;
  return [...source.knits, ...source.tees, ...source.mid].filter((item) => !/\bshirts?\b/i.test(item.name) && fits(trousers, [item])).length;
}

function otherTrousers(source: ShopSource, look: ShopLook, piece: Item): Trouser[] {
  const worn = [look.tee, look.knit, look.hat, look.shoe, look.sock].filter((item): item is Item => item != null && item.id !== piece.id);
  return offDuty(source.trousers)
    .filter((item) => item.id !== look.trousers.id && lookFits({ ...look, trousers: item }))
    .filter((item) => fits(item, worn))
    .slice(0, 2);
}

function knitItem(id: string, name: string, color: string, colorName: string, texture: Texture, pop?: Item["pop"], patterned?: boolean): Item {
  return {
    id,
    name,
    color,
    colorName,
    texture,
    ...(pop ? { pop } : {}),
    ...(patterned ? { patterned: true } : {}),
  };
}

function suggestKnit(source: ShopSource, id: string, title: string, piece: Item, kind: ShopKind, bias: HatBias, why: (look: ShopLook) => string): ShopSuggestion | null {
  if (/\b(shirts?|oxfords?|button-downs?|overshirts?)\b/i.test(title)) return null;
  if (!/chunky roll neck/i.test(title)) return null;
  const found = bestLook(source, piece, "knit", bias);
  if (!found.look) return null;
  const reach = partnerReach(source, piece, "knit", found.scores);
  return {
    id,
    title,
    kind,
    group: groupFor(reach, found.look, piece),
    why: why(found.look),
    line: brief(found.look, piece),
    piece,
    look: found.look,
    reach,
  };
}

function colourSuggestions(source: ShopSource): ShopSuggestion[] {
  const found: ShopSuggestion[] = [];
  for (const pop of POPS) {
    if (ownsFamily(source, pop.family, true)) continue;
    const piece = knitItem(`knit-suggest-${pop.family}`, pop.title, pop.color, pop.colorName, "knit", pop.pop);
    const suggestion = suggestKnit(source, `colour-${pop.family}`, pop.title, piece, "colour", "echo", (look) => {
      const accents = [...source.hats, ...source.socks].filter((item) => familyOf(item) === pop.family);
      const where = accents.length ? `${pop.colorName} is only in ${the(accents.map((item) => item.name))}.` : `${pop.colorName} is not in the wardrobe.`;
      const teal = pop.family === "teal" ? " It counts as a colour, not a navy neutral." : "";
      const also = otherTrousers(source, look, piece);
      const alsoLine = also.length ? ` It also sits with ${the(also.map((item) => item.name))}.` : "";
      return `${where}${teal} A chunky roll neck in this colour goes with ${the(companions(look, piece))}.${areaNote(look, piece)}${alsoLine}`;
    });
    if (suggestion) found.push(suggestion);
  }
  return found;
}

function camelSuggestion(source: ShopSource): ShopSuggestion | null {
  if (source.trousers.some((item) => familyOf(item) === "cream")) return null;
  const piece: Trouser = {
    id: "suggest-camel-trousers",
    name: "Camel or stone trousers",
    color: "#C4A574",
    colorName: "Camel",
    texture: "weave",
    group: "off-duty",
    caption: "Straight leg, inside the shoulder.",
  };
  if (trouserShape(piece) !== "slim") return null;
  const found = bestLook(source, piece, "trousers", "yankees");
  if (!found.look) return null;
  const look = found.look;
  const reach = partnerReach(source, piece, "trousers", found.scores);
  const creams = [...source.tees, ...source.knits, ...source.mid].filter((item) => familyOf(item) === "cream");
  const have = creams.length ? ` White, cream and oatmeal are already in ${the(creams.map((item) => item.name))}.` : "";
  const yankees = look.hat?.id === "hat-yankees" ? " The Yankees cap is cream: the small red logo is not a red accent." : "";
  return {
    id: "trousers-camel",
    title: piece.name,
    kind: "garment",
    group: groupFor(reach, look, piece),
    piece,
    look,
    reach,
    line: brief(look, piece),
    why: `There are no camel or stone trousers.${have} A straight leg stays inside the shoulder. They go with ${the(companions(look, piece))}.${areaNote(look, piece)}${yankees}`,
  };
}

function greenCheckAccent(source: ShopSource, cords: Trouser, orange: Item, piece: Item): string {
  const tees = source.tees;
  const shoes = [...source.shoes, null];
  const socks = [...source.socks.slice(0, 4), null];
  for (const tee of tees) {
    for (const shoe of shoes) {
      for (const sock of socks) {
        const trial: ShopLook = { trousers: cords, tee, knit: piece, fleece: null, coat: null, hat: orange, shoe, sock };
        if (!lookFits(trial)) continue;
        return ` On the ${cords.name}, the check stays in that green, so the ${orange.name} still fits.`;
      }
    }
  }
  return "";
}

function checkSuggestion(source: ShopSource): ShopSuggestion | null {
  const cloth = pieces(source).filter(substantial);
  if (cloth.some((item) => isPatterned(item))) return null;
  const green = ownsFamily(source, "green", true);
  const piece = green
    ? knitItem("knit-suggest-check", "Green check chunky roll neck", "#2F4F2F", "Green", "check", "green", true)
    : knitItem("knit-suggest-check", "Navy check chunky roll neck", "#1F2A44", "Navy", "check", undefined, true);
  return suggestKnit(source, "pattern-check", piece.name, piece, "pattern", green ? "echo" : "neutral", (look) => {
    const herringbone = cloth.find((item) => item.texture === "herringbone" || /herringbone/i.test(item.name));
    const near = herringbone ? ` The ${herringbone.name} is the nearest pattern, and it is not a check.` : "";
    const cords = source.trousers.find((item) => isGreenBase(item));
    const orange = source.hats.find((item) => item.id === "hat-orange");
    const accent = cords && orange && green ? greenCheckAccent(source, cords, orange, piece) : "";
    return `Nothing you own is a check or a plaid.${near} A chunky roll neck in this check goes with ${the(companions(look, piece))}.${areaNote(look, piece)}${accent}`;
  });
}

function cableSuggestion(source: ShopSource): ShopSuggestion | null {
  const cloth = pieces(source).filter(substantial);
  if (cloth.some((item) => item.texture === "cable" || /cable/i.test(`${item.name} ${item.colorName}`))) return null;
  const piece = knitItem("knit-suggest-cable", "Cream cable chunky roll neck", "#EFE6D2", "Cream", "cable");
  return suggestKnit(source, "pattern-cable", piece.name, piece, "pattern", "accent", (look) => {
    const examples = source.knits.filter((item) => !/cable|shirt/i.test(item.name)).slice(0, 3).map((item) => item.name);
    const known = examples.length ? `, including ${the(examples)}` : "";
    const layer = creamLayer(source, look.trousers, piece);
    return `None of the knits are cable${known}. A cream cable chunky roll neck goes with ${the(companions(look, piece))}.${areaNote(look, piece)}${layer}`;
  });
}

function creamLayer(source: ShopSource, trousers: Trouser, knit: Item): string {
  const white = source.tees.find((item) => item.id === "tee-white");
  const cream = source.tees.find((item) => item.id === "tee-cream");
  const fleece = source.mid.find((item) => item.id === "fleece-cream");
  if (!white || !cream) return "";
  const creamLook: ShopLook = {
    trousers,
    tee: cream,
    knit,
    fleece: null,
    coat: null,
    hat: null,
    shoe: null,
    sock: null,
  };
  if (!lookFits(creamLook)) return "";
  if (teeRank(trousers, white, knit) <= teeRank(trousers, cream, knit)) return "";
  const fleeceLine =
    fleece && lookFits({ ...creamLook, knit: null, fleece })
      ? ` The ${fleece.name} over the ${cream.name} works the same way.`
      : "";
  return ` The ${cream.name} can sit under it. That ranks below the ${white.name}, and it is not blocked.${fleeceLine}`;
}

function stripeSuggestion(source: ShopSource): ShopSuggestion | null {
  const cloth = pieces(source).filter(substantial);
  if (cloth.some((item) => item.texture === "stripe" || /\bstripes?\b/i.test(`${item.name} ${item.colorName}`))) return null;
  const piece = knitItem("knit-suggest-stripe", "Navy stripe chunky roll neck", "#1F2A44", "Navy", "stripe", undefined, true);
  return suggestKnit(source, "pattern-stripe", piece.name, piece, "pattern", "neutral", (look) => {
    const socks = source.socks.filter((item) => item.texture === "stripe" || item.accentTexture === "stripe" || /\bstripes?\b/i.test(item.name));
    const where = socks.length ? `Stripes only show on ${the(socks.map((item) => item.name))}.` : "There is no stripe in the wardrobe.";
    return `${where} A navy stripe chunky roll neck goes with ${the(companions(look, piece))}.${areaNote(look, piece)}`;
  });
}

/** An owned or ordered piece that already fills this gap. Arriving counts. */
export function coveringItem(id: string, source: ShopSource): Item | null {
  const cloth = pieces(source).filter(substantial);
  if (id.startsWith("colour-")) {
    const family = id.slice("colour-".length);
    return cloth.find((item) => familyOf(item) === family) ?? null;
  }
  if (id === "trousers-camel") return source.trousers.find((item) => familyOf(item) === "cream") ?? null;
  if (id === "pattern-check") return cloth.find((item) => isPatterned(item)) ?? null;
  if (id === "pattern-cable") return cloth.find((item) => item.texture === "cable" || /cable/i.test(`${item.name} ${item.colorName}`)) ?? null;
  if (id === "pattern-stripe") return cloth.find((item) => item.texture === "stripe" || /\bstripes?\b/i.test(`${item.name} ${item.colorName}`)) ?? null;
  return null;
}

export function shoppingInsights(source: ShopSource = liveWardrobe()): ShopSuggestion[] {
  const suggestions = [...colourSuggestions(source)];
  const camel = camelSuggestion(source);
  if (camel) suggestions.push(camel);
  for (const extra of [checkSuggestion(source), cableSuggestion(source), stripeSuggestion(source)]) {
    if (extra) suggestions.push(extra);
  }
  return suggestions;
}
