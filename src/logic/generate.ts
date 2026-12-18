import {
  COATS,
  FLEECES,
  HATS,
  JACKETS,
  KNITS,
  MID_LAYERS,
  SHOES,
  TEES,
  TROUSERS,
  type Coat,
  type Item,
  type PairGroup,
  type Sock,
  type Trouser,
} from "../data/wardrobe";
import {
  blocked,
  coatChoices,
  coatScore,
  fleeceChoices,
  hatChoices,
  hatScore,
  knitChoices,
  knitScore,
  reconcile,
  shoeChoices,
  shoeScore,
  sockChoices,
  sockScore,
  teeChoices,
  teeScore,
  washesOut,
  type OutfitSelection,
  type SockLook,
} from "./outfit";

/** Smart, smart casual, and casual. Work and off duty stay the builder's own split. */
export type OutfitCategory = "smart" | "smart-casual" | "casual";

export const OUTFIT_CATEGORIES = ["smart", "smart-casual", "casual"] as const satisfies readonly OutfitCategory[];

export const CATEGORY_LABELS: Record<OutfitCategory, string> = {
  smart: "Smart",
  "smart-casual": "Smart casual",
  casual: "Casual",
};

export type GeneratedOutfit = {
  category: OutfitCategory;
  group: PairGroup;
  trousers: Trouser;
  tee: Item;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item;
  sock: Sock;
  signature: string;
};

export type CategoryWardrobe = {
  trousers: Trouser[];
  tees: Item[];
  knits: Item[];
  mids: Item[];
  coats: Coat[];
  hats: Item[];
  shoes: Item[];
};

const CAP_IDS = new Set(["hat-noproblemo", "hat-orange", "hat-green", "hat-yankees"]);

const JEAN_OR_SWEAT = new Set([
  "edwin-jeans",
  "edwin-wide-jeans",
  "edwin-wide-light",
  "uniqlo-wide-navy",
  "uniqlo-wide-grey",
  "vuori-joggers",
]);

const RELAXED_SMART = new Set([
  "banana-republic-aiden",
  "dark-green-cords",
  "uniqlo-jersey-barrel-olive",
  "uniqlo-pleated-barrel-brown",
  "uniqlo-barrel-natural",
  "uniqlo-pleated-wide-grey",
]);

type Draft = GeneratedOutfit & { score: number };

function byIds<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[] {
  return ids.flatMap((id) => {
    const found = items.find((item) => item.id === id);
    return found ? [found] : [];
  });
}

function groupFor(category: OutfitCategory): PairGroup {
  return category === "smart" ? "work" : "off-duty";
}

/** Pieces a category may use. Loungewear stays out of smart and smart casual. */
export function wardrobeFor(category: OutfitCategory): CategoryWardrobe {
  if (category === "smart") {
    return {
      trousers: byIds(TROUSERS, ["black-herringbone", "grey-service-works", "dark-green-cords", "banana-republic-aiden"]),
      tees: [...TEES],
      knits: KNITS.filter((item) => !item.pop && item.id !== "knit-blue-melange-cardigan"),
      mids: byIds(MID_LAYERS, ["jacket-navy-blazer", "jacket-navy-cpo"]),
      coats: byIds(COATS, ["coat-reiss", "coat-navy-mac", "coat-barbour"]),
      hats: [],
      shoes: byIds(SHOES, ["shoes-vivos", "shoes-brisbane"]),
    };
  }
  if (category === "smart-casual") {
    return {
      trousers: byIds(TROUSERS, [
        "banana-republic-aiden",
        "dark-green-cords",
        "uniqlo-jersey-barrel-olive",
        "uniqlo-pleated-barrel-brown",
        "uniqlo-barrel-natural",
        "uniqlo-pleated-wide-grey",
        "edwin-jeans",
        "edwin-wide-jeans",
      ]),
      tees: [...TEES],
      knits: KNITS.filter((item) => !item.pop || item.id === "knit-mustard"),
      mids: byIds(MID_LAYERS, [
        "jacket-navy-blazer",
        "jacket-navy-cpo",
        "jacket-navy-chore",
        "jacket-blouson",
        "fleece-burgundy-boucle",
      ]),
      coats: byIds(COATS, ["coat-navy-mac", "coat-reiss", "coat-barbour", "coat-sheepskin"]),
      hats: byIds(HATS, ["hat-black-beanie", "hat-offwhite"]),
      shoes: byIds(SHOES, ["shoes-brisbane", "shoes-boots", "shoes-vivos"]),
    };
  }
  return {
    trousers: byIds(TROUSERS, [
      "edwin-jeans",
      "edwin-wide-jeans",
      "edwin-wide-light",
      "uniqlo-wide-navy",
      "uniqlo-wide-grey",
      "vuori-joggers",
      "dark-green-cords",
      "uniqlo-jersey-barrel-olive",
      "uniqlo-pleated-barrel-brown",
      "uniqlo-barrel-natural",
      "uniqlo-pleated-wide-grey",
    ]),
    tees: [...TEES],
    knits: [...KNITS],
    mids: [...FLEECES, ...byIds(JACKETS, ["jacket-light-blue-denim", "jacket-navy-chore", "jacket-blouson", "jacket-navy-cpo"])],
    coats: byIds(COATS, ["coat-sheepskin", "coat-barbour", "coat-reiss"]),
    hats: [...HATS],
    shoes: byIds(SHOES, ["shoes-galaxy", "shoes-boots", "shoes-vivos"]),
  };
}

