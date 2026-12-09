/**
 * The ongoing shop list. The public app keeps the rules. The list itself
 * lives with the other private life-data files, and on this device until
 * that sync runs. Owned and arriving pieces close a gap; new gaps are added.
 */

import { isCoat, isSock, isTrouser, type Item } from "../data/wardrobe";
import { coveringItem, liveWardrobe, shoppingInsights, type ShopGroup, type ShopKind, type ShopLook, type ShopSource, type ShopSuggestion } from "./shop";

export const SHOP_PATH = "shop.json";
export const SHOP_STORAGE_KEY = "life-shop";

export type StoredShopLook = {
  trousersId: string;
  teeId: string | null;
  knitId: string | null;
  fleeceId: string | null;
  coatId: string | null;
  hatId: string | null;
  shoeId: string | null;
  sockId: string | null;
};

export type StoredSuggestion = {
  id: string;
  title: string;
  kind: ShopKind;
  group: ShopGroup;
  why: string;
  line: string;
  piece: Item;
  look: StoredShopLook;
  addedAt: string;
  status: "open" | "covered";
  coveredBy: string | null;
  /** Covered by something ordered, not yet in the drawer. */
  onTheWay: boolean;
};

export type ShopFile = {
  schema: 1;
  updatedAt: string;
  suggestions: StoredSuggestion[];
};

export function emptyShop(): ShopFile {
  return { schema: 1, updatedAt: "", suggestions: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function storedLook(look: ShopLook): StoredShopLook {
  return {
    trousersId: look.trousers.id,
    teeId: look.tee?.id ?? null,
    knitId: look.knit?.id ?? null,
    fleeceId: look.fleece?.id ?? null,
    coatId: look.coat?.id ?? null,
    hatId: look.hat?.id ?? null,
    shoeId: look.shoe?.id ?? null,
    sockId: look.sock?.id ?? null,
  };
}

function asSuggestion(value: unknown): StoredSuggestion | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string") return null;
  if (!isRecord(value.piece) || typeof value.piece.id !== "string") return null;
  if (!isRecord(value.look) || typeof value.look.trousersId !== "string") return null;
  const group = value.group === "match" ? "match" : "versatile";
  const kind = value.kind === "pattern" || value.kind === "garment" || value.kind === "colour" ? value.kind : "colour";
  return {
    id: value.id,
    title: value.title,
    kind,
    group,
    why: typeof value.why === "string" ? value.why : "",
    line: typeof value.line === "string" ? value.line : "",
    piece: value.piece as Item,
    look: value.look as StoredShopLook,
    addedAt: typeof value.addedAt === "string" ? value.addedAt : "",
    status: value.status === "covered" ? "covered" : "open",
    coveredBy: typeof value.coveredBy === "string" ? value.coveredBy : null,
    onTheWay: value.onTheWay === true,
  };
}

export function parseShop(text: string): ShopFile {
  try {
    const value = JSON.parse(text) as unknown;
    if (!isRecord(value) || !Array.isArray(value.suggestions)) return emptyShop();
    return {
      schema: 1,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
      suggestions: value.suggestions.map(asSuggestion).filter((item): item is StoredSuggestion => item != null),
    };
  } catch {
    return emptyShop();
  }
}

export function shopSignature(suggestions: StoredSuggestion[]): string {
  return JSON.stringify(
    suggestions.map((item) => ({
      id: item.id,
      status: item.status,
      group: item.group,
      why: item.why,
      line: item.line,
      title: item.title,
      coveredBy: item.coveredBy,
      onTheWay: item.onTheWay,
      addedAt: item.addedAt,
      look: item.look,
    })),
  );
}

function fromFresh(item: ShopSuggestion, addedAt: string): StoredSuggestion {
  return {
    id: item.id,
    title: item.title,
    kind: item.kind,
    group: item.group,
    why: item.why,
    line: item.line,
    piece: item.piece,
    look: storedLook(item.look),
    addedAt,
    status: "open",
    coveredBy: null,
    onTheWay: false,
  };
}

/** Keep earlier suggestions, close ones the wardrobe now covers, and append new gaps. */
export function reconcileShop(previous: StoredSuggestion[], source: ShopSource = liveWardrobe(), now = ""): StoredSuggestion[] {
  const fresh = shoppingInsights(source);
  const next: StoredSuggestion[] = [];
  for (const item of previous) {
    const updated = fresh.find((entry) => entry.id === item.id);
    if (updated) {
      next.push(fromFresh(updated, item.addedAt || now));
      continue;
    }
    const cover = coveringItem(item.id, source);
    next.push({
      ...item,
      status: "covered",
      coveredBy: cover?.name ?? item.coveredBy,
      onTheWay: Boolean(cover?.arriving),
    });
  }
  for (const item of fresh) {
    if (previous.some((entry) => entry.id === item.id)) continue;
    next.push(fromFresh(item, now));
  }
  return next;
}

function findPiece(source: ShopSource, id: string | null, piece: Item): Item | null {
  if (!id) return null;
  if (id === piece.id) return piece;
  const all = [...source.trousers, ...source.tees, ...source.knits, ...source.mid, ...source.coats, ...source.hats, ...source.shoes, ...source.socks];
  return all.find((item) => item.id === id) ?? null;
}

export function resolveLook(item: StoredSuggestion, source: ShopSource = liveWardrobe()): ShopLook | null {
  const trousers = findPiece(source, item.look.trousersId, item.piece);
  if (!trousers || !isTrouser(trousers)) return null;
  const coat = findPiece(source, item.look.coatId, item.piece);
  const sock = findPiece(source, item.look.sockId, item.piece);
  return {
    trousers,
    tee: findPiece(source, item.look.teeId, item.piece),
    knit: findPiece(source, item.look.knitId, item.piece),
    fleece: findPiece(source, item.look.fleeceId, item.piece),
    coat: coat && isCoat(coat) ? coat : null,
    hat: findPiece(source, item.look.hatId, item.piece),
    shoe: findPiece(source, item.look.shoeId, item.piece),
    sock: sock && isSock(sock) ? sock : null,
  };
}
