import { useId } from "react";
import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import { luminance, mixHex, threadColors } from "../logic/colors";
import { trouserShape } from "../logic/outfit";
import { TexturePattern } from "./Swatch";

const FIGURE_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

const SKIN = "#d7c2ae";

export type FigureLook = {
  trousers: Trouser | null;
  tee: Item | null;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item | null;
  sock: Sock | null;
};

/**
 * Broad level shoulder, then a curve into the arm. The sleeve is its own shape
 * from that curve to the wrist, joined at the armpit, so it is not a box and not a
 * separate limb.
 */
function longSleeves(_neck: number, hem: number): string {
  return [
    "M 86 104",
    "C 72 100 56 102 48 108",
    "C 42 118 44 132 46 146",
    "L 54 184",
    "C 56 192 66 194 68 186",
    "L 64 140",
    "C 68 128 72 122 76 132",
    `L 78 ${hem}`,
    `L 122 ${hem}`,
    "L 124 132",
    "C 128 122 132 128 136 140",
    "L 132 186",
    "C 134 194 144 192 146 184",
    "L 154 146",
    "C 156 132 158 118 152 108",
    "C 144 102 128 100 114 104",
    "C 108 116 92 116 86 104",
    "Z",
  ].join(" ");
}

function shortSleeves(_neck: number, hem: number): string {
  return [
    "M 86 104",
    "C 72 100 56 102 48 108",
    "C 44 118 46 136 52 154",
    "L 66 156",
    "C 70 146 74 138 76 146",
    `L 78 ${hem}`,
    `L 122 ${hem}`,
    "L 124 146",
    "C 126 138 130 146 134 156",
    "L 148 154",
    "C 154 136 156 118 152 108",
    "C 144 102 128 100 114 104",
    "C 108 116 92 116 86 104",
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M62 186 L40 328 L86 330 L98 200 L102 200 L114 330 L160 328 L138 186 Z";
  if (leg === "barrel") return "M70 186 C48 236 44 286 64 328 L90 330 C98 292 100 246 98 200 L102 200 C100 246 102 292 110 330 L136 328 C156 286 152 236 130 186 Z";
  if (leg === "jogger") return "M72 186 C60 240 72 292 82 318 L96 330 L100 200 L100 200 L104 330 L118 318 C128 292 140 240 128 186 Z";
  return "M74 186 L66 328 L92 330 L99 200 L101 200 L108 330 L134 328 L126 186 Z";
}

/** Cream, white and ecru sit on a cream page, so their edge has to be darker than the cloth. */
function clothStroke(hex: string): { color: string; width: number } {
  if (luminance(hex) > 0.62) return { color: mixHex(hex, 0, 0.5), width: 1.8 };
  return { color: threadColors(hex).hi, width: 1.1 };
}

function Cloth({ d, item, pid }: { d: string; item: Item; pid: string }) {
  const stroke = clothStroke(item.color);
  return (
    <g data-item={item.id}>
      <path d={d} fill={item.color} />
      {item.texture !== "plain" ? (
        <>
          <TexturePattern id={pid} color={item.color} texture={item.texture} motif={item.motif} />
          <path d={d} fill={`url(#${pid})`} />
        </>
      ) : null}
      <path d={d} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinejoin="round" />
    </g>
  );
}

const KNIT_NECK = 102;
const KNIT_HEM = 196;
const TEE_NECK = 102;
const TEE_HEM = 196;

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const teeOnly = !!look.tee && !look.knit && !look.fleece && !look.coat;
  const closed = look.knit ?? look.tee;
  const teeTrim = look.tee && look.knit ? look.tee : null;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;
  const coatHem = look.coat?.length === "long" ? 300 : 222;

  return (
    <figure
      className="figure"
      data-figure={leg}
      data-body={closed?.id ?? ""}
      data-trim={teeTrim?.id ?? ""}
      data-tee={look.tee?.id ?? ""}
      data-knit={look.knit?.id ?? ""}
      data-mid={look.fleece?.id ?? ""}
      data-coat={look.coat?.id ?? ""}
      style={FIGURE_STYLE}
    >
      <svg viewBox="0 0 200 460" role="img" aria-label={caption ?? "Outfit on a figure"}>
        <g transform="translate(0 28)">
          <ellipse cx="100" cy="400" rx="46" ry="6" fill="#1b1915" opacity="0.08" />
          {look.trousers ? <Cloth d={legPath(leg)} item={look.trousers} pid={`${uid}leg`} /> : null}
          {look.sock ? <SockBands item={look.sock} pid={`${uid}sock`} /> : null}
          {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} /> : null}
          {teeOnly ? <SkinArms /> : null}
          {look.knit ? <Cloth d={longSleeves(KNIT_NECK, KNIT_HEM)} item={look.knit} pid={`${uid}knit`} /> : null}
          {!look.knit && look.tee ? <Cloth d={shortSleeves(TEE_NECK, TEE_HEM)} item={look.tee} pid={`${uid}tee`} /> : null}
          {teeTrim ? <HemStrip item={teeTrim} hem={KNIT_HEM} pid={`${uid}hem`} /> : null}
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={222} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} /> : null}
          <path d="M90 86 H110 V102 Q100 108 90 102 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="60" r="28" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M74 52 C74 26 126 26 126 54 C126 64 74 64 74 52 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M 90 102 H 110 V 110 H 90 Z" item={item} pid={pid} />;
}

function HemStrip({ item, hem, pid }: { item: Item; hem: number; pid: string }) {
  return (
    <g data-trim-item={item.id}>
      <Cloth d={`M 76 ${hem} H 124 V ${hem + 10} H 76 Z`} item={item} pid={pid} />
    </g>
  );
}

