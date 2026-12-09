import { useId } from "react";
import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import { useLife } from "../life/Life";
import { luminance, mixHex, threadColors } from "../logic/colors";
import { trouserShape } from "../logic/outfit";
import { bodyInset, skinHex } from "../logic/person";
import { PersonHead } from "./PersonHead";
import { TexturePattern } from "./Swatch";

const FIGURE_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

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

/** Head is 32 wide. Shoulders span about 84, 2.6 times the head. Neck is 11 by 8. */
const HEM_Y = 196;
const CUFF_Y = 182;
const TEE_CUFF = 130;

function mirror(flip: boolean, value: number): number {
  return flip ? 200 - value : value;
}

/** Chest between the sleeves. Width 48 at the armhole when the shoulders are broad. */
export function torsoPath(hem: number, inset = 0): string {
  return [
    `M ${76 + inset} 99`,
    `L ${91 + inset} 96`,
    `Q 100 108 ${109 - inset} 96`,
    `L ${124 - inset} 99`,
    `L ${120 - inset} ${hem}`,
    `L ${80 + inset} ${hem}`,
    "Z",
  ].join(" ");
}

/**
 * Sleeve beside the chest. The shoulder drops about 6 degrees into a small
 * corner, then the arm angles out about 4 degrees and narrows toward the cuff.
 */
function sleevePath(cuff: number, flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  const short = cuff < 160;
  return [
    `M ${x(76)} 99`,
    `L ${x(66)} 100`,
    `Q ${x(58)} 102 ${x(56)} 110`,
    `L ${x(short ? 54 : 52)} ${cuff}`,
    short ? `L ${x(68)} ${cuff}` : `Q ${x(58)} ${cuff + 7} ${x(68)} ${cuff}`,
    `L ${x(76)} 99`,
    "Z",
  ].join(" ");
}

/** Forearm continues the short-sleeve hem, then a rounded hand. */
function forearmPath(flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [
    `M ${x(54)} 126`,
    `L ${x(50)} 176`,
    `Q ${x(48)} 192 ${x(60)} 194`,
    `Q ${x(72)} 192 ${x(68)} 176`,
    `L ${x(68)} 126`,
    "Z",
  ].join(" ");
}

/** Small hand tucked under a long cuff. */
function handPath(flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [`M ${x(48)} 176`, `L ${x(46)} 188`, `Q ${x(44)} 200 ${x(57)} 200`, `Q ${x(70)} 200 ${x(64)} 188`, `L ${x(62)} 176`, "Z"].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M62 188 L40 328 L86 330 L98 200 L102 200 L114 330 L160 328 L138 188 Z";
  if (leg === "barrel") return "M78 188 C58 240 36 285 82 328 L96 330 L99 212 L101 212 L104 330 L118 328 C164 285 142 240 122 188 Z";
  if (leg === "jogger") return "M72 188 C60 240 72 292 82 318 L96 330 L100 200 L100 200 L104 330 L118 318 C128 292 140 240 128 188 Z";
  return "M74 188 L66 328 L92 330 L99 200 L101 200 L108 330 L134 328 L126 188 Z";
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

const KNIT_HEM = HEM_Y;
const TEE_HEM = HEM_Y;

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const person = useLife().person;
  const skin = skinHex(person.skin);
  const inset = bodyInset(person.body);
  const leg = trouserShape(look.trousers);
  const closed = look.knit ?? look.tee;
  const teeTrim = look.tee && look.knit ? look.tee : null;
  const beanie = look.hat ? /beanie/i.test(`${look.hat.id} ${look.hat.name}`) : false;
  const cap = !!look.hat && !beanie;
  const coatHem = look.coat?.length === "long" ? 270 : 208;
  const outer = !!(look.fleece || look.coat);
  const teeOnly = !!look.tee && !look.knit && !outer;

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
      data-shoulders={person.body}
      data-skin={person.skin}
      data-hair={person.hair}
      data-beard={person.beard}
      data-glasses={person.glasses}
      data-face={person.face}
      style={FIGURE_STYLE}
    >
      <svg viewBox="0 0 200 460" role="img" aria-label={caption ?? "Outfit on a figure"}>
        <g transform="translate(0 28)">
          <ellipse cx="100" cy="400" rx="46" ry="6" fill="#1b1915" opacity="0.08" />
          {look.trousers ? <Cloth d={legPath(leg)} item={look.trousers} pid={`${uid}leg`} /> : null}
          {look.sock ? <SockBands item={look.sock} pid={`${uid}sock`} /> : null}
          {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} /> : null}
          {teeOnly ? <Forearms inset={inset} skin={skin} /> : null}
          {look.knit ? <ClosedTop item={look.knit} pid={`${uid}knit`} hem={KNIT_HEM} cuff={CUFF_Y} hands={!outer} inset={inset} skin={skin} /> : null}
          {!look.knit && look.tee ? <ClosedTop item={look.tee} pid={`${uid}tee`} hem={TEE_HEM} cuff={TEE_CUFF} inset={inset} skin={skin} /> : null}
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={208} flare={false} hands={!look.coat} inset={inset} skin={skin} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} flare={look.coat.length === "long"} hands inset={inset} skin={skin} /> : null}
          <path d={`M${95 + inset / 2} 87 H${105 - inset / 2} V96 H${95 + inset / 2} Z`} fill={skin} />
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <PersonHead person={person} />
          {beanie && look.hat ? <Cloth d="M82 68 C82 50 118 50 118 70 C118 78 82 78 82 68 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Forearms({ inset, skin }: { inset: number; skin: string }) {
  return (
    <g data-arms="skin">
      <path d={forearmPath(false, inset)} fill={skin} />
      <path d={forearmPath(true, inset)} fill={skin} />
    </g>
  );
}

