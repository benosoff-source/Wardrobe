import type { ClothItem, ClothType } from "./types";

type Look = Partial<Record<ClothType, ClothItem>>;

const SKIN = "#d7c2ae";
const HAIR = "#3a2a32";

function stroke(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.62) {
    const ch = (v: number) => Math.round(v * 0.5).toString(16).padStart(2, "0");
    return `#${ch(r)}${ch(g)}${ch(b)}`;
  }
  return "rgba(27,25,21,0.28)";
}

function Cloth({ d, color }: { d: string; color: string }) {
  return <path d={d} fill={color} stroke={stroke(color)} strokeWidth="1.4" strokeLinejoin="round" />;
}

/** High neck, narrow waist, hip hem. The cloth covers the torso. */
const TOP = [
  "M 92 104",
  "C 78 110 70 128 88 150",
  "C 96 160 84 170 66 182",
  "L 134 182",
  "C 116 170 104 160 112 150",
  "C 130 128 122 110 108 104",
  "Q 100 114 92 104",
  "Z",
].join(" ");

const SLEEVE_LEFT = "M 90 110 C 72 114 50 132 48 158 L 66 162 C 66 140 78 124 92 116 Z";
const SLEEVE_RIGHT = "M 110 110 C 128 114 150 132 152 158 L 134 162 C 134 140 122 124 108 116 Z";

/** Wide hips into slimmer legs. The waist meets the hem of the top. */
const TROUSERS = [
  "M 64 174",
  "C 52 196 68 250 74 324",
  "L 94 326",
  "L 99 180",
  "L 101 180",
  "L 106 326",
  "L 126 324",
  "C 132 250 148 196 136 174",
  "Z",
].join(" ");

/** Line only, so an empty figure is a sketch rather than a bare body. */
const CROQUIS = `${TOP} ${TROUSERS}`;

const HAIR_PATH = [
  "M 74 64",
  "C 66 28 80 10 100 10",
  "C 122 10 138 30 130 66",
  "C 152 92 158 140 146 188",
  "C 140 206 130 208 126 190",
  "L 122 150",
  "C 124 118 118 96 112 88",
  "L 88 88",
  "C 80 98 76 122 78 154",
  "C 80 190 70 210 62 192",
  "C 48 146 52 98 74 64",
  "Z",
].join(" ");

export function Figure({ look }: { look: Look }) {
  const tee = look.tee;
  const knit = look.knit;
  const mid = look.fleece;
  const coat = look.coat;
  const body = knit ?? tee;
  return (
    <figure className="figure">
      <svg viewBox="0 0 200 440" role="img" aria-label="Your outfit">
        <ellipse cx="100" cy="408" rx="46" ry="6" fill="#1b1915" opacity="0.08" />
        <path d={HAIR_PATH} fill={HAIR} stroke="rgba(244,239,230,0.38)" strokeWidth="1.3" />
        <path d={CROQUIS} fill="none" stroke="currentColor" strokeWidth="1.15" opacity="0.28" />
        {look.trousers ? <Cloth d={TROUSERS} color={look.trousers.color} /> : null}
        {look.socks ? (
          <>
            <Cloth d="M74 316 H94 V326 H74 Z" color={look.socks.color} />
            <Cloth d="M106 316 H126 V326 H106 Z" color={look.socks.color} />
          </>
        ) : null}
        {look.shoes ? (
          <>
            <Cloth d={shoe(68)} color={look.shoes.color} />
            <Cloth d={shoe(104)} color={look.shoes.color} />
          </>
        ) : null}
        {body ? (
          <>
            <Cloth d={SLEEVE_LEFT} color={body.color} />
            <Cloth d={SLEEVE_RIGHT} color={body.color} />
            <Cloth d={TOP} color={body.color} />
          </>
        ) : null}
        {tee && knit ? (
          <>
            <Cloth d="M92 100 H108 V112 H92 Z" color={tee.color} />
            <Cloth d="M68 172 H132 V186 H68 Z" color={tee.color} />
          </>
        ) : null}
        {mid ? <Open color={mid.color} hem={196} /> : null}
        {coat ? <Open color={coat.color} hem={268} /> : null}
        <path d="M94 78 H106 L104 108 L96 108 Z" fill={SKIN} />
        <ellipse cx="100" cy="58" rx="19" ry="24" fill={SKIN} />
        {look.hat ? <Cloth d="M68 46 C68 16 132 16 132 48 C132 64 68 64 68 46 Z" color={look.hat.color} /> : null}
      </svg>
    </figure>
  );
}

function Open({ color, hem }: { color: string; hem: number }) {
  const left = `M 88 108 L 52 124 L 46 ${hem} L 96 ${hem} L 96 158 C 86 138 86 120 88 108 Z`;
  const right = `M 112 108 L 148 124 L 154 ${hem} L 104 ${hem} L 104 158 C 114 138 114 120 112 108 Z`;
  return (
    <g>
      <Cloth d={SLEEVE_LEFT} color={color} />
      <Cloth d={SLEEVE_RIGHT} color={color} />
      <Cloth d={left} color={color} />
      <Cloth d={right} color={color} />
    </g>
  );
}

function shoe(x: number): string {
  return `M ${x} 326 H ${x + 32} Q ${x + 34} 340 ${x + 26} 340 H ${x + 6} Q ${x - 2} 340 ${x} 326 Z`;
}
