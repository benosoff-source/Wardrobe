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
 * The shoulder slopes down from the neck into a rounded point, and that point
 * is where the arm begins. The arm is the outer edge of the same shape as the
 * torso, so there is no gap beside the body.
 */
function longSleeves(_neck: number, hem: number): string {
  return [
    "M 88 100",
    "C 76 106 60 116 50 124",
    "C 44 132 46 148 50 162",
    "L 54 186",
    "C 56 194 64 196 66 188",
    `L 72 ${hem}`,
    `L 128 ${hem}`,
    "L 134 188",
    "C 136 196 144 194 146 186",
    "L 150 162",
    "C 154 148 156 132 150 124",
    "C 140 116 124 106 112 100",
    "C 106 112 94 112 88 100",
    "Z",
  ].join(" ");
}

function shortSleeves(_neck: number, hem: number): string {
  return [
    "M 88 100",
    "C 76 106 60 116 50 124",
    "C 44 132 48 144 52 156",
    "L 66 158",
    `L 72 ${hem}`,
    `L 128 ${hem}`,
    "L 134 158",
    "L 148 156",
    "C 152 144 156 132 150 124",
    "C 140 116 124 106 112 100",
    "C 106 112 94 112 88 100",
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M64 190 L62 328 L92 330 L98 214 L102 214 L108 330 L138 328 L136 190 Z";
  if (leg === "barrel") return "M70 190 C56 228 50 268 66 328 L94 330 L98 220 L102 220 L106 330 L134 328 C150 268 144 228 130 190 Z";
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
          {look.knit ? <ArmSeams item={look.knit} /> : null}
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
      <ArmSeams item={item} />
    </g>
  );
}

function jacketSide(hem: number, flip: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  return [
    `M ${x(90)} 104`,
    `C ${x(76)} 110 ${x(60)} 118 ${x(50)} 128`,
    `C ${x(44)} 136 ${x(46)} 150 ${x(50)} 164`,
    `L ${x(54)} 180`,
    `C ${x(56)} 188 ${x(64)} 190 ${x(66)} 182`,
    `C ${x(68)} 210 ${x(62)} ${(hem + 180) / 2} ${x(58)} ${hem - 8}`,
    `C ${x(76)} ${hem + 2} ${x(92)} ${hem - 16} ${x(94)} ${hem - 48}`,
    `C ${x(96)} 150 ${x(86)} 132 ${x(78)} 122`,
    `C ${x(72)} 114 ${x(84)} 106 ${x(92)} 104`,
    "Z",
  ].join(" ");
}

function ArmSeams({ item }: { item: Item }) {
  const stroke = clothStroke(item.color);
  return (
    <g fill="none" stroke={stroke.color} strokeWidth="1.2" strokeLinecap="round">
      <path d="M 68 152 C 66 166 64 178 64 188" />
      <path d="M 132 152 C 134 166 136 178 136 188" />
    </g>
  );
}

function SkinArms() {
  return (
    <g data-arms="skin">
      <path d="M52 154 L56 250 C58 258 66 258 68 250 L66 156 Z" fill={SKIN} />
      <path d="M148 154 L144 250 C142 258 134 258 132 250 L134 156 Z" fill={SKIN} />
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