function present(items: Array<Item | null | undefined>): Item[] {
  return items.filter((item): item is Item => item != null);
}

function signatureOf(category: OutfitCategory, parts: Array<Item | null>): string {
  return `${category}:${parts.map((item) => item?.id ?? "-").join("/")}`;
}

function selectionOf(draft: GeneratedOutfit): OutfitSelection {
  return {
    trousers: draft.trousers,
    tee: draft.tee,
    knit: draft.knit,
    knitSkipped: draft.knit == null,
    fleece: draft.fleece,
    fleeceSkipped: draft.fleece == null,
    coat: draft.coat,
    coatSkipped: draft.coat == null,
    hat: draft.hat,
    hatSkipped: draft.hat == null,
    shoe: draft.shoe,
    sock: draft.sock,
    group: draft.group,
  };
}

/** The builder would keep every piece. A generated outfit has to survive that pass. */
function sticks(draft: GeneratedOutfit): boolean {
  const next = reconcile(selectionOf(draft));
  return (
    next.trousers?.id === draft.trousers.id &&
    next.tee?.id === draft.tee.id &&
    (next.knit?.id ?? null) === (draft.knit?.id ?? null) &&
    (next.fleece?.id ?? null) === (draft.fleece?.id ?? null) &&
    (next.coat?.id ?? null) === (draft.coat?.id ?? null) &&
    (next.hat?.id ?? null) === (draft.hat?.id ?? null) &&
    next.shoe?.id === draft.shoe.id &&
    next.sock?.id === draft.sock.id
  );
}

function sockLook(draft: Pick<Draft, "trousers" | "tee" | "knit" | "fleece" | "coat" | "hat" | "shoe" | "group">): SockLook {
  return {
    trousers: draft.trousers,
    tee: draft.tee,
    knit: draft.knit,
    fleece: draft.fleece,
    coat: draft.coat,
    hat: draft.hat,
    shoe: draft.shoe,
    group: draft.group,
  };
}

