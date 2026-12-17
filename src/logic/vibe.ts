import { isSock, type Item, type PairGroup, type PopKind } from "../data/wardrobe";
import { luminance } from "./colors";

export type Vibe = "Fun" | "Smarter" | "Casual";

const SMARTER_IDS = new Set([
  "black-herringbone",
  "grey-service-works",
  "coat-reiss",
  "shoes-brisbane",
  "shoes-vivos",
]);

/**
 * One word for a suggested piece.
 * A pop colour is Fun. A short list of sharper pieces is Smarter, and only in a work outfit for the grey jumper and the black cardigan.
 */
export type VibeContext = {
  trousers?: { id: string } | null;
  shoe?: { id: string } | null;
  coat?: { id: string } | null;
};

/** The blazer is smart-casual. The tag follows the rest of the outfit. */
function blazerVibe(group: PairGroup, context?: VibeContext): Vibe {
  if (context?.shoe?.id === "shoes-galaxy") return "Casual";
  if (
    context?.trousers?.id === "edwin-jeans" ||
    context?.trousers?.id === "edwin-wide-jeans" ||
    context?.trousers?.id === "edwin-wide-light" ||
    context?.trousers?.id === "uniqlo-wide-navy" ||
    context?.trousers?.id === "uniqlo-wide-grey" ||
    context?.trousers?.id === "vuori-joggers"
  ) {
    return "Casual";
  }
  if (
    group === "work" ||
    context?.trousers?.id === "black-herringbone" ||
    context?.trousers?.id === "grey-service-works" ||
    context?.coat?.id === "coat-reiss" ||
    context?.shoe?.id === "shoes-vivos" ||
    context?.shoe?.id === "shoes-brisbane"
  ) {
    return "Smarter";
  }
  return "Casual";
}

export function itemVibe(item: Item, group: PairGroup, context?: VibeContext): Vibe {
  if (item.pop) return "Fun";
  if (item.id === "jacket-navy-blazer") return blazerVibe(group, context);
  if (group === "work" && (item.id === "knit-grey" || item.id === "knit-black-cardigan")) return "Smarter";
  if (SMARTER_IDS.has(item.id)) return "Smarter";
  if (isSock(item) && item.thickness !== "thick" && luminance(item.color) < 0.4) return "Smarter";
  return "Casual";
}

const LOUD = /green|olive|brown|orange|rust|mustard|yellow|teal|burgundy|mint|oatmeal|tan|chocolate|camel|stone|sand|blue/;

function isQuietPiece(item: Item): boolean {
  if (item.pop) return false;
  const name = item.colorName.toLowerCase().replace(/greyish/g, "grey").replace(/off-white/g, "white");
  if (LOUD.test(name)) return false;
  return /black|navy|grey|cream|white/.test(name);
}

/**
 * One word for a finished outfit.
 * A visible pop is Fun. Otherwise work, the Reiss, or a black/navy/grey/cream/white outfit is Smarter.
 */
export function outfitVibe(group: PairGroup, items: Item[], pops: PopKind[]): Vibe {
  if (pops.length > 0) return "Fun";
  if (group === "work") return "Smarter";
  if (items.some((item) => item.id === "coat-reiss")) return "Smarter";
  if (items.length > 0 && items.every(isQuietPiece)) return "Smarter";
  return "Casual";
}

/**
 * Keep the scored order, and lift the best of any missing vibe into the first few places.
 * The leader stays put. A list with only one vibe is left as it is.
 */
export function spreadVibes<T extends Item>(items: T[], group: PairGroup): T[] {
  if (items.length < 2) return items;
  const vibeOf = (item: T) => itemVibe(item, group);
  const present = new Set(items.map(vibeOf));
  if (present.size < 2) return items;
  const next = [...items];
  let slot = Math.min(3, next.length - 1);
  for (const kind of ["Fun", "Smarter", "Casual"] as const) {
    if (!present.has(kind)) continue;
    if (next.slice(0, 4).some((item) => vibeOf(item) === kind)) continue;
    const from = next.findIndex((item) => vibeOf(item) === kind);
    if (from < 0) continue;
    const [item] = next.splice(from, 1);
    const at = Math.min(slot, next.length);
    next.splice(at, 0, item);
    slot += 1;
  }
  return next;
}
