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
 * One filled silhouette. The shoulder line is broad and nearly level, and the sleeve
 * hangs from that seam, angled slightly in, ending at the wrist. The path does not
 * cross itself, so the cloth fills the torso and the sleeves.
 */
function longSleeves(_neck: number, hem: number): string {
  const cuff = hem - 8;
  return [
    "M 86 100",
    "L 44 100",
    "C 40 108 42 120 46 134",
    `L 48 ${cuff - 2}`,
    `C 52 ${cuff + 6} 64 ${cuff + 8} 66 ${cuff}`,
    "L 64 136",
    `L 72 ${hem}`,
    `L 128 ${hem}`,
    "L 136 136",
    `L 134 ${cuff}`,
    `C 136 ${cuff + 8} 148 ${cuff + 6} 152 ${cuff - 2}`,
    "L 154 134",
    "C 158 120 160 108 156 100",
    "L 114 100",
    "C 108 114 92 114 86 100",
    "Z",
  ].join(" ");
}

function shortSleeves(_neck: number, hem: number): string {
  return [
    "M 86 100",
    "L 46 101",
    "C 42 106 44 118 50 134",
    "L 66 138",
    "L 72 132",
    `L 74 ${hem}`,
    `L 126 ${hem}`,
    "L 128 132",
    "L 134 138",
    "L 150 134",
    "C 156 118 158 106 154 101",
    "L 114 100",
    "C 108 114 92 114 86 100",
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

const KNIT_NECK = 98;
const KNIT_HEM = 192;
const TEE_NECK = 96;
const TEE_HEM = 190;

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const teeOnly = !!look.tee && !look.knit && !look.fleece && !look.coat;
  const closed = look.knit ?? look.tee;
  const teeTrim = look.tee && look.knit ? look.tee : null;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;
  const coatHem = look.coat?.length === "long" ? 266 : 216;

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
          {look.fleece ? (
            <OpenLayer item={look.fleece} pid={`${uid}mid`} neck={KNIT_NECK} hem={208} openX={92} />
          ) : null}
          {look.coat ? (
            <OpenLayer item={look.coat} pid={`${uid}coat`} neck={KNIT_NECK} hem={coatHem} openX={92} />
          ) : null}
          <path d="M88 92 H112 V102 Q100 108 88 102 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} neck={KNIT_NECK} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="66" r="32" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M70 62 C70 32 130 32 130 62 C130 74 70 74 70 62 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Collar({ item, neck, pid }: { item: Item; neck: number; pid: string }) {
  return <Cloth d={`M 90 ${neck - 2} H 110 V ${neck + 4} H 90 Z`} item={item} pid={pid} />;
}

function HemStrip({ item, hem, pid }: { item: Item; hem: number; pid: string }) {
  return (
    <g data-trim-item={item.id}>
      <Cloth d={`M 76 ${hem} H 124 V ${hem + 10} H 76 Z`} item={item} pid={pid} />
    </g>
  );
}

/**
 * An open fleece, jacket or coat: two front panels and two sleeves.
 * Nothing is drawn in the central opening.
 */
function OpenLayer({
  item,
  pid,
  neck,
  hem,
  openX,
}: {
  item: Item;
  pid: string;
  neck: number;
  hem: number;
  openX: number;
}) {
  return (
    <g data-open-item={item.id}>
      <Cloth d={sleevePath(neck, false)} item={item} pid={`${pid}ls`} />
      <Cloth d={sleevePath(neck, true)} item={item} pid={`${pid}rs`} />
      <Cloth d={panelPath(neck, hem, openX, false)} item={item} pid={`${pid}lp`} />
      <Cloth d={panelPath(neck, hem, openX, true)} item={item} pid={`${pid}rp`} />
    </g>
  );
}

function sleevePath(_neck: number, flip: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  const cuff = 184;
  return [
    `M ${x(78)} 102`,
    `L ${x(42)} 100`,
    `C ${x(38)} 106 ${x(38)} 118 ${x(42)} 132`,
    `L ${x(46)} ${cuff - 2}`,
    `C ${x(48)} ${cuff + 6} ${x(60)} ${cuff + 8} ${x(62)} ${cuff}`,
    `L ${x(60)} 132`,
    `L ${x(72)} 112`,
    `L ${x(80)} 102`,
    "Z",
  ].join(" ");
}

function panelPath(_neck: number, hem: number, openX: number, flip: boolean): string {
  const x = (value: number) => (flip ? 200 - value : value);
  const front = Math.min(94, Math.max(88, openX));
  const edge = flip ? 200 - front : front;
  const notch = Math.min(hem - 24, 164);
  return [
    `M ${x(84)} 100`,
    `L ${x(44)} 100`,
    `L ${x(62)} 128`,
    `L ${x(66)} ${hem}`,
    `L ${edge} ${hem}`,
    `L ${edge} ${notch}`,
    `L ${x(76)} 120`,
    `L ${x(84)} 108`,
    "Z",
  ].join(" ");
}

function SkinArms() {
  return (
    <g data-arms="skin">
      <path d="M48 134 L54 184 C56 192 66 192 68 184 L70 138 Z" fill={SKIN} />
      <path d="M152 134 L146 184 C144 192 134 192 132 184 L130 138 Z" fill={SKIN} />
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
      <Cloth d="M70 60 C70 32 130 32 130 62 C130 74 70 74 70 60 Z" item={item} pid={pid} />
      <path d="M64 48 H150 Q154 58 144 60 H68 Q58 58 64 48 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M92 30 H108 L106 46 H94 Z" fill={item.accent} /> : null}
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