function Hands({ inset, skin }: { inset: number; skin: string }) {
  return (
    <g data-hands="skin">
      <path d={handPath(false, inset)} fill={skin} />
      <path d={handPath(true, inset)} fill={skin} />
    </g>
  );
}

function ClosedTop({
  item,
  pid,
  hem,
  cuff,
  hands,
  inset,
  skin,
}: {
  item: Item;
  pid: string;
  hem: number;
  cuff: number;
  hands?: boolean;
  inset: number;
  skin: string;
}) {
  return (
    <g>
      <Cloth d={torsoPath(hem, inset)} item={item} pid={`${pid}b`} />
      {hands ? <Hands inset={inset} skin={skin} /> : null}
      <Cloth d={sleevePath(cuff, false, inset)} item={item} pid={`${pid}l`} />
      <Cloth d={sleevePath(cuff, true, inset)} item={item} pid={`${pid}r`} />
    </g>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M 93 92 H 107 V 100 H 93 Z" item={item} pid={pid} />;
}

/**
 * One side of an open layer: the sleeve is the arm, joined to a front panel at the
 * shoulder and armpit. The centre is left open.
 */
function OpenLayer({
  item,
  pid,
  hem,
  flare,
  hands,
  inset,
  skin,
}: {
  item: Item;
  pid: string;
  hem: number;
  flare: boolean;
  hands?: boolean;
  inset: number;
  skin: string;
}) {
  return (
    <g data-open-item={item.id}>
      <Cloth d={jacketPanel(hem, false, flare, inset)} item={item} pid={`${pid}l`} />
      <Cloth d={jacketPanel(hem, true, flare, inset)} item={item} pid={`${pid}r`} />
      {hands ? <Hands inset={inset} skin={skin} /> : null}
      <Cloth d={jacketSleeve(false, inset)} item={item} pid={`${pid}sl`} />
      <Cloth d={jacketSleeve(true, inset)} item={item} pid={`${pid}sr`} />
    </g>
  );
}

/** Lapels close to a point at mid-chest, then the front hangs straight. A long coat flares below the waist. */
function jacketPanel(hem: number, flip: boolean, flare: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  const side = flare
    ? [`L ${x(78)} 188`, `L ${x(72)} ${hem}`]
    : [`L ${x(80)} ${hem}`];
  return [
    `M ${x(90)} 98`,
    `L ${x(76)} 99`,
    ...side,
    `L ${x(93)} ${hem}`,
    `L ${x(93)} 146`,
    `L ${x(86)} 140`,
    `L ${x(74)} 114`,
    `L ${x(90)} 100`,
    "Z",
  ].join(" ");
}

/** Sleeve just outside the layer underneath, same slight outward angle. */
function jacketSleeve(flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [
    `M ${x(74)} 99`,
    `L ${x(62)} 100`,
    `Q ${x(54)} 102 ${x(52)} 110`,
    `L ${x(48)} ${CUFF_Y}`,
    `Q ${x(54)} ${CUFF_Y + 7} ${x(66)} ${CUFF_Y}`,
    `L ${x(74)} 99`,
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
      <Cloth d="M82 66 C82 48 118 48 118 68 C118 76 82 76 82 66 Z" item={item} pid={pid} />
      <path d="M74 68 H126 Q134 78 118 80 H82 Q66 78 74 68 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M94 54 H106 L104 66 H96 Z" fill={item.accent} /> : null}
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