/**
 * One side of an open layer: the sleeve is the arm, joined to a front panel at the
 * shoulder and armpit. The centre is left open.
 */
function OpenLayer({ item, pid, hem }: { item: Item; pid: string; hem: number }) {
  return (
    <g data-open-item={item.id}>
      <Cloth d={jacketSide(hem, false)} item={item} pid={`${pid}l`} />
      <Cloth d={jacketSide(hem, true)} item={item} pid={`${pid}r`} />
    </g>
  );
}

function jacketSide(hem: number, flip: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  return [
    `M ${x(84)} 108`,
    `C ${x(70)} 100 ${x(54)} 102 ${x(46)} 108`,
    `C ${x(42)} 116 ${x(44)} 134 ${x(48)} 150`,
    `L ${x(54)} 184`,
    `C ${x(56)} 192 ${x(66)} 194 ${x(68)} 186`,
    `L ${x(64)} 146`,
    `C ${x(68)} 132 ${x(70)} 126 ${x(72)} 136`,
    `L ${x(70)} ${hem}`,
    `L ${x(92)} ${hem}`,
    `L ${x(94)} 160`,
    `L ${x(78)} 124`,
    `L ${x(84)} 112`,
    "Z",
  ].join(" ");
}

function SkinArms() {
  return (
    <g data-arms="skin">
      <path d="M50 148 L56 184 C58 192 68 194 70 186 L68 152 Z" fill={SKIN} />
      <path d="M150 148 L144 184 C142 192 132 194 130 186 L132 152 Z" fill={SKIN} />
    </g>
  );
}

/** Slim-leg hems sit at about y=330, centred on x=79 and x=121. */
const HEM = 330;
const LEFT = 79;
const RIGHT = 121;

function SockBands({ item, pid }: { item: Item; pid: string }) {
  const band = (cx: number) => `M ${cx - 6} ${HEM - 1} H ${cx + 6} V ${HEM + 3} H ${cx - 6} Z`;
  return (
    <g data-socks>
      <Cloth d={band(LEFT)} item={item} pid={`${pid}l`} />
      <Cloth d={band(RIGHT)} item={item} pid={`${pid}r`} />
    </g>
  );
}

function Cap({ item, pid }: { item: Item; pid: string }) {
  const stroke = clothStroke(item.color);
  return (
    <g>
      <Cloth d="M74 50 C74 26 126 26 126 52 C126 62 74 62 74 50 Z" item={item} pid={pid} />
      <path d="M62 54 H138 Q146 64 130 66 H70 Q54 64 62 54 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M92 36 H108 L106 50 H94 Z" fill={item.accent} /> : null}
    </g>
  );
}

type ShoeKind = "vivo" | "boot" | "trainer" | "loafer";

function shoeKind(id: string): ShoeKind {
  if (id === "shoes-boots") return "boot";
  if (id === "shoes-galaxy") return "trainer";
  if (id === "shoes-brisbane") return "loafer";
  return "vivo";
}

function taperedShoe(x: number, top: number, width: number, height: number): string {
  const right = x + width;
  const bottom = top + height;
  const inset = Math.min(2.2, width * 0.1);
  const r = Math.min(3.2, height * 0.42);
  return [
    `M ${x + r} ${top}`,
    `H ${right - r}`,
    `Q ${right} ${top} ${right - 0.3} ${top + r}`,
    `L ${right - inset} ${bottom - r}`,
    `Q ${right - inset} ${bottom} ${right - inset - r} ${bottom}`,
    `H ${x + inset + r}`,
    `Q ${x + inset} ${bottom} ${x + inset} ${bottom - r}`,
    `L ${x + 0.3} ${top + r}`,
    `Q ${x} ${top} ${x + r} ${top}`,
    "Z",
  ].join(" ");
}

function Shoes({ item, pid }: { item: Item; pid: string }) {
  const kind = shoeKind(item.id);
  const { hi, lo } = threadColors(item.color);
  const sole = kind === "trainer" ? lo : hi;
  const spec =
    kind === "boot"
      ? { width: 22, height: 20, sole: 1.5 }
      : kind === "trainer"
        ? { width: 23, height: 13, sole: 1.6 }
        : kind === "loafer"
          ? { width: 22, height: 9, sole: 1.1 }
          : { width: 22, height: 11, sole: 1.2 };
  const top = HEM + 3;
  const draw = (cx: number, side: string) => {
    const x = cx - spec.width / 2;
    const right = x + spec.width;
    const bottom = top + spec.height;
    return (
      <g key={side}>
        <Cloth d={taperedShoe(x, top, spec.width, spec.height)} item={item} pid={`${pid}${side}`} />
        <path
          d={`M ${x + 3} ${bottom - 1.1} H ${right - 3}`}
          fill="none"
          stroke={sole}
          strokeWidth={spec.sole}
          strokeLinecap="round"
        />
        {kind === "boot" ? <path d={`M ${x + 2} ${top + 6} H ${right - 2}`} fill="none" stroke={sole} strokeWidth="1" /> : null}
        {kind === "trainer" ? (
          <path
            d={`M ${cx - 2.5} ${top + 2.5} V ${top + 6.5} M ${cx + 2.5} ${top + 2.5} V ${top + 6.5}`}
            fill="none"
            stroke={sole}
            strokeWidth="1"
            strokeLinecap="round"
          />
        ) : null}
        {kind === "loafer" ? (
          <path d={`M ${x + 4} ${top + 3.5} Q ${cx} ${top + 6} ${right - 4} ${top + 3.5}`} fill="none" stroke={sole} strokeWidth="0.9" />
        ) : null}
      </g>
    );
  };
  return (
    <g data-shoe={kind}>
      {draw(LEFT, "l")}
      {draw(RIGHT, "r")}
    </g>
  );
}
