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
 * One filled silhouette: crew neck, shoulders flowing into the sleeves, then the side seams.
 * The path does not cross itself, so the garment colour fills the torso rather than only the trim.
 */
function longSleeves(neck: number, hem: number): string {
  return [
    `M 86 ${neck + 2}`,
    `C 78 ${neck - 2} 62 ${neck + 6} 50 ${neck + 18}`,
    `C 36 ${neck + 40} 32 ${hem - 28} 36 ${hem - 8}`,
    `L 52 ${hem - 2}`,
    `C 48 ${hem - 24} 58 ${neck + 36} 72 ${neck + 24}`,
    `L 74 ${hem}`,
    `L 126 ${hem}`,
    `L 128 ${neck + 24}`,
    `C 142 ${neck + 36} 152 ${hem - 24} 148 ${hem - 2}`,
    `L 164 ${hem - 8}`,
    `C 168 ${hem - 28} 164 ${neck + 40} 150 ${neck + 18}`,
    `C 138 ${neck + 6} 122 ${neck - 2} 114 ${neck + 2}`,
    `Q 100 ${neck + 14} 86 ${neck + 2}`,
    "Z",
  ].join(" ");
}

function shortSleeves(neck: number, hem: number): string {
  return [
    `M 86 ${neck + 2}`,
    `C 76 ${neck} 64 ${neck + 10} 58 ${neck + 22}`,
    `L 64 ${neck + 40}`,
    `L 76 ${neck + 36}`,
    `L 78 ${hem}`,
    `L 122 ${hem}`,
    `L 124 ${neck + 36}`,
    `L 136 ${neck + 40}`,
    `L 142 ${neck + 22}`,
    `C 136 ${neck + 10} 124 ${neck} 114 ${neck + 2}`,
    `Q 100 ${neck + 14} 86 ${neck + 2}`,
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M62 198 L40 328 L86 330 L98 200 L102 200 L114 330 L160 328 L138 198 Z";
  if (leg === "barrel") return "M70 198 C48 236 44 286 64 328 L90 330 C98 292 100 246 98 200 L102 200 C100 246 102 292 110 330 L136 328 C156 286 152 236 130 198 Z";
  if (leg === "jogger") return "M72 198 C60 240 72 292 82 318 L96 330 L100 200 L100 200 L104 330 L118 318 C128 292 140 240 128 198 Z";
  return "M74 198 L66 328 L92 330 L99 200 L101 200 L108 330 L134 328 L126 198 Z";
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

const KNIT_NECK = 106;
const KNIT_HEM = 188;
const TEE_NECK = 100;
const TEE_HEM = 184;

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
            <OpenLayer item={look.fleece} pid={`${uid}mid`} neck={KNIT_NECK} hem={202} grow={0} openX={90} />
          ) : null}
          {look.coat ? (
            <OpenLayer item={look.coat} pid={`${uid}coat`} neck={KNIT_NECK} hem={coatHem} grow={0} openX={76} />
          ) : null}
          <path d="M91 78 H109 V100 Q100 108 91 100 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} neck={KNIT_NECK} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="52" r="28" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M73 48 C73 18 127 18 127 48 C127 60 73 60 73 48 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Collar({ item, neck, pid }: { item: Item; neck: number; pid: string }) {
  return <Cloth d={`M 84 ${neck - 10} H 116 V ${neck + 1} H 84 Z`} item={item} pid={pid} />;
}

function HemStrip({ item, hem, pid }: { item: Item; hem: number; pid: string }) {
  return (
    <g data-trim-item={item.id}>
      <Cloth d={`M 78 ${hem} H 122 V ${hem + 7} H 78 Z`} item={item} pid={pid} />
    </g>
  );
}

/**
 * An unzipped fleece, jacket or coat: sleeves plus two front panels, with a gap down the middle.
 * The coat's sleeves stay arm-length; only the panels grow to the hem.
 */
function OpenLayer({
  item,
  pid,
  neck,
  hem,
  grow,
  openX,
}: {
  item: Item;
  pid: string;
  neck: number;
  hem: number;
  grow: number;
  openX: number;
}) {
  const body = closedSleeves(neck, hem, grow);
  const holeTop = neck + 18;
  const hole = `M ${openX} ${holeTop} H ${200 - openX} V ${hem} H ${openX} Z`;
  const stroke = clothStroke(item.color);
  const edge = { fill: "none", stroke: stroke.color, strokeWidth: stroke.width, strokeLinejoin: "round" as const };
  return (
    <g data-open-item={item.id}>
      <path d={`${body} ${hole}`} fill={item.color} fillRule="evenodd" />
      {item.texture !== "plain" ? (
        <>
          <TexturePattern id={pid} color={item.color} texture={item.texture} motif={item.motif} />
          <path d={`${body} ${hole}`} fill={`url(#${pid})`} fillRule="evenodd" />
        </>
      ) : null}
      <path d={openStroke(neck, hem, grow, openX, false)} {...edge} />
      <path d={openStroke(neck, hem, grow, openX, true)} {...edge} />
    </g>
  );
}

