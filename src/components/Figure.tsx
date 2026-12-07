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

/** Shoulder points x=64 and x=136 (width 72). Waist x=76 to x=124 (width 48), 1.5 times. */
const SHOULDER_Y = 104;
const SHOULDER = 64;
const NECK_L = 90;
const WAIST_L = 76;

/** Inverted trapezoid: a horizontal shoulder line, then the sides taper to the waist. */
function torsoPath(hem: number): string {
  return [
    `M ${SHOULDER} ${SHOULDER_Y}`,
    `L ${NECK_L} ${SHOULDER_Y}`,
    `Q 100 ${SHOULDER_Y + 12} ${200 - NECK_L} ${SHOULDER_Y}`,
    `L ${200 - SHOULDER} ${SHOULDER_Y}`,
    `L ${200 - WAIST_L} ${hem}`,
    `L ${WAIST_L} ${hem}`,
    "Z",
  ].join(" ");
}

/**
 * A straight sleeve lying on the torso. The outer edge drops from the shoulder
 * point; the inner edge sits on the body, so no background shows between them.
 */
function sleevePath(cuff: number, flip: boolean, hemmed: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  const outerTop = SHOULDER;
  const outerBot = SHOULDER + 4;
  const innerTop = WAIST_L + 2;
  const innerBot = WAIST_L + 6;
  const end = hemmed
    ? `L ${x(innerBot)} ${cuff}`
    : `Q ${x((outerBot + innerBot) / 2)} ${cuff + 5} ${x(innerBot)} ${cuff}`;
  return [
    `M ${x(outerTop)} ${SHOULDER_Y}`,
    `L ${x(outerBot)} ${cuff}`,
    end,
    `L ${x(innerTop)} ${SHOULDER_Y}`,
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M62 190 L40 328 L86 330 L98 200 L102 200 L114 330 L160 328 L138 190 Z";
  if (leg === "barrel") return "M76 190 C70 224 68 268 74 328 L96 330 L99 206 L101 206 L104 330 L126 328 C132 268 130 224 124 190 Z";
  if (leg === "jogger") return "M72 190 C60 240 72 292 82 318 L96 330 L100 200 L100 200 L104 330 L118 318 C128 292 140 240 128 190 Z";
  return "M74 190 L66 328 L92 330 L99 200 L101 200 L108 330 L134 328 L126 190 Z";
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

const KNIT_HEM = 198;
const TEE_HEM = 198;

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const closed = look.knit ?? look.tee;
  const teeTrim = look.tee && look.knit ? look.tee : null;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;
  const coatHem = look.coat?.length === "long" ? 268 : 216;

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
          {look.knit ? <ClosedTop item={look.knit} pid={`${uid}knit`} hem={KNIT_HEM} cuff={188} /> : null}
          {!look.knit && look.tee ? <ClosedTop item={look.tee} pid={`${uid}tee`} hem={TEE_HEM} cuff={150} short /> : null}
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={216} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} /> : null}
          <path d="M90 90 H110 V103 Q100 108 90 103 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="66" r="26" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M74 58 C74 32 126 32 126 60 C126 70 74 70 74 58 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function ClosedTop({
  item,
  pid,
  hem,
  cuff,
  short = false,
}: {
  item: Item;
  pid: string;
  hem: number;
  cuff: number;
  short?: boolean;
}) {
  return (
    <g>
      <Cloth d={torsoPath(hem)} item={item} pid={`${pid}b`} />
      <Cloth d={sleevePath(cuff, false, short)} item={item} pid={`${pid}l`} />
      <Cloth d={sleevePath(cuff, true, short)} item={item} pid={`${pid}r`} />
    </g>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M 90 100 H 110 V 108 H 90 Z" item={item} pid={pid} />;
}

/**
 * One side of an open layer: the sleeve is the arm, joined to a front panel at the
 * shoulder and armpit. The centre is left open.
 */
function OpenLayer({ item, pid, hem }: { item: Item; pid: string; hem: number }) {
  const blazer = item.id === "jacket-navy-blazer";
  return (
    <g data-open-item={item.id}>
      <Cloth d={jacketPanel(hem, false, blazer)} item={item} pid={`${pid}l`} />
      <Cloth d={jacketPanel(hem, true, blazer)} item={item} pid={`${pid}r`} />
      <Cloth d={jacketSleeve(false)} item={item} pid={`${pid}sl`} />
      <Cloth d={jacketSleeve(true)} item={item} pid={`${pid}sr`} />
    </g>
  );
}

/** Flat shoulder, sides tapering in, and a narrow front. A blazer breaks into lapels at the chest. */
function jacketPanel(hem: number, flip: boolean, blazer: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  const front = blazer
    ? [`L ${x(94)} ${hem}`, `L ${x(96)} 154`, `L ${x(82)} 128`, `L ${x(90)} 108`]
    : [`L ${x(92)} ${hem}`, `L ${x(93)} 150`, `L ${x(90)} 110`];
  return [`M ${x(90)} 108`, `L ${x(90)} ${SHOULDER_Y}`, `L ${x(62)} ${SHOULDER_Y}`, `L ${x(74)} ${hem}`, ...front, "Z"].join(" ");
}

/** Straight sleeve, two pixels outside the knit sleeve, inner edge on the jacket body. */
function jacketSleeve(flip: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  return [
    `M ${x(62)} ${SHOULDER_Y}`,
    `L ${x(66)} 186`,
    `Q ${x(72)} 192 ${x(78)} 186`,
    `L ${x(76)} ${SHOULDER_Y}`,
    "Z",
  ].join(" ");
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
      <Cloth d="M74 56 C74 32 126 32 126 58 C126 68 74 68 74 56 Z" item={item} pid={pid} />
      <path d="M62 58 H138 Q146 68 130 70 H70 Q54 68 62 58 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M92 40 H108 L106 54 H94 Z" fill={item.accent} /> : null}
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
