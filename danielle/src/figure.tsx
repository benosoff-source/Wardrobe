import type { ClothItem, ClothType } from "./types";

type Look = Partial<Record<ClothType, ClothItem>>;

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

export function Figure({ look }: { look: Look }) {
  const tee = look.tee;
  const knit = look.knit;
  const mid = look.fleece;
  const coat = look.coat;
  const body = knit ?? tee;
  return (
    <figure className="figure">
      <svg viewBox="0 0 200 420" role="img" aria-label="Your outfit">
        <ellipse cx="100" cy="392" rx="42" ry="6" fill="#1b1915" opacity="0.08" />
        {look.trousers ? <Cloth d="M74 176 L66 300 L94 302 L99 178 L101 178 L106 302 L134 300 L126 176 Z" color={look.trousers.color} /> : null}
        {look.socks ? (
          <>
            <Cloth d="M73 300 H85 V304 H73 Z" color={look.socks.color} />
            <Cloth d="M115 300 H127 V304 H115 Z" color={look.socks.color} />
          </>
        ) : null}
        {look.shoes ? (
          <>
            <Cloth d={shoe(68)} color={look.shoes.color} />
            <Cloth d={shoe(110)} color={look.shoes.color} />
          </>
        ) : null}
        {body ? <Cloth d="M84 108 H116 L122 168 H78 Z M78 112 C62 118 48 140 52 162 L68 158 C64 140 74 122 84 116 Z M122 112 C138 118 152 140 148 162 L132 158 C136 140 126 122 116 116 Z" color={body.color} /> : null}
        {tee && knit ? (
          <>
            <Cloth d="M88 100 H112 V110 H88 Z" color={tee.color} />
            <Cloth d="M82 164 H118 V172 H82 Z" color={tee.color} />
          </>
        ) : null}
        {mid ? <Open color={mid.color} hem={176} edge={92} /> : null}
        {coat ? <Open color={coat.color} hem={250} edge={80} /> : null}
        <path d="M92 78 H108 V104 Q100 110 92 104 Z" fill="#d7c2ae" />
        <circle cx="100" cy="52" r="26" fill="#d7c2ae" />
        {look.hat ? <Cloth d="M74 40 C74 18 126 18 126 44 C126 56 74 56 74 40 Z" color={look.hat.color} /> : null}
      </svg>
    </figure>
  );
}

function Open({ color, hem, edge }: { color: string; hem: number; edge: number }) {
  const right = 200 - edge;
  const left = `M84 108 L${edge} 118 L${edge} ${hem} L74 ${hem} L72 132 Z`;
  const other = `M116 108 L${right} 118 L${right} ${hem} L126 ${hem} L128 132 Z`;
  const sleeve = "M84 108 C70 112 52 128 48 150 L64 154 C66 136 76 120 86 114 Z";
  const otherSleeve = "M116 108 C130 112 148 128 152 150 L136 154 C134 136 124 120 114 114 Z";
  return (
    <g>
      <Cloth d={sleeve} color={color} />
      <Cloth d={otherSleeve} color={color} />
      <Cloth d={left} color={color} />
      <Cloth d={other} color={color} />
    </g>
  );
}

function shoe(x: number): string {
  return `M ${x} 308 H ${x + 22} Q ${x + 22} 318 ${x + 18} 318 H ${x + 4} Q ${x} 318 ${x} 308 Z`;
}