/** The joined knit silhouette, grown outward. Sleeves end just past the jumper cuff. */
function closedSleeves(neck: number, hem: number, grow: number): string {
  const cuff = KNIT_HEM;
  const x = (value: number) => value + Math.sign(value - 100) * grow;
  return [
    `M ${x(86)} ${neck + 2}`,
    `C ${x(78)} ${neck - 2} ${x(62)} ${neck + 6} ${x(50)} ${neck + 18}`,
    `C ${x(36)} ${neck + 40} ${x(32)} ${cuff - 28} ${x(36)} ${cuff - 8}`,
    `L ${x(52)} ${cuff - 2}`,
    `C ${x(48)} ${cuff - 24} ${x(58)} ${neck + 36} ${x(72)} ${neck + 24}`,
    `L ${x(74)} ${hem}`,
    `L ${x(126)} ${hem}`,
    `L ${x(128)} ${neck + 24}`,
    `C ${x(142)} ${neck + 36} ${x(152)} ${cuff - 24} ${x(148)} ${cuff - 2}`,
    `L ${x(164)} ${cuff - 8}`,
    `C ${x(168)} ${cuff - 28} ${x(164)} ${neck + 40} ${x(150)} ${neck + 18}`,
    `C ${x(138)} ${neck + 6} ${x(122)} ${neck - 2} ${x(114)} ${neck + 2}`,
    `Q ${x(100)} ${neck + 14} ${x(86)} ${neck + 2}`,
    "Z",
  ].join(" ");
}

/** Visible edge of one open side, without a line across the gap. */
function openStroke(neck: number, hem: number, grow: number, openX: number, flip: boolean): string {
  const cuff = KNIT_HEM;
  const x = (value: number) => {
    const grown = value + Math.sign(value - 100) * grow;
    return flip ? 200 - grown : grown;
  };
  const edge = flip ? 200 - openX : openX;
  return [
    `M ${edge} ${neck + 18}`,
    `L ${x(86)} ${neck + 2}`,
    `C ${x(78)} ${neck - 2} ${x(62)} ${neck + 6} ${x(50)} ${neck + 18}`,
    `C ${x(36)} ${neck + 40} ${x(32)} ${cuff - 28} ${x(36)} ${cuff - 8}`,
    `L ${x(52)} ${cuff - 2}`,
    `C ${x(48)} ${cuff - 24} ${x(58)} ${neck + 36} ${x(72)} ${neck + 24}`,
    `L ${x(74)} ${hem}`,
    `L ${edge} ${hem}`,
    `L ${edge} ${neck + 18}`,
  ].join(" ");
}

function SkinArms() {
  return (
    <g data-arms="skin">
      <path d="M52 132 C44 160 42 200 46 236 L60 236 C56 198 58 160 66 136 Z" fill={SKIN} />
      <path d="M148 132 C156 160 158 200 154 236 L140 236 C144 198 142 160 134 136 Z" fill={SKIN} />
    </g>
  );
}

/** Slim-leg hems sit at about y=330, centred on x=79 and x=121. */
const HEM = 330;
const LEFT = 79;
const RIGHT = 121;

function SockBands({ item, pid }: { item: Item; pid: string }) {
  const band = (cx: number) => `M ${cx - 8} ${HEM - 2} H ${cx + 8} V ${HEM + 8} H ${cx - 8} Z`;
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
      <Cloth d="M74 42 C74 20 126 20 126 44 C126 56 74 56 74 42 Z" item={item} pid={pid} />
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

function roundedShoe(x: number, top: number, width: number, height: number, radius: number): string {
  const right = x + width;
  const bottom = top + height;
  const r = Math.min(radius, width / 2 - 1, height / 2 - 1);
  return `M ${x + r} ${top} H ${right - r} Q ${right} ${top} ${right} ${top + r} V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom} H ${x + r} Q ${x} ${bottom} ${x} ${bottom - r} V ${top + r} Q ${x} ${top} ${x + r} ${top} Z`;
}

function Shoes({ item, pid }: { item: Item; pid: string }) {
  const kind = shoeKind(item.id);
  const { hi, lo } = threadColors(item.color);
  const sole = kind === "trainer" ? lo : hi;
  const spec =
    kind === "boot"
      ? { width: 28, height: 46, radius: 6, sole: 5 }
      : kind === "trainer"
        ? { width: 26, height: 32, radius: 7, sole: 4 }
        : kind === "loafer"
          ? { width: 26, height: 18, radius: 5, sole: 2.5 }
          : { width: 26, height: 24, radius: 6, sole: 3 };
  const top = HEM + 7;
  const draw = (cx: number, side: string) => {
    const x = cx - spec.width / 2;
    const right = x + spec.width;
    const bottom = top + spec.height;
    return (
      <g key={side}>
        <Cloth d={roundedShoe(x, top, spec.width, spec.height, spec.radius)} item={item} pid={`${pid}${side}`} />
        <path d={`M ${x + 1.5} ${bottom - spec.sole} H ${right - 1.5} V ${bottom - 1} H ${x + 1.5} Z`} fill={sole} />
        {kind === "boot" ? <path d={`M ${x + 2} ${top + 12} H ${right - 2}`} fill="none" stroke={sole} strokeWidth="1.2" /> : null}
        {kind === "trainer" ? (
          <path
            d={`M ${cx - 3} ${top + 6} V ${top + 14} M ${cx + 3} ${top + 6} V ${top + 14}`}
            fill="none"
            stroke={sole}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        ) : null}
        {kind === "loafer" ? (
          <path d={`M ${x + 4} ${top + 7} Q ${cx} ${top + 12} ${right - 4} ${top + 7}`} fill="none" stroke={sole} strokeWidth="1.1" />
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
