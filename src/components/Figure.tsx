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
    "M 86 106",
    "L 36 105",
    "C 34 110 36 120 38 132",
    "L 42 184",
    "C 44 190 54 192 56 184",
    "L 56 134",
    "L 60 130",
    `L 62 ${hem}`,
    `L 138 ${hem}`,
    "L 140 130",
    "L 144 134",
    "L 144 184",
    "C 146 192 156 190 158 184",
    "L 162 132",
    "C 164 120 166 110 164 105",
    "L 114 106",
    "C 106 116 94 116 86 106",
    "Z",
  ].join(" ");
}

function shortSleeves(_neck: number, hem: number): string {
  return [
    "M 86 106",
    "L 36 105",
    "C 34 112 36 124 40 148",
    "L 56 150",
    "L 60 134",
    `L 62 ${hem}`,
    `L 138 ${hem}`,
    "L 140 134",
    "L 144 150",
    "L 160 148",
    "C 164 124 166 112 164 105",
    "L 114 106",
    "C 106 116 94 116 86 106",
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M64 190 L62 328 L92 330 L98 214 L102 214 L108 330 L138 328 L136 190 Z";
  if (leg === "barrel") return "M66 190 C60 236 58 280 64 328 L92 330 L98 218 L102 218 L108 330 L136 328 C142 280 140 236 134 190 Z";
  if (leg === "jogger") return "M70 190 C68 240 74 300 80 320 L96 330 L99 216 L101 216 L104 330 L120 320 C126 300 132 240 130 190 Z";
  return "M72 190 L74 328 L96 330 L99 214 L101 214 L104 330 L126 328 L128 190 Z";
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
  const coatHem = look.coat?.length === "long" ? 258 : 214;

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
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={214} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} /> : null}
          <path d="M90 88 H110 V104 Q100 110 90 104 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="62" r="28" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M74 52 C74 26 126 26 126 54 C126 64 74 64 74 52 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M 92 106 H 108 V 112 H 92 Z" item={item} pid={pid} />;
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
    `M ${x(92)} 110`,
    `L ${x(32)} 104`,
    `C ${x(32)} 112 ${x(34)} 124 ${x(36)} 138`,
    `L ${x(40)} 182`,
    `C ${x(42)} 190 ${x(52)} 192 ${x(54)} 184`,
    `L ${x(54)} 136`,
    `L ${x(58)} 130`,
    `L ${x(58)} ${hem}`,
    `L ${x(82)} ${hem}`,
    `L ${x(88)} 166`,
    `L ${x(96)} 118`,
    `L ${x(92)} 110`,
    "Z",
  ].join(" ");
}

function SkinArms() {
  return (
    <g data-arms="skin">
      <path d="M38 146 L42 252 C44 260 54 260 56 252 L56 148 Z" fill={SKIN} />
      <path d="M162 146 L158 252 C156 260 146 260 144 252 L144 148 Z" fill={SKIN} />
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
