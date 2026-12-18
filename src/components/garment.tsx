import type { ReactNode } from "react";
import type { Item, Texture } from "../data/wardrobe";
import { isCoat, isSock, isTrouser } from "../data/wardrobe";
import { luminance, mixHex } from "../logic/colors";
import { trouserShape } from "../logic/outfit";

const STUDIO_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

/**
 * One studio drawing for every garment.
 * Same ground, same frame, same light from the upper left.
 * The cloth colour stays the wardrobe hex. Texture is a hint on top.
 */

export const GARMENT_KINDS = [
  "tee",
  "polo",
  "shirt",
  "overshirt",
  "jumper",
  "roll-neck",
  "cardigan",
  "zip",
  "hoodie",
  "fleece",
  "jacket",
  "blazer",
  "denim-jacket",
  "coat",
  "overcoat",
  "bomber",
  "jeans",
  "jeans-wide",
  "trousers",
  "trousers-wide",
  "barrel",
  "sweats",
  "joggers",
  "shorts",
  "beanie",
  "cap",
  "trainers",
  "boots",
  "loafers",
  "sock",
] as const;

export type GarmentKind = (typeof GARMENT_KINDS)[number];

const STUDIO = "#f4f1ec";
const GROUND = "#e3dcd2";

export function garmentKind(item: Item): GarmentKind | null {
  const name = item.name.toLowerCase();
  if (isSock(item) || item.id.startsWith("sock-")) return "sock";
  if (isCoat(item)) {
    if (item.texture === "sheepskin" || /bomber|blouson/.test(name)) return "bomber";
    return item.length === "long" ? "overcoat" : "coat";
  }
  if (item.id.startsWith("hat-") || /\b(beanie|cap)\b/.test(name)) return /beanie/.test(name) ? "beanie" : "cap";
  if (item.id.startsWith("shoes-") || /\b(trainers?|loafers?|boots?|shoes?|vivos)\b/.test(name)) {
    if (/boot/.test(name)) return "boots";
    if (/loafer/.test(name)) return "loafers";
    return "trainers";
  }
  if (isTrouser(item)) {
    if (/\bshorts?\b/.test(name)) return "shorts";
    if (item.lounge || /jogger/.test(name)) return "joggers";
    const shape = trouserShape(item);
    if (item.texture === "jersey" && shape !== "barrel") return "sweats";
    if (item.texture === "denim") return shape === "wide" ? "jeans-wide" : "jeans";
    if (shape === "barrel") return "barrel";
    if (shape === "wide") return "trousers-wide";
    return "trousers";
  }
  if (/\bpolo\b/.test(name)) return "polo";
  if (/hoodie/.test(name)) return "hoodie";
  if (/roll neck/.test(name)) return "roll-neck";
  if (item.fleece && /shirt|overshirt/.test(name)) return "overshirt";
  if (item.fleece) return "fleece";
  if (item.jacket && /blazer/.test(name)) return "blazer";
  if (item.jacket && (item.texture === "denim" || /denim/.test(name))) return "denim-jacket";
  if (item.jacket && /blouson|bomber/.test(name)) return "bomber";
  if (item.jacket) return "overshirt";
  if (/zip/.test(name)) return "zip";
  if (/cardigan/.test(name)) return "cardigan";
  if (/\b(jacket|overshirt)\b/.test(name)) return "overshirt";
  if (/\bshirt\b/.test(name)) return "shirt";
  if (item.id.startsWith("tee-") || /\btee\b/.test(name)) return "tee";
  if (item.id.startsWith("knit-") || item.texture === "knit" || item.texture === "cable") return "jumper";
  return null;
}

function edge(color: string): string {
  return luminance(color) < 0.22 ? mixHex(color, 255, 0.38) : mixHex(color, 0, 0.4);
}

function thread(color: string, motif?: string): string {
  if (motif) return motif;
  return luminance(color) > 0.6 ? mixHex(color, 0, 0.24) : mixHex(color, 255, 0.34);
}

