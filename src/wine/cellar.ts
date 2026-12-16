/** Private cellar file in life-data. The app reads it and writes stock changes back. Photos and lookups stay outside the app. */
export const CELLAR_PATH = "cellar.json";

export const WINE_COLOURS = ["red", "white", "sparkling", "rosé", "orange", "dessert"] as const;

export type WineColour = (typeof WINE_COLOURS)[number];

export const WINE_LOCATIONS = ["Wine rack / fridge", "Boxed"] as const;

export type WineLocation = (typeof WINE_LOCATIONS)[number];

export type Wine = {
  id: string;
  name: string;
  notes: string;
  grape: string;
  grapeDetail: string;
  alcohol: string;
  producer: string;
  producerDetail: string;
  pricePounds: number | null;
  priceText: string;
  bottles: number;
  colour: WineColour | null;
  /** One place. A wine kept in both is entered twice, once for each place. */
  location: WineLocation | null;
  /** Path in life-data, such as cellar/labels/<id>.jpg. The picture itself is a separate private file. */
  label: string;
  /**
   * Optional tasting facts. Older cellar files leave them blank.
   * Pairing reads them when they are set, and infers body from the grape
   * and region when `body` is empty. Stock edits write a value back only
   * when it was already there.
   */
  region: string;
  style: string;
  sweetness: string;
  body: string;
};

export type Cellar = {
  schema: 1;
  updatedAt: string;
  wines: Wine[];
};

export function emptyCellar(): Cellar {
  return { schema: 1, updatedAt: "", wines: [] };
}

export function colourLabel(colour: WineColour): string {
  if (colour === "rosé") return "Rosé";
  return colour.charAt(0).toUpperCase() + colour.slice(1);
}

export function bottleLabel(count: number): string {
  return count === 1 ? "1 bottle" : `${count} bottles`;
}

function formatPounds(pounds: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(pounds) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pounds);
}

export function priceLabel(wine: Wine): string {
  if (wine.pricePounds !== null) return formatPounds(wine.pricePounds);
  return wine.priceText;
}

export type CellarValue = {
  /** Total in pence. £12.50 is 1250. */
  pence: number;
  /** Bottles on wines that have no numeric price. */
  unpricedBottles: number;
  /** Wines that have no numeric price. */
  unpricedWines: number;
};

/**
 * Price times bottles, for wines that have a numeric price.
 * A blank or non-numeric price is left out. Null when nothing is priced.
 */
export function cellarValue(wines: Wine[]): CellarValue | null {
  let pence = 0;
  let priced = 0;
  let unpricedBottles = 0;
  let unpricedWines = 0;
  for (const wine of wines) {
    if (wine.pricePounds === null || !Number.isFinite(wine.pricePounds)) {
      unpricedWines += 1;
      unpricedBottles += wine.bottles;
      continue;
    }
    priced += 1;
    pence += Math.round(wine.pricePounds * 100) * wine.bottles;
  }
  if (priced === 0) return null;
  return { pence, unpricedBottles, unpricedWines };
}

export function formatCellarValue(pence: number): string {
  return formatPounds(pence / 100);
}

/** How much of the cellar the total leaves out. Empty when every wine has a price. */
export function cellarValueNote(value: CellarValue): string {
  if (value.unpricedBottles > 0) return `${bottleLabel(value.unpricedBottles)} not included`;
  if (value.unpricedWines === 1) return "1 wine not included";
  if (value.unpricedWines > 1) return `${value.unpricedWines} wines not included`;
  return "";
}

/** Sherry is dessert. There is no separate sherry filter. */
export function colourOf(value: unknown): WineColour | null {
  const text = String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (text === "rose") return "rosé";
  if (text === "sherry") return "dessert";
  const match = WINE_COLOURS.find((colour) => colour.normalize("NFD").replace(/\p{M}/gu, "") === text);
  return match ?? null;
}

export function winesIn(wines: Wine[], colour: WineColour | "all", location: WineLocation | "all" = "all"): Wine[] {
  return wines.filter((wine) => (colour === "all" || wine.colour === colour) && (location === "all" || wine.location === location));
}

/** `price-desc` is the cellar's default. A blank or non-numeric price sorts after every priced wine. */
export type WineSort = "price-desc" | "price-asc" | "name";

function hasBottlePrice(wine: Wine): wine is Wine & { pricePounds: number } {
  return wine.pricePounds !== null && Number.isFinite(wine.pricePounds);
}

function byName(a: Wine, b: Wine): number {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);
}

/** A new list. The cellar file order, and the total taken from it, stay as they were. */
export function sortWines(wines: Wine[], sort: WineSort): Wine[] {
  const next = [...wines];
  if (sort === "name") return next.sort(byName);
  const direction = sort === "price-desc" ? -1 : 1;
  return next.sort((a, b) => {
    const aPriced = hasBottlePrice(a);
    const bPriced = hasBottlePrice(b);
    if (aPriced !== bPriced) return aPriced ? -1 : 1;
    if (aPriced && bPriced && a.pricePounds !== b.pricePounds) return (a.pricePounds - b.pricePounds) * direction;
    return byName(a, b);
  });
}

