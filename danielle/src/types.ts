export const CLOTH_TYPES = [
  "tee",
  "knit",
  "fleece",
  "coat",
  "trousers",
  "shoes",
  "socks",
  "hat",
] as const;

export type ClothType = (typeof CLOTH_TYPES)[number];

export type ClothItem = {
  id: string;
  type: ClothType;
  name: string;
  color: string;
};

export type WardrobeFile = {
  items: ClothItem[];
};

export const TYPE_LABELS: Record<ClothType, string> = {
  tee: "Tee",
  knit: "Knit",
  fleece: "Fleece or jacket",
  coat: "Coat",
  trousers: "Trousers",
  shoes: "Shoes",
  socks: "Socks",
  hat: "Hat",
};

export const COLOURS = [
  "#111111",
  "#f7f3ea",
  "#3a5a8a",
  "#6b6b3a",
  "#8a8a8a",
  "#6b4a32",
  "#1f2a44",
  "#c45c26",
  "#2f4a35",
  "#c9c6be",
];

export function emptyWardrobe(): WardrobeFile {
  return { items: [] };
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `item-${Date.now()}`;
}