function shade(color: string): string {
  return luminance(color) < 0.22 ? mixHex(color, 255, 0.16) : mixHex(color, 0, 0.14);
}

type Ink = { color: string; edge: string; thread: string; shade: string };

function inkOf(item: Item): Ink {
  return { color: item.color, edge: edge(item.color), thread: thread(item.color, item.motif), shade: shade(item.color) };
}


function Body({ d, ink }: { d: string; ink: Ink }) {
  return <path d={d} fill={ink.color} stroke={ink.edge} strokeWidth="3" strokeLinejoin="round" />;
}

function Seam({ d, ink, width = 2.5 }: { d: string; ink: Ink; width?: number }) {
  return <path d={d} fill="none" stroke={ink.edge} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

function Mark({ d, ink, width = 2.4 }: { d: string; ink: Ink; width?: number }) {
  return <path d={d} fill="none" stroke={ink.thread} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

function Texture({ item, place }: { item: Item; place: "torso" | "legs" | "legs-narrow" | "sock" | "hat" }) {
  const ink = inkOf(item);
  const marks = marksFor(item.texture, place);
  if (marks.length === 0 && item.texture !== "fleece" && item.texture !== "suede" && item.texture !== "sheepskin") return null;
  const dots = item.texture === "sheepskin" || item.texture === "fleece" || item.texture === "suede";
  return (
    <g>
      {marks.map((d) => (
        <Mark key={d} d={d} ink={ink} width={item.texture === "fine-rib" ? 1.6 : 2.4} />
      ))}
      {dots ? <Dots texture={item.texture} place={place} ink={ink} /> : null}
    </g>
  );
}

function marksFor(texture: Texture, place: "torso" | "legs" | "legs-narrow" | "sock" | "hat"): string[] {
  if (place === "hat") {
    if (texture === "knit" || texture === "rib" || texture === "fine-rib") return ["M108 168 H192", "M112 180 H188", "M118 192 H182"];
    return [];
  }
  if (place === "sock") {
    if (texture === "triangles") return ["M138 148 L150 132 L162 148", "M134 184 L150 166 L166 184", "M138 218 L150 202 L162 218"];
    if (texture === "rib" || texture === "fine-rib") return ["M136 100 V200", "M150 96 V204", "M164 100 V200"];
    if (texture === "stripe") return ["M128 124 H172", "M128 144 H172", "M130 164 H170", "M132 184 H168"];
    return ["M128 108 H172", "M128 124 H172"];
  }
  if (place === "legs" || place === "legs-narrow") {
    const narrow = place === "legs-narrow";
    const left: [number, number] = narrow ? [128, 144] : [104, 136];
    const right: [number, number] = narrow ? [156, 172] : [164, 196];
    return legMarks(texture, left, right);
  }
  if (texture === "denim") return ["M122 138 L144 164", "M124 176 L144 202", "M156 138 L178 164", "M156 176 L176 202"];
  if (texture === "herringbone") return [136, 164, 192].flatMap((y) => [`M122 ${y} L136 ${y - 12} L150 ${y}`, `M150 ${y} L164 ${y - 12} L178 ${y}`]);
  if (texture === "cords" || texture === "rib" || texture === "fine-rib") {
    const xs = texture === "fine-rib" ? [126, 136, 146, 156, 166, 176] : [128, 142, 156, 170];
    return xs.map((x) => `M${x} 124 V214`);
  }
  if (texture === "cable") return ["M134 124 C134 156 166 156 166 188 C166 214 134 214 134 232", "M166 124 C166 156 134 156 134 188 C134 214 166 214 166 232"];
  if (texture === "knit") return ["M120 146 C136 134 150 158 166 146 C180 134 188 152 192 144", "M120 178 C136 166 150 190 166 178 C180 166 188 184 192 176", "M120 210 C136 198 150 222 166 210 C180 198 188 216 192 208"];
  if (texture === "stripe") return [132, 158, 184, 210].map((y) => `M120 ${y} H180`);
  if (texture === "check") return ["M120 132 H180", "M120 164 H180", "M120 196 H180", "M136 120 V214", "M164 120 V214"];
  if (texture === "weave") return ["M128 140 H172", "M150 128 V176", "M128 188 H172", "M150 176 V220"];
  if (texture === "jersey") return [146, 174, 202].map((y) => `M124 ${y} H176`);
  if (texture === "wax" || texture === "sheen" || texture === "leather") return ["M122 156 C144 146 160 174 180 160", "M126 194 C148 184 164 210 178 198"];
  return [];
}

function legMarks(texture: Texture, left: [number, number], right: [number, number]): string[] {
  const band = (side: [number, number], y0: number, y1: number) => {
    const [a, b] = side;
    const mid = (a + b) / 2;
    if (texture === "denim") {
      return [0, 1, 2].map((step) => {
        const y = y0 + step * 28;
        return `M${a + 2} ${y} L${b - 2} ${y + 22}`;
      });
    }
    if (texture === "herringbone") {
      return [y0, y0 + 32, y0 + 64].map((y) => `M${a + 2} ${y} L${mid} ${y - 10} L${b - 2} ${y}`);
    }
    if (texture === "cords" || texture === "rib" || texture === "fine-rib") {
      const xs = texture === "fine-rib" ? [a + 3, mid, b - 3] : [a + 4, b - 4];
      return xs.map((x) => `M${x} ${y0} V${y1}`);
    }
    if (texture === "jersey") return [y0 + 8, y0 + 36, y0 + 64].map((y) => `M${a + 2} ${y} H${b - 2}`);
    if (texture === "weave") return [`M${a + 3} ${y0 + 16} H${b - 3}`, `M${mid} ${y0} V${y0 + 28}`, `M${a + 3} ${y0 + 48} H${b - 3}`];
    return [`M${mid} ${y0} V${y1}`];
  };
  return [...band(left, 118, 228), ...band(right, 118, 228)];
}

function Dots({ texture, place, ink }: { texture: Texture; place: "torso" | "legs" | "legs-narrow" | "sock" | "hat"; ink: Ink }) {
  const r = texture === "sheepskin" ? 3.2 : texture === "fleece" ? 2.2 : 1.6;
  const spots =
    place === "hat"
      ? [
          [132, 120],
          [168, 128],
          [150, 150],
        ]
      : place === "legs"
        ? [
            [132, 120],
            [168, 136],
            [140, 168],
            [166, 188],
            [134, 210],
            [162, 214],
          ]
        : [
            [128, 136],
            [160, 128],
            [142, 160],
            [174, 168],
            [126, 190],
            [156, 198],
            [176, 206],
          ];
  return (
    <g fill={ink.thread}>
      {spots.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
      ))}
    </g>
  );
}