function bestSock(category: OutfitCategory, look: SockLook): Sock | null {
  const ranked = sockChoices(look);
  if (ranked.length === 0) return null;
  if (category !== "smart-casual") return ranked[0] ?? null;
  return (
    ranked
      .map((sock, index) => ({ sock, index, score: sockScore(look, sock) - (sock.pop ? 8 : 0) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)[0]?.sock ?? null
  );
}

function categoryScore(category: OutfitCategory, draft: GeneratedOutfit): number {
  let score = 0;
  if (category === "smart") {
    if (draft.shoe.id === "shoes-brisbane") score += 4;
    if (draft.shoe.id === "shoes-vivos") score += 3;
    if (draft.fleece?.id === "jacket-navy-blazer") score += 6;
    if (draft.fleece?.id === "jacket-navy-cpo") score += 3;
    if (draft.coat?.id === "coat-reiss" || draft.coat?.id === "coat-navy-mac") score += 5;
    if (draft.coat?.id === "coat-barbour") score += 3;
    if (draft.knit && !draft.knit.occasionalWork) score += 3;
    if (draft.tee.occasionalWork) score -= 2;
    if ((draft.fleece || draft.coat) && draft.knit) score += 2;
  } else if (category === "smart-casual") {
    if (RELAXED_SMART.has(draft.trousers.id)) score += 5;
    if (draft.trousers.id.startsWith("edwin-")) score += 1;
    if (draft.fleece) score += 4;
    if (draft.shoe.id === "shoes-boots" || draft.shoe.id === "shoes-brisbane") score += 3;
    if (draft.hat) score -= 12;
    if (draft.sock.pop) score -= 8;
    if (draft.knit?.pop) score -= 3;
    if (draft.tee.id === "tee-cream" && draft.fleece?.id === "fleece-cream") score -= 8;
  } else {
    if (JEAN_OR_SWEAT.has(draft.trousers.id)) score += 8;
    else score -= 3;
    if (draft.shoe.id === "shoes-galaxy") score += 6;
    if (draft.shoe.id === "shoes-boots") score += 3;
    if (draft.fleece?.fleece || draft.fleece?.id === "jacket-light-blue-denim") score += 4;
    if (draft.hat && CAP_IDS.has(draft.hat.id)) score += 3;
    if (draft.coat?.id === "coat-sheepskin") score += 2;
    const layers = Number(draft.knit != null) + Number(draft.fleece != null) + Number(draft.coat != null);
    if (layers >= 3) score -= 8;
  }
  const loud = [draft.tee, draft.knit, draft.fleece, draft.hat, draft.sock].filter((item) => item?.pop).length;
  if (loud > 1) score -= 8 * (loud - 1);
  return score;
}

function scoreDraft(category: OutfitCategory, draft: GeneratedOutfit, ranks: { tee: number; knit: number; mid: number }): number {
  const { group } = draft;
  let score = teeScore(draft.trousers, draft.tee, group, draft.fleece ?? draft.knit);
  score += Math.max(0, 3 - ranks.tee);
  if (draft.knit) {
    score += knitScore(draft.trousers, draft.tee, draft.knit, group);
    score += Math.max(0, 3 - ranks.knit);
  }
  if (draft.fleece) score += 6 + Math.max(0, 3 - ranks.mid);
  if (draft.coat) {
    score += coatScore(draft.trousers, draft.coat, { knit: draft.knit, fleece: draft.fleece, shoe: draft.shoe, group });
  }
  if (draft.hat) {
    score += hatScore(draft.trousers, draft.hat, {
      tee: draft.tee,
      knit: draft.knit,
      fleece: draft.fleece,
      coat: draft.coat,
    });
  } else if (category !== "casual") {
    score += 2;
  }
  score += shoeScore(draft.trousers, draft.shoe, group, { fleece: draft.fleece });
  score += sockScore(sockLook(draft), draft.sock);
  score += categoryScore(category, draft);
  return score;
}

function hatOptions(category: OutfitCategory, ranked: Item[]): Array<Item | null> {
  if (category === "smart" || ranked.length === 0) return [null];
  const chosen = ranked.slice(0, category === "casual" ? 2 : 1);
  if (category === "casual") {
    const cap = ranked.find((item) => CAP_IDS.has(item.id));
    if (cap && !chosen.some((item) => item.id === cap.id)) chosen.push(cap);
  }
  return [null, ...chosen];
}

function collect(category: OutfitCategory): Draft[] {
  const wardrobe = wardrobeFor(category);
  const group = groupFor(category);
  const allowed = {
    tee: new Set(wardrobe.tees.map((item) => item.id)),
    knit: new Set(wardrobe.knits.map((item) => item.id)),
    mid: new Set(wardrobe.mids.map((item) => item.id)),
    coat: new Set(wardrobe.coats.map((item) => item.id)),
    hat: new Set(wardrobe.hats.map((item) => item.id)),
    shoe: new Set(wardrobe.shoes.map((item) => item.id)),
  };
  const drafts: Draft[] = [];

  for (const trousers of wardrobe.trousers) {
    const tees = teeChoices(trousers, null, group)
      .filter((item) => allowed.tee.has(item.id) && !blocked(trousers, [], item) && !(trousers.skipGreenCap && item.id === "tee-green"))
      .slice(0, 3);
    tees.forEach((tee, teeIndex) => {
      const knits = knitChoices(trousers, tee, group)
        .filter((item) => allowed.knit.has(item.id) && !blocked(trousers, [tee], item))
        .slice(0, 4);
      for (const knit of [null, ...knits]) {
        const knitIndex = knit ? knits.findIndex((item) => item.id === knit.id) : 0;
        if (knit?.id === "knit-grey" && trousers.id === "uniqlo-wide-grey") continue;
        if (knit && !teeChoices(trousers, knit, group).some((item) => item.id === tee.id)) continue;
        const mids = fleeceChoices(trousers, tee, knit, group)
          .filter((item) => allowed.mid.has(item.id) && !blocked(trousers, present([tee, knit]), item))
          .slice(0, 3);
        for (const fleece of [null, ...mids]) {
          const midIndex = fleece ? mids.findIndex((item) => item.id === fleece.id) : 0;
          if (fleece && washesOut(tee, fleece)) continue;
          if (tee.id === "tee-cream" && fleece?.id === "fleece-cream") continue;
          const coats = coatChoices(trousers, { knit, fleece, group })
            .filter((item) => allowed.coat.has(item.id) && !blocked(trousers, present([tee, knit, fleece]), item))
            .slice(0, 2);
          for (const coat of [null, ...coats]) {
            if (!knit && !fleece && !coat) continue;
            if (category === "smart" && !fleece && !coat) continue;
            const hats = hatChoices(trousers, tee, knit, fleece, coat).filter(
              (item) => allowed.hat.has(item.id) && !blocked(trousers, present([tee, knit, fleece, coat]), item),
            );
            for (const hat of hatOptions(category, hats)) {
              if (trousers.skipGreenCap && hat?.id === "hat-green") continue;
              const shoes = shoeChoices(trousers, group, fleece).filter((item) => allowed.shoe.has(item.id));
              for (const shoe of shoes) {
                const look = sockLook({ trousers, tee, knit, fleece, coat, hat, shoe, group });
                const sock = bestSock(category, look);
                if (!sock) continue;
                const outfit = {
                  category,
                  group,
                  trousers,
                  tee,
                  knit,
                  fleece,
                  coat,
                  hat,
                  shoe,
                  sock,
                  signature: signatureOf(category, [trousers, tee, knit, fleece, coat, hat, shoe, sock]),
                };
                drafts.push({ ...outfit, score: scoreDraft(category, outfit, { tee: teeIndex, knit: knitIndex, mid: midIndex }) });
              }
            }
          }
        }
      }
    });
  }
  return drafts;
}

function withoutScore(draft: Draft): GeneratedOutfit {
  return {
    category: draft.category,
    group: draft.group,
    trousers: draft.trousers,
    tee: draft.tee,
    knit: draft.knit,
    fleece: draft.fleece,
    coat: draft.coat,
    hat: draft.hat,
    shoe: draft.shoe,
    sock: draft.sock,
    signature: draft.signature,
  };
}

function differs(a: Draft, b: Draft): boolean {
  return (
    a.trousers.id !== b.trousers.id ||
    a.shoe.id !== b.shoe.id ||
    (a.knit?.id ?? "") !== (b.knit?.id ?? "") ||
    (a.fleece?.id ?? "") !== (b.fleece?.id ?? "") ||
    (a.coat?.id ?? "") !== (b.coat?.id ?? "") ||
    (a.hat?.id ?? "") !== (b.hat?.id ?? "")
  );
}

function orderForShuffle(drafts: Draft[]): Draft[] {
  const sorted = drafts.slice().sort((a, b) => b.score - a.score || a.signature.localeCompare(b.signature));
  const ordered: Draft[] = [];
  const used = new Set<string>();
  let previous: Draft | null = null;
  while (ordered.length < sorted.length) {
    const differentTrousers = sorted.find(
      (draft) => !used.has(draft.signature) && (previous == null || (draft.trousers.id !== previous.trousers.id && differs(draft, previous))),
    );
    const next =
      differentTrousers ??
      sorted.find((draft) => !used.has(draft.signature) && (previous == null || differs(draft, previous))) ??
      sorted.find((draft) => !used.has(draft.signature));
    if (!next) break;
    used.add(next.signature);
    ordered.push(next);
    previous = next;
  }
  return ordered;
}

function diversify(category: OutfitCategory, drafts: Draft[]): GeneratedOutfit[] {
  const unique = new Map<string, Draft>();
  for (const draft of drafts.slice().sort((a, b) => b.score - a.score || a.signature.localeCompare(b.signature))) {
    if (!unique.has(draft.signature)) unique.set(draft.signature, draft);
  }
  const sorted = [...unique.values()];
  const stickCache = new Map<string, boolean>();
  const keeps = (draft: Draft) => {
    const cached = stickCache.get(draft.signature);
    if (cached != null) return cached;
    const ok = sticks(draft);
    stickCache.set(draft.signature, ok);
    return ok;
  };
  const first = (pred: (draft: Draft) => boolean) => sorted.find((draft) => pred(draft) && keeps(draft));
  const chosen: Draft[] = [];
  const have = new Set<string>();
  const add = (draft: Draft | undefined) => {
    if (!draft || have.has(draft.signature)) return;
    have.add(draft.signature);
    chosen.push(draft);
  };

  add(first(() => true));
  for (const id of [...new Set(sorted.map((draft) => draft.trousers.id))]) add(first((draft) => draft.trousers.id === id));
  for (const id of [...new Set(sorted.map((draft) => draft.shoe.id))]) add(first((draft) => draft.shoe.id === id));

  const reserved: Draft[] = [];
  const reserve = (draft: Draft | undefined) => {
    if (!draft || reserved.some((item) => item.signature === draft.signature)) return;
    reserved.push(draft);
  };
  if (category === "smart") {
    reserve(first((draft) => draft.fleece?.id === "jacket-navy-blazer"));
    reserve(first((draft) => draft.coat != null));
    reserve(first((draft) => draft.shoe.id === "shoes-brisbane"));
    reserve(first((draft) => draft.shoe.id === "shoes-vivos"));
  }
  if (category === "casual") {
    reserve(first((draft) => draft.hat != null && CAP_IDS.has(draft.hat.id)));
    reserve(first((draft) => Boolean(draft.fleece?.fleece || draft.fleece?.id === "jacket-light-blue-denim")));
    reserve(first((draft) => draft.shoe.id === "shoes-galaxy"));
    reserve(first((draft) => JEAN_OR_SWEAT.has(draft.trousers.id)));
  }
  if (category === "smart-casual") {
    reserve(first((draft) => draft.hat == null));
    reserve(first((draft) => draft.fleece != null));
    reserve(first((draft) => draft.shoe.id === "shoes-boots" || draft.shoe.id === "shoes-brisbane"));
  }

  const capped: Draft[] = [];
  const push = (draft: Draft | undefined) => {
    if (!draft || capped.some((item) => item.signature === draft.signature)) return;
    capped.push(draft);
  };
  for (const draft of [...reserved, ...chosen]) push(draft);
  for (const draft of sorted) {
    if (capped.length >= 12) break;
    if (capped.some((item) => item.signature === draft.signature)) continue;
    if (capped.some((item) => !differs(draft, item))) continue;
    if (!keeps(draft)) continue;
    capped.push(draft);
  }
  return orderForShuffle(capped).map(withoutScore);
}

const pools = new Map<OutfitCategory, GeneratedOutfit[]>();

/** Distinct, rule-safe outfits for a category, nicest first and then a different one. */
export function outfitsFor(category: OutfitCategory): GeneratedOutfit[] {
  const cached = pools.get(category);
  if (cached) return cached;
  const built = diversify(category, collect(category));
  pools.set(category, built);
  return built;
}

export type GenerateOptions = {
  /** Steps through the outfits. The same salt returns the same outfit. */
  salt?: number;
  /** Signatures to skip, so a re-roll does not repeat the one on screen. */
  avoid?: readonly string[];
};

function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}

export function generateOutfit(category: OutfitCategory, options: GenerateOptions = {}): GeneratedOutfit {
  const list = outfitsFor(category);
  if (list.length === 0) throw new Error("Couldn't make an outfit for this category.");
  const avoid = new Set(options.avoid ?? []);
  const start = mod(options.salt ?? 0, list.length);
  for (let step = 0; step < list.length; step += 1) {
    const outfit = list[mod(start + step, list.length)];
    if (outfit && !avoid.has(outfit.signature)) return outfit;
  }
  const fallback = list[start];
  if (!fallback) throw new Error("Couldn't make an outfit for this category.");
  return fallback;
}
