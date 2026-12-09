import {
  COATS,
  HATS,
  KNITS,
  MID_LAYERS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  type Item,
} from "../data/wardrobe";
import type { SavedLook } from "../life/looks";
import { outfitLine } from "../logic/outfit";
import type { FigureLook } from "./Figure";

function find<T extends Item>(list: T[], id: string | null): T | null {
  if (!id) return null;
  return list.find((item) => item.id === id) ?? null;
}

export function resolveLook(look: SavedLook): { line: string; items: Item[]; figure: FigureLook } {
  const legacyJacket = look.coatId === "coat-blouson";
  const movedMelange = !look.fleeceSkipped && look.fleeceId === "fleece-blue-melange";
  const wasLinen = !look.fleeceSkipped && look.fleeceId === "jacket-navy-linen";
  const trousers = find(TROUSERS, look.trouserId);
  const tee = find(TEES, look.teeId);
  const knitId = look.knitSkipped ? null : look.knitId || (movedMelange ? "knit-blue-melange-cardigan" : null);
  const knit = find(KNITS, knitId);
  const fleece = look.fleeceSkipped || movedMelange || wasLinen ? null : find(MID_LAYERS, legacyJacket ? "jacket-blouson" : look.fleeceId);
  const coat = find(COATS, wasLinen ? "coat-navy-mac" : look.coatSkipped || legacyJacket ? null : look.coatId);
  const hat = look.hatSkipped ? null : find(HATS, look.hatId);
  const shoe = find(SHOES, look.shoeId);
  const sock = find(SOCKS, look.sockId);
  const items = [trousers, tee, knit, fleece, coat, hat, shoe, sock].filter((item): item is Item => item != null);
  return {
    line: items.length ? outfitLine(items) : "Nothing chosen yet.",
    items,
    figure: { trousers, tee, knit, fleece, coat, hat, shoe, sock },
  };
}