function Collar({ ink, accent }: { ink: Ink; accent?: string }) {
  return (
    <path
      d="M128 110 L116 86 L146 100 L150 108 L154 100 L184 86 L172 110 Z"
      fill={accent ?? ink.color}
      stroke={ink.edge}
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  );
}

function Buttons({ ink, ys, r = 3.2 }: { ink: Ink; ys: number[]; r?: number }) {
  return (
    <g fill={ink.edge}>
      {ys.map((cy) => (
        <circle key={cy} cx="150" cy={cy} r={r} />
      ))}
    </g>
  );
}

function TopDetails({ item, ink, long = false }: { item: Item; ink: Ink; long?: boolean }) {
  return (
    <>
      <Texture item={item} place="torso" />
      <Seam d={long ? "M96 168 L118 150 L118 228" : "M104 156 L122 146 L122 228"} ink={ink} />
      <Seam d={long ? "M204 168 L182 150 L182 228" : "M196 156 L178 146 L178 228"} ink={ink} />
      {item.accent ? <path d="M132 96 H168 V108 H132 Z" fill={item.accent} /> : null}
    </>
  );
}

function Tee({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d="M122 104 C122 84 134 70 150 70 C166 70 178 84 178 104 L204 116 C224 128 236 142 228 160 L214 172 L188 150 L188 230 L112 230 L112 150 L86 172 L72 160 C64 142 76 128 96 116 Z" ink={ink} />
      <TopDetails item={item} ink={ink} />
      <Seam d="M128 104 Q150 118 172 104" ink={ink} />
    </>
  );
}

