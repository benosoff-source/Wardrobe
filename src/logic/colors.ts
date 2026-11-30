/** Shared colour maths. Garment hex values stay as authored. */

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function mixHex(hex: string, toward: number, amount: number): string {
  const [r, g, b] = rgb(hex);
  const ch = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v + (toward - v) * amount)))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

/** White on dark cloth, ink on light cloth. */
export function inkFor(hex: string): "#ffffff" | "#1b1915" {
  return luminance(hex) > 0.48 ? "#1b1915" : "#ffffff";
}

/**
 * Thread colours for a weave. Dark cloth gets a modest lift so the
 * texture reads, without washing the ground out to grey or white.
 */
export function threadColors(hex: string): { hi: string; lo: string } {
  const lum = luminance(hex);
  if (lum > 0.72) return { hi: mixHex(hex, 0, 0.16), lo: mixHex(hex, 0, 0.3) };
  if (lum < 0.22) return { hi: mixHex(hex, 255, 0.34), lo: mixHex(hex, 255, 0.16) };
  return { hi: mixHex(hex, 255, 0.2), lo: mixHex(hex, 0, 0.18) };
}