export function locationOf(value: unknown): WineLocation | null {
  const text = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (text === "boxed") return "Boxed";
  if (text === "wine rack / fridge" || text === "wine rack" || text === "fridge") return "Wine rack / fridge";
  return null;
}

export function changeStock(wine: Wine, delta: number): Wine {
  const bottles = Math.max(0, wine.bottles + delta);
  return { ...wine, bottles };
}

function textOf(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function alcoholOf(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return `${value}%`;
  const text = textOf(value);
  if (!text) return "";
  if (text.endsWith("%")) return text;
  if (/^\d+(\.\d+)?$/.test(text)) return `${text}%`;
  return text;
}

function priceOf(record: Record<string, unknown>): { pricePounds: number | null; priceText: string } {
  const pence = record.pricePence;
  if (typeof pence === "number" && Number.isFinite(pence)) {
    return { pricePounds: pence / 100, priceText: "" };
  }
  const value = record.price;
  if (typeof value === "number" && Number.isFinite(value)) return { pricePounds: value, priceText: "" };
  const raw = textOf(value);
  const numeric = raw.replace(/£/g, "").replace(/,/g, "").trim();
  if (/^\d+(\.\d+)?$/.test(numeric)) return { pricePounds: Number(numeric), priceText: "" };
  return { pricePounds: null, priceText: raw };
}

/** A private-repo path. URLs and data URLs are refused so a stock save cannot copy a photo into cellar.json. */
export function labelPathOf(value: unknown): string {
  const text = typeof value === "string" ? value.trim().replace(/^\.\//, "") : "";
  if (!text || text.startsWith("/") || text.includes("..") || text.includes("\\")) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return "";
  if (!/^[\w./-]+$/.test(text)) return "";
  return text;
}

export function labelPaths(value: unknown): string[] {
  return [...new Set(parseCellar(value).wines.map((wine) => wine.label).filter(Boolean))];
}

function bottlesOf(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(textOf(value));
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor(parsed));
}

function wineOf(value: unknown, index: number, seen: Set<string>): Wine | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = textOf(record.name);
  if (!name) return null;
  let id = textOf(record.id) || slug(name, index);
  while (seen.has(id)) id = `${id}-${index + 1}`;
  seen.add(id);
  const price = priceOf(record);
  return {
    id,
    name,
    notes: textOf(record.notes) || textOf(record.tastingNotes),
    grape: textOf(record.grape),
    grapeDetail: textOf(record.grapeDetail) || textOf(record.grapeNote),
    alcohol: alcoholOf(record.alcohol ?? record.abv),
    producer: textOf(record.producer),
    producerDetail: textOf(record.producerDetail) || textOf(record.producerNote),
    pricePounds: price.pricePounds,
    priceText: price.priceText,
    bottles: bottlesOf(record.bottles ?? record.stock ?? record.count),
    colour: colourOf(record.colour ?? record.color),
    location: locationOf(record.location),
    label: labelPathOf(record.label ?? record.labelPath ?? record.imagePath),
    region: textOf(record.region) || textOf(record.appellation),
    style: textOf(record.style),
    sweetness: textOf(record.sweetness),
    body: textOf(record.body),
  };
}

function slug(name: string, index: number): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "wine"}-${index + 1}`;
}

export function parseCellar(value: unknown): Cellar {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const list = Array.isArray(record.wines) ? record.wines : Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const wines = list.map((item, index) => wineOf(item, index, seen)).filter((wine): wine is Wine => !!wine);
  const updatedAt = textOf(record.updatedAt);
  return { schema: 1, updatedAt, wines };
}

export function serializeCellar(cellar: Cellar): { schema: 1; updatedAt: string; wines: Record<string, unknown>[] } {
  return {
    schema: 1,
    updatedAt: cellar.updatedAt,
    wines: cellar.wines.map((wine) => ({
      id: wine.id,
      name: wine.name,
      notes: wine.notes,
      grape: wine.grape,
      grapeDetail: wine.grapeDetail,
      alcohol: wine.alcohol,
      producer: wine.producer,
      producerDetail: wine.producerDetail,
      price: wine.pricePounds !== null ? wine.pricePounds : wine.priceText,
      bottles: wine.bottles,
      colour: wine.colour ?? "",
      location: wine.location ?? "",
      label: wine.label,
      ...(wine.region ? { region: wine.region } : {}),
      ...(wine.style ? { style: wine.style } : {}),
      ...(wine.sweetness ? { sweetness: wine.sweetness } : {}),
      ...(wine.body ? { body: wine.body } : {}),
    })),
  };
}