function Polo({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Tee item={item} />
      <Collar ink={ink} accent={item.accent} />
      <Seam d="M150 104 V150" ink={ink} />
      <Buttons ink={ink} ys={[118, 132, 146]} />
    </>
  );
}

function Overshirt({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Body d="M120 108 C120 92 136 80 150 86 C164 80 180 92 180 108 L208 120 L236 196 L214 208 L186 156 L186 234 L114 234 L114 156 L86 208 L64 196 L92 120 Z" ink={ink} />
      <Collar ink={ink} accent={item.accent} />
      <Texture item={item} place="torso" />
      <Seam d="M150 108 V228" ink={ink} />
      <Buttons ink={ink} ys={[128, 150, 172, 194, 216]} />
      <Seam d="M118 148 H148 V176 H118 Z" ink={ink} />
      <Seam d="M96 176 L116 156" ink={ink} />
      <Seam d="M204 176 L184 156" ink={ink} />
    </>
  );
}

/** Crisp button-down: point collar folded down, slim cuffs, shirttail hem. */
const SHIRT = "M122 112 L74 162 L90 176 L128 136 L128 214 C140 202 160 202 172 214 L172 136 L210 176 L226 162 L178 112 L162 120 L150 132 L138 120 Z";

function ShirtStripes({ ink }: { ink: Ink }) {
  const body = [136, 144, 156, 164].map((x) => `M${x} 140 V206`);
  const left = ["M116 126 L94 162", "M124 130 L104 164"];
  const right = ["M184 126 L206 162", "M176 130 L196 164"];
  return (
    <g>
      {[...body, ...left, ...right].map((d) => (
        <Mark key={d} d={d} ink={ink} width={1.45} />
      ))}
    </g>
  );
}

function ShirtCheck({ ink }: { ink: Ink }) {
  const vertical = [134, 142, 150, 158, 166].map((x) => `M${x} 138 V208`);
  const horizontal = [150, 164, 178, 192, 206].map((y) => `M130 ${y} H170`);
  const sleeves = ["M116 128 L96 160", "M108 138 L98 162", "M184 128 L204 160", "M192 138 L202 162"];
  return (
    <g>
      {[...vertical, ...horizontal, ...sleeves].map((d) => (
        <Mark key={d} d={d} ink={ink} width={1.35} />
      ))}
    </g>
  );
}

function Shirt({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Body d={SHIRT} ink={ink} />
      <path d="M138 110 L150 118 L144 146 L124 124 Z" fill={item.accent ?? ink.color} stroke={ink.edge} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M162 110 L150 118 L156 146 L176 124 Z" fill={item.accent ?? ink.color} stroke={ink.edge} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M144 114 L150 130 L156 114 Z" fill="#f4f1ec" />
      <path d="M148.2 134 H151.8 V208 H148.2 Z" fill={ink.shade} />
      {item.texture === "stripe" ? <ShirtStripes ink={ink} /> : null}
      {item.texture === "check" ? <ShirtCheck ink={ink} /> : null}
      <Seam d="M132 146 H146 V160 H132 Z" ink={ink} width={1.6} />
      <Seam d="M78 158 L92 172" ink={ink} width={1.6} />
      <Seam d="M222 158 L208 172" ink={ink} width={1.6} />
      <Buttons ink={ink} ys={[148, 166, 184, 202]} r={1.8} />
      <circle cx="84" cy="166" r="1.6" fill={ink.edge} />
      <circle cx="216" cy="166" r="1.6" fill={ink.edge} />
    </>
  );
}

