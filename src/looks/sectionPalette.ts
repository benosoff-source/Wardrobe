/** How Recipes and Budget borrow the Yard look. Outfits is unchanged either way. */
export type SectionPalette = "full" | "band";

export const SECTION_PALETTE_KEY = "life-section-palette";

export function readSectionPalette(): SectionPalette {
  try {
    return localStorage.getItem(SECTION_PALETTE_KEY) === "full" ? "full" : "band";
  } catch {
    return "band";
  }
}

export function writeSectionPalette(palette: SectionPalette) {
  try {
    localStorage.setItem(SECTION_PALETTE_KEY, palette);
  } catch {
    /* This browser is not storing anything. */
  }
}
