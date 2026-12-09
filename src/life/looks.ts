import type { PairGroup } from "../data/wardrobe";
import type { Profile } from "./types";

/** `kept` is a saved outfit. `dated` is a scheduled outfit. */
export type LookKind = "dated" | "kept";

export type SavedLook = {
  id: string;
  name: string;
  kind: LookKind;
  /** ISO date for a scheduled outfit. Saved outfits have none. */
  date: string | null;
  profile: Profile;
  group: PairGroup;
  trouserId: string | null;
  teeId: string | null;
  knitId: string | null;
  knitSkipped: boolean;
  fleeceId: string | null;
  fleeceSkipped: boolean;
  coatId: string | null;
  coatSkipped: boolean;
  hatId: string | null;
  hatSkipped: boolean;
  shoeId: string | null;
  sockId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LooksFile = {
  schema: 1;
  updatedAt: string;
  looks: SavedLook[];
};

export type DiaryKind = "work" | "social" | "off";

export type DiaryEntry = {
  date: string;
  title: string;
  start: string;
  end: string;
  kind: DiaryKind;
};

export function emptyLooks(): LooksFile {
  return { schema: 1, updatedAt: new Date().toISOString(), looks: [] };
}

export function parseLooks(text: string | null | undefined): LooksFile {
  if (!text) return emptyLooks();
  try {
    const data = JSON.parse(text) as Partial<LooksFile>;
    const looks = Array.isArray(data.looks) ? data.looks.filter((look) => look && typeof look.id === "string") : [];
    return { schema: 1, updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "", looks };
  } catch {
    return emptyLooks();
  }
}

export function parseDiary(text: string | null | undefined): DiaryEntry[] {
  if (!text) return [];
  try {
    const data = JSON.parse(text) as unknown;
    const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { days?: unknown }).days) ? (data as { days: unknown[] }).days : [];
    return list.filter((entry): entry is DiaryEntry => {
      if (!entry || typeof entry !== "object") return false;
      const item = entry as Partial<DiaryEntry>;
      return typeof item.date === "string" && (item.kind === "work" || item.kind === "social" || item.kind === "off");
    });
  } catch {
    return [];
  }
}

/** Kept looks are saved outfits. Dated looks are scheduled outfits. Other profiles are left out. */
export function outfitGroups(looks: SavedLook[], profile: Profile): { saved: SavedLook[]; scheduled: SavedLook[] } {
  const mine = looks.filter((look) => look.profile === profile);
  const saved = mine
    .filter((look) => look.kind === "kept")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name));
  const scheduled = mine
    .filter((look) => look.kind === "dated")
    .sort((a, b) => (a.date ?? "9999-99-99").localeCompare(b.date ?? "9999-99-99") || a.name.localeCompare(b.name));
  return { saved, scheduled };
}

export function diaryNudge(kind: DiaryKind | undefined): string | null {
  if (kind === "work") return "Work day";
  if (kind === "off") return "Off duty";
  if (kind === "social") return "Out";
  return null;
}

export const LOOKS_STORAGE_KEY = "life-looks";
