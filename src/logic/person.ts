/**
 * The person who wears the outfits. Defaults match the drawn figure:
 * light skin, a short crop of hair, a round head, and broad shoulders.
 * A saved person lives in private life-data, not in this file.
 */

import { rgb } from "./colors";

export type SkinId = "fair" | "light" | "medium" | "olive" | "tan" | "brown" | "deep";
export type HairId = "none" | "crop" | "side" | "curls" | "quiff" | "long";
export type HairColourId = "black" | "brown" | "auburn" | "blonde" | "grey" | "white";
export type BeardId = "none" | "stubble" | "moustache" | "short" | "full";
export type GlassesId = "none" | "round" | "browline";
export type FaceId = "round" | "oval" | "square";
export type EyeId = "brown" | "hazel" | "green" | "blue" | "grey";
export type BodyId = "broad" | "regular" | "narrow";

export type Person = {
  schema: 1;
  skin: SkinId;
  hair: HairId;
  hairColour: HairColourId;
  beard: BeardId;
  glasses: GlassesId;
  face: FaceId;
  eyes: EyeId;
  body: BodyId;
};

export const DEFAULT_PERSON: Person = {
  schema: 1,
  skin: "light",
  hair: "crop",
  hairColour: "brown",
  beard: "none",
  glasses: "none",
  face: "round",
  eyes: "brown",
  body: "broad",
};

export const SKINS: Array<{ id: SkinId; label: string; color: string }> = [
  { id: "fair", label: "Fair", color: "#f3d5c4" },
  { id: "light", label: "Light", color: "#d7c2ae" },
  { id: "medium", label: "Medium", color: "#c4a484" },
  { id: "olive", label: "Olive", color: "#a8845c" },
  { id: "tan", label: "Tan", color: "#8d6246" },
  { id: "brown", label: "Brown", color: "#6b442c" },
  { id: "deep", label: "Deep", color: "#3f2918" },
];

export const HAIR: Array<{ id: HairId; label: string }> = [
  { id: "none", label: "None" },
  { id: "crop", label: "Crop" },
  { id: "side", label: "Side" },
  { id: "curls", label: "Curls" },
  { id: "quiff", label: "Quiff" },
  { id: "long", label: "Long" },
];

export const HAIR_COLOURS: Array<{ id: HairColourId; label: string; color: string }> = [
  { id: "black", label: "Black", color: "#1c1c1c" },
  { id: "brown", label: "Brown", color: "#4a3428" },
  { id: "auburn", label: "Auburn", color: "#7a3b24" },
  { id: "blonde", label: "Blonde", color: "#c6a15b" },
  { id: "grey", label: "Grey", color: "#9a958c" },
  { id: "white", label: "White", color: "#efeae2" },
];

export const BEARDS: Array<{ id: BeardId; label: string }> = [
  { id: "none", label: "None" },
  { id: "stubble", label: "Stubble" },
  { id: "moustache", label: "Moustache" },
  { id: "short", label: "Short" },
  { id: "full", label: "Full" },
];

export const GLASSES: Array<{ id: GlassesId; label: string }> = [
  { id: "none", label: "None" },
  { id: "round", label: "Round" },
  { id: "browline", label: "Browline" },
];

export const FACES: Array<{ id: FaceId; label: string }> = [
  { id: "round", label: "Round" },
  { id: "oval", label: "Oval" },
  { id: "square", label: "Square" },
];

export const EYES: Array<{ id: EyeId; label: string; color: string }> = [
  { id: "brown", label: "Brown", color: "#4a3428" },
  { id: "hazel", label: "Hazel", color: "#7a6232" },
  { id: "green", label: "Green", color: "#3d6b4f" },
  { id: "blue", label: "Blue", color: "#3a5a8a" },
  { id: "grey", label: "Grey", color: "#6e7278" },
];

export const BODIES: Array<{ id: BodyId; label: string }> = [
  { id: "broad", label: "Broad" },
  { id: "regular", label: "Regular" },
  { id: "narrow", label: "Narrow" },
];

const SKIN_IDS = new Set(SKINS.map((item) => item.id));
const HAIR_IDS = new Set(HAIR.map((item) => item.id));
const HAIR_COLOUR_IDS = new Set(HAIR_COLOURS.map((item) => item.id));
const BEARD_IDS = new Set(BEARDS.map((item) => item.id));
const GLASSES_IDS = new Set(GLASSES.map((item) => item.id));
const FACE_IDS = new Set(FACES.map((item) => item.id));
const EYE_IDS = new Set(EYES.map((item) => item.id));
const BODY_IDS = new Set(BODIES.map((item) => item.id));

export function skinHex(id: SkinId): string {
  return SKINS.find((item) => item.id === id)?.color ?? SKINS[1].color;
}

export function hairHex(id: HairColourId): string {
  return HAIR_COLOURS.find((item) => item.id === id)?.color ?? HAIR_COLOURS[1].color;
}

export function eyeHex(id: EyeId): string {
  return EYES.find((item) => item.id === id)?.color ?? EYES[0].color;
}

/** How far each shoulder moves in from the broad default. Broad is zero. */
export function bodyInset(body: BodyId): number {
  if (body === "narrow") return 16;
  if (body === "regular") return 8;
  return 0;
}

/** Chest width at the shoulder. Broad is the drawn default, a little over two heads. */
export function chestWidth(body: BodyId): number {
  return 144 - bodyInset(body) * 2;
}

/** Full shoulder width. Broad is the default and the widest. */
export function shoulderSpan(body: BodyId): number {
  if (body === "narrow") return 0.4;
  if (body === "regular") return 0.48;
  return 0.56;
}

export function blendHex(from: string, to: string, amount: number): string {
  const [ar, ag, ab] = rgb(from);
  const [br, bg, bb] = rgb(to);
  const ch = (a: number, b: number) => Math.round(a + (b - a) * amount).toString(16).padStart(2, "0");
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`;
}

function pick<T extends string>(value: unknown, allowed: Set<T>, fallback: T): T {
  return typeof value === "string" && allowed.has(value as T) ? (value as T) : fallback;
}

export function normalisePerson(value: unknown): Person {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    schema: 1,
    skin: pick(record.skin, SKIN_IDS, DEFAULT_PERSON.skin),
    hair: pick(record.hair, HAIR_IDS, DEFAULT_PERSON.hair),
    hairColour: pick(record.hairColour, HAIR_COLOUR_IDS, DEFAULT_PERSON.hairColour),
    beard: pick(record.beard, BEARD_IDS, DEFAULT_PERSON.beard),
    glasses: pick(record.glasses, GLASSES_IDS, DEFAULT_PERSON.glasses),
    face: pick(record.face, FACE_IDS, DEFAULT_PERSON.face),
    eyes: pick(record.eyes, EYE_IDS, DEFAULT_PERSON.eyes),
    body: pick(record.body, BODY_IDS, DEFAULT_PERSON.body),
  };
}

export function parsePerson(text: string): Person {
  try {
    return normalisePerson(JSON.parse(text));
  } catch {
    return { ...DEFAULT_PERSON };
  }
}

export const PERSON_PATH = "person.json";
export const PERSON_STORAGE_KEY = "life-person";