const JUMPER = "M118 102 C116 80 132 66 150 66 C168 66 184 80 182 102 L214 116 L248 196 L224 210 L190 148 L190 232 L110 232 L110 148 L76 210 L52 196 L86 116 Z";

function Jumper({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d={JUMPER} ink={ink} />
      <TopDetails item={item} ink={ink} long />
      <Seam d="M128 100 Q150 116 172 100" ink={ink} />
      <Seam d="M110 214 H190" ink={ink} />
      <Seam d="M58 188 H78" ink={ink} />
      <Seam d="M222 188 H242" ink={ink} />
    </>
  );
}

function RollNeck({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Jumper item={item} />
      <path d="M134 92 H166 V52 H134 Z" fill={item.accent ?? ink.color} stroke={ink.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <Seam d="M134 66 H166 M134 78 H166" ink={ink} />
    </>
  );
}

function Cardigan({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Jumper item={item} />
      <Seam d="M142 108 L136 226 M158 108 L164 226" ink={ink} width={3} />
      <Buttons ink={ink} ys={[124, 150, 176, 202]} />
    </>
  );
}

function ZipLayer({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Jumper item={item} />
      <path d="M150 104 V226" fill="none" stroke={item.accent ?? ink.edge} strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" />
      {item.accent ? <path d="M138 78 H162 V100 H138 Z" fill={item.accent} /> : null}
    </>
  );
}

function Hoodie({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<path d="M112 112 Q150 36 188 112 Q150 78 112 112 Z" fill={ink.color} stroke={ink.edge} strokeWidth="3" strokeLinejoin="round" />
      <Body d={JUMPER} ink={ink} />
      <TopDetails item={item} ink={ink} long />
      <Seam d="M150 108 V150" ink={ink} />
    </>
  );
}

function Fleece({ item }: { item: Item }) {
  return (
    <>
      <Jumper item={item} />
      {item.accent ? (
        <>
          <path d="M128 92 H172 V108 H128 Z" fill={item.accent} />
          <path d="M58 184 H80 V198 H58 Z" fill={item.accent} />
          <path d="M220 184 H242 V198 H220 Z" fill={item.accent} />
        </>
      ) : null}
    </>
  );
}

function Jacket({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d="M116 108 L104 84 L150 102 L196 84 L184 108 L214 124 L240 188 L216 202 L186 150 L186 228 L114 228 L114 150 L84 202 L60 188 L86 124 Z" ink={ink} />
      <Texture item={item} place="torso" />
      <Seam d="M150 108 V222" ink={ink} />
      <Buttons ink={ink} ys={[132, 156, 180, 204]} />
      <Seam d="M118 214 H182" ink={ink} />
      {item.accent ? <path d="M132 90 H168 L150 108 Z" fill={item.accent} /> : null}
    </>
  );
}

function Blazer({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d="M112 100 L150 84 L188 100 L214 124 L232 196 L208 208 L184 156 L184 240 L116 240 L116 156 L92 208 L68 196 L86 124 Z" ink={ink} />
      <path d="M150 96 L116 154 L130 160 L150 122 L170 160 L184 154 Z" fill={ink.shade} stroke={ink.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <Texture item={item} place="torso" />
      <Buttons ink={ink} ys={[168, 192, 216]} />
      <Seam d="M122 186 H146 V202 H122 Z M154 186 H178 V202 H154 Z" ink={ink} />
    </>
  );
}

function DenimJacket({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Overshirt item={item} />
      <Seam d="M156 140 H184 V164 H156 Z" ink={ink} />
    </>
  );
}

function Coat({ item, hem }: { item: Item; hem: number }) {
  const ink = inkOf(item);
  const d = `M108 96 L150 78 L192 96 L220 122 L236 200 L210 214 L184 156 L184 ${hem} L116 ${hem} L116 156 L90 214 L64 200 L80 122 Z`;
  return (
    <>
<Body d={d} ink={ink} />
      <path d="M150 92 L112 156 L128 164 L150 116 L172 164 L188 156 Z" fill={ink.shade} stroke={ink.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <Texture item={item} place="torso" />
      <Buttons ink={ink} ys={[150, 176, 202]} />
    </>
  );
}

function Bomber({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d="M116 112 C116 92 132 80 150 80 C168 80 184 92 184 112 L214 128 L238 186 L214 200 L186 156 L186 214 L114 214 L114 156 L86 200 L62 186 L86 128 Z" ink={ink} />
      <ellipse cx="150" cy="96" rx="28" ry="14" fill={item.accent ?? ink.shade} stroke={ink.edge} strokeWidth="2.5" />
      <Texture item={item} place="torso" />
      <Seam d="M150 110 V208" ink={ink} />
      <Seam d="M118 198 H182" ink={ink} />
      <Seam d="M70 176 H90 M210 176 H230" ink={ink} />
    </>
  );
}

function Legs({ item, d, narrow = false }: { item: Item; d: string; narrow?: boolean }) {
  const ink = inkOf(item);
  return (
    <>
<Body d={d} ink={ink} />
      <Texture item={item} place={narrow ? "legs-narrow" : "legs"} />
    </>
  );
}

const JEANS = "M112 60 H188 V82 H180 L172 238 H156 L150 146 L144 238 H128 L120 82 H112 Z";
const JEANS_WIDE = "M100 60 H200 V80 H194 L214 238 H160 L150 138 L140 238 H86 L106 80 H100 Z";
const TROUSERS = "M114 60 H186 V84 H178 L172 238 H156 L150 148 L144 238 H128 L122 84 H114 Z";
const TROUSERS_WIDE = "M102 60 H198 V82 H192 L210 238 H160 L150 142 L140 238 H90 L108 82 H102 Z";
const BARREL = "M114 60 H186 V86 C210 128 200 188 170 238 H156 L150 146 L144 238 H130 C100 188 90 128 114 86 Z";
const SWEATS = "M102 68 H198 V92 H192 L208 220 H166 L150 146 L134 220 H92 L108 92 H102 Z";
const JOGGERS = "M116 68 H184 V90 H178 L164 220 H156 L150 146 L144 220 H136 L122 90 H116 Z";
const SHORTS = "M112 86 H188 V108 H180 L172 188 H156 L150 140 L144 188 H128 L120 108 H112 Z";

function Pants({ item, d, jeans = false, narrow = false }: { item: Item; d: string; jeans?: boolean; narrow?: boolean }) {
  const ink = inkOf(item);
  const dress = !jeans && (item.texture === "weave" || item.texture === "plain");
  return (
    <>
      <Legs item={item} d={d} narrow={narrow} />
      <Seam d={narrow ? "M124 78 H176" : "M112 76 H188"} ink={ink} />
      {jeans ? <Seam d="M136 90 Q150 112 164 90 M150 76 V120" ink={ink} /> : null}
      {dress ? <Seam d={narrow ? "M136 108 V230 M164 108 V230" : "M124 108 V230 M176 108 V230"} ink={ink} /> : null}
    </>
  );
}

function Beanie({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<Body d="M96 168 Q96 78 150 70 Q204 78 204 168 V196 H96 Z" ink={ink} />
      <Texture item={item} place="hat" />
      {item.accent ? <circle cx="150" cy="124" r="10" fill={item.accent} /> : null}
    </>
  );
}

function Cap({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
<path d="M78 176 Q150 214 222 176 Q150 196 78 176 Z" fill={ink.color} stroke={ink.edge} strokeWidth="3" strokeLinejoin="round" />
      <Body d="M96 176 Q96 96 150 86 Q204 96 204 176 Q150 160 96 176 Z" ink={ink} />
      <Texture item={item} place="hat" />
      <Seam d="M150 96 V168 M108 150 Q150 132 192 150" ink={ink} />
      {item.accent ? <rect x="132" y="124" width="36" height="22" rx="4" fill={item.accent} /> : null}
    </>
  );
}

function Shoe({ item, d, sole }: { item: Item; d: string; sole: string }) {
  const ink = inkOf(item);
  return (
    <>
<Body d={d} ink={ink} />
      <path d={sole} fill={ink.shade} />
    </>
  );
}

function Trainers({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Shoe
        item={item}
        d="M46 150 C70 112 124 104 176 112 C214 118 240 108 262 132 L266 168 C248 198 64 206 42 176 Z"
        sole="M42 174 C70 206 240 210 266 166 L260 182 C220 214 70 212 38 186 Z"
      />
      <Seam d="M118 136 H168 M122 150 H170 M126 164 H166 M214 128 Q236 150 228 170" ink={ink} />
    </>
  );
}

function Boots({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Shoe
        item={item}
        d="M72 78 H140 V146 C186 136 230 132 262 152 L266 174 C240 206 86 214 64 186 L70 150 C60 118 64 78 72 78 Z"
        sole="M64 184 C96 214 240 214 266 172 L258 190 C214 220 90 218 58 192 Z"
      />
      <Seam d="M140 86 V158 M96 132 H140" ink={ink} />
    </>
  );
}

function Loafers({ item }: { item: Item }) {
  const ink = inkOf(item);
  return (
    <>
      <Shoe
        item={item}
        d="M52 156 C78 124 128 118 176 126 C214 132 240 122 260 144 L264 170 C242 200 72 208 48 178 Z"
        sole="M48 176 C78 208 236 210 264 168 L256 184 C214 214 74 212 44 188 Z"
      />
      <path d="M132 150 H176 V166 H132 Z" fill={ink.shade} stroke={ink.edge} strokeWidth="2.5" />
    </>
  );
}

function Sock({ item }: { item: Item }) {
  const ink = inkOf(item);
  const toe = item.accent && item.accentAt === "foot";
  return (
    <>
<Body d="M118 64 H182 V214 Q182 250 150 250 Q118 250 118 214 Z" ink={ink} />
      <Texture item={item} place="sock" />
      <Seam d="M118 92 H182 M118 108 H182" ink={ink} />
      {toe ? <path d="M118 206 Q150 248 182 206 V214 Q182 250 150 250 Q118 250 118 214 Z" fill={item.accent} /> : null}
      {item.accent && item.accentAt === "side" ? <path d="M166 108 H182 V214 Q182 242 174 246 V108 Z" fill={item.accent} /> : null}
      {toe && item.accentTexture === "stripe" ? <Seam d="M124 214 H176 M128 226 H172" ink={ink} /> : null}
    </>
  );
}

function draw(kind: GarmentKind, item: Item): ReactNode {
  if (kind === "tee") return <Tee item={item} />;
  if (kind === "polo") return <Polo item={item} />;
  if (kind === "shirt") return <Shirt item={item} />;
  if (kind === "overshirt") return <Overshirt item={item} />;
  if (kind === "jumper") return <Jumper item={item} />;
  if (kind === "roll-neck") return <RollNeck item={item} />;
  if (kind === "cardigan") return <Cardigan item={item} />;
  if (kind === "zip") return <ZipLayer item={item} />;
  if (kind === "hoodie") return <Hoodie item={item} />;
  if (kind === "fleece") return <Fleece item={item} />;
  if (kind === "jacket") return <Jacket item={item} />;
  if (kind === "blazer") return <Blazer item={item} />;
  if (kind === "denim-jacket") return <DenimJacket item={item} />;
  if (kind === "coat") return <Coat item={item} hem={236} />;
  if (kind === "overcoat") return <Coat item={item} hem={248} />;
  if (kind === "bomber") return <Bomber item={item} />;
  if (kind === "jeans") return <Pants item={item} d={JEANS} jeans narrow />;
  if (kind === "jeans-wide") return <Pants item={item} d={JEANS_WIDE} jeans />;
  if (kind === "trousers") return <Pants item={item} d={TROUSERS} narrow />;
  if (kind === "trousers-wide") return <Pants item={item} d={TROUSERS_WIDE} />;
  if (kind === "barrel") return <Pants item={item} d={BARREL} />;
  if (kind === "sweats") return <Pants item={item} d={SWEATS} />;
  if (kind === "joggers") return <Pants item={item} d={JOGGERS} narrow />;
  if (kind === "shorts") return <Pants item={item} d={SHORTS} narrow />;
  if (kind === "beanie") return <Beanie item={item} />;
  if (kind === "cap") return <Cap item={item} />;
  if (kind === "trainers") return <Trainers item={item} />;
  if (kind === "boots") return <Boots item={item} />;
  if (kind === "loafers") return <Loafers item={item} />;
  return <Sock item={item} />;
}

/** Every drawing is scaled into this share of the frame, then centred. */
const FILL = 0.88;
const FRAME = 300;

/**
 * Tight bounds of each template's paths, in the unscaled drawing.
 * Measured from the artwork (not the studio ground) so a cap, a sock,
 * and a coat all land in the same inset.
 */
const ART_BOUNDS: Record<GarmentKind, { x: number; y: number; w: number; h: number }> = {
  tee: { x: 69, y: 70, w: 161, h: 160 },
  polo: { x: 69, y: 70, w: 161, h: 160 },
  shirt: { x: 74, y: 108, w: 152, h: 106 },
  overshirt: { x: 64, y: 84, w: 172, h: 150 },
  jumper: { x: 52, y: 66, w: 196, h: 166 },
  "roll-neck": { x: 52, y: 52, w: 196, h: 180 },
  cardigan: { x: 52, y: 66, w: 196, h: 166 },
  zip: { x: 52, y: 66, w: 196, h: 166 },
  hoodie: { x: 52, y: 36, w: 196, h: 196 },
  fleece: { x: 52, y: 66, w: 196, h: 166 },
  jacket: { x: 60, y: 84, w: 180, h: 144 },
  blazer: { x: 68, y: 84, w: 164, h: 156 },
  "denim-jacket": { x: 64, y: 84, w: 172, h: 150 },
  coat: { x: 64, y: 78, w: 172, h: 158 },
  overcoat: { x: 64, y: 78, w: 172, h: 170 },
  bomber: { x: 62, y: 80, w: 176, h: 140 },
  jeans: { x: 112, y: 60, w: 76, h: 178 },
  "jeans-wide": { x: 86, y: 60, w: 128, h: 178 },
  trousers: { x: 114, y: 60, w: 72, h: 178 },
  "trousers-wide": { x: 90, y: 60, w: 120, h: 178 },
  barrel: { x: 101, y: 60, w: 99, h: 178 },
  sweats: { x: 92, y: 68, w: 116, h: 152 },
  joggers: { x: 116, y: 68, w: 68, h: 152 },
  shorts: { x: 112, y: 86, w: 76, h: 102 },
  beanie: { x: 96, y: 70, w: 108, h: 126 },
  cap: { x: 78, y: 86, w: 144, h: 109 },
  trainers: { x: 38, y: 109, w: 228, h: 97 },
  boots: { x: 58, y: 78, w: 208, h: 134 },
  loafers: { x: 44, y: 123, w: 220, h: 83 },
  sock: { x: 118, y: 64, w: 64, h: 186 },
};

function frameOf(kind: GarmentKind): string {
  const box = ART_BOUNDS[kind];
  const scale = (FRAME * FILL) / Math.max(box.w, box.h);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return `translate(${FRAME / 2} ${FRAME / 2}) scale(${scale}) translate(${-cx} ${-cy})`;
}

export function GarmentSvg({ item, kind }: { item: Item; kind: GarmentKind }) {
  return (
    <svg className="swatch-svg" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style={STUDIO_STYLE}>
      <rect width="300" height="300" fill={STUDIO} />
      <ellipse cx="150" cy="284" rx="86" ry="7" fill={GROUND} />
      <g data-art transform={frameOf(kind)}>
        {draw(kind, item)}
      </g>
    </svg>
  );
}
