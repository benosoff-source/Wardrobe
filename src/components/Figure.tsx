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

/** Head is 54 wide. Broad shoulders span about 104, just under two heads. */
const HEM_Y = 188;
const CUFF_Y = 206;
const TEE_CUFF = 168;

function mirror(flip: boolean, value: number): number {
  return flip ? 200 - value : value;
}

/** Shirt. Shoulder slopes from the collar out and down to the point the sleeve shares. */
export function torsoPath(hem: number, inset = 0): string {
  const L = (x: number) => x + inset;
  const R = (x: number) => x - inset;
  return [
    `M ${L(40)} 128`,
    `L ${L(64)} 112`,
    `L ${L(86)} 104`,
    `L ${L(86)} 98`,
    `Q 100 112 ${R(114)} 98`,
    `L ${R(114)} 104`,
    `L ${R(136)} 112`,
    `L ${R(160)} 128`,
    `L ${R(150)} 158`,
    `L ${R(136)} ${hem}`,
    `L ${L(64)} ${hem}`,
    `L ${L(50)} 158`,
    "Z",
  ].join(" ");
}

/** Sleeve starts on the shoulder slope and keeps the same width as the arm below it. */
function sleevePath(cuff: number, flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [
    `M ${x(40)} 128`,
    `L ${x(44)} ${cuff}`,
    `L ${x(64)} ${cuff}`,
    `L ${x(66)} 140`,
    `L ${x(58)} 116`,
    "Z",
  ].join(" ");
}

/** Outline of the sleeve, leaving the shoulder edge open so it reads as one garment. */
function sleeveSeam(cuff: number, flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [`M ${x(58)} 116`, `L ${x(66)} 140`, `L ${x(64)} ${cuff}`, `L ${x(44)} ${cuff}`, `L ${x(40)} 128`].join(" ");
}

/** Skin from inside the short cuff down to a hand with a thumb. */
function forearmPath(flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [
    `M ${x(44)} 160`,
    `L ${x(64)} 160`,
    `L ${x(62)} 200`,
    `L ${x(72)} 208`,
    `L ${x(60)} 216`,
    `Q ${x(50)} 224 ${x(46)} 208`,
    `L ${x(46)} 160`,
    "Z",
  ].join(" ");
}

/** Hand on a long cuff: palm, thumb toward the body, rounded fingers. */
function handPath(flip: boolean, inset = 0, top = CUFF_Y): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [
    `M ${x(44)} ${top - 8}`,
    `L ${x(60)} ${top - 8}`,
    `C ${x(62)} ${top + 8} ${x(60)} ${top + 18} ${x(58)} ${top + 22}`,
    `C ${x(66)} ${top + 26} ${x(66)} ${top + 36} ${x(58)} ${top + 36}`,
    `Q ${x(50)} ${top + 40} ${x(44)} ${top + 28}`,
    `C ${x(40)} ${top + 16} ${x(42)} ${top + 4} ${x(44)} ${top - 8}`,
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") {
    return "M60 180 C58 230 46 280 40 314 L86 318 L94 198 L106 198 L114 318 L160 314 C154 280 142 230 140 180 Q100 188 60 180 Z";
  }
  if (leg === "barrel") {
    return "M66 180 C52 230 40 275 58 316 L86 318 L94 196 L106 196 L114 318 L142 316 C160 275 148 230 134 180 Q100 188 66 180 Z";
  }
  if (leg === "jogger") {
    return "M64 180 C60 240 66 286 74 308 L90 316 L96 198 L104 198 L110 316 L126 308 C134 286 140 240 136 180 Q100 188 64 180 Z";
  }
  return "M64 180 C66 236 68 286 74 314 L90 318 L96 196 L104 196 L110 318 L126 314 C132 286 134 236 136 180 Q100 188 64 180 Z";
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
          <ellipse cx="100" cy="392" rx="42" ry="5" fill="#1b1915" opacity="0.08" />
          <Neck inset={inset} skin={skin} />
          {teeOnly ? <Forearms inset={inset} skin={skin} /> : null}
          {look.trousers ? <Cloth d={legPath(leg)} item={look.trousers} pid={`${uid}leg`} /> : null}
          {look.sock ? <SockBands item={look.sock} pid={`${uid}sock`} /> : null}
          {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} /> : null}
          {look.knit ? <ClosedTop item={look.knit} pid={`${uid}knit`} hem={KNIT_HEM} cuff={CUFF_Y} hands={!outer} inset={inset} skin={skin} /> : null}
          {!look.knit && look.tee ? <ClosedTop item={look.tee} pid={`${uid}tee`} hem={TEE_HEM} cuff={TEE_CUFF} inset={inset} skin={skin} /> : null}
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={208} flare={false} hands={!look.coat} inset={inset} skin={skin} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} flare={look.coat.length === "long"} hands inset={inset} skin={skin} /> : null}
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <PersonHead person={person} />
          {beanie && look.hat ? <Cloth d="M70 52 C68 22 132 22 130 52 C128 64 72 64 70 52 Z" item={look.hat} pid={`${uid}hat`} /> : null}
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

function Neck({ inset, skin }: { inset: number; skin: string }) {
  const edge = mixHex(skin, 0, 0.18);
  return (
    <path
      d={`M ${91 + inset * 0.2} 78 C ${84 + inset * 0.3} 96 ${80 + inset * 0.4} 112 ${74 + inset * 0.5} 130 L ${126 - inset * 0.5} 130 C ${120 - inset * 0.4} 112 ${116 - inset * 0.3} 96 ${109 - inset * 0.2} 78 Q 100 88 ${91 + inset * 0.2} 78 Z`}
      fill={skin}
      stroke={edge}
      strokeWidth="0.6"
    />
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
      <Sleeve item={item} pid={`${pid}l`} cuff={cuff} flip={false} inset={inset} />
      <Sleeve item={item} pid={`${pid}r`} cuff={cuff} flip inset={inset} />
    </g>
  );
}

function Sleeve({ item, pid, cuff, flip, inset }: { item: Item; pid: string; cuff: number; flip: boolean; inset: number }) {
  const d = sleevePath(cuff, flip, inset);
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
      <path d={sleeveSeam(cuff, flip, inset)} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M 90 86 H 110 L 106 100 H 94 Z" item={item} pid={pid} />;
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
      <JacketSleeve item={item} pid={`${pid}sl`} flip={false} inset={inset} />
      <JacketSleeve item={item} pid={`${pid}sr`} flip inset={inset} />
    </g>
  );
}

/** Lapels close to a point at mid-chest, then the front hangs straight. A long coat flares below the waist. */
function jacketPanel(hem: number, flip: boolean, flare: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  const side = flare ? `L ${x(58)} 186 L ${x(50)} ${hem}` : `L ${x(56)} ${hem}`;
  return [
    `M ${x(96)} 102`,
    `L ${x(86)} 108`,
    `L ${x(40)} 128`,
    side,
    `L ${x(90)} ${hem}`,
    `L ${x(92)} 150`,
    `L ${x(84)} 142`,
    `L ${x(70)} 124`,
    `L ${x(96)} 100`,
    "Z",
  ].join(" ");
}

/** Outer sleeve, a little outside the layer underneath, still joined at the shoulder. */
function jacketSleeve(flip: boolean, inset = 0): string {
  const x = (value: number) => mirror(flip, value + inset);
  return [`M ${x(40)} 128`, `L ${x(42)} 208`, `L ${x(62)} 208`, `L ${x(64)} 142`, `L ${x(56)} 118`, "Z"].join(" ");
}

function JacketSleeve({ item, pid, flip, inset }: { item: Item; pid: string; flip: boolean; inset: number }) {
  const x = (value: number) => mirror(flip, value + inset);
  const d = jacketSleeve(flip, inset);
  const stroke = clothStroke(item.color);
  const seam = [`M ${x(56)} 118`, `L ${x(64)} 142`, `L ${x(62)} 208`, `L ${x(42)} 208`, `L ${x(40)} 128`].join(" ");
  return (
    <g data-item={item.id}>
      <path d={d} fill={item.color} />
      {item.texture !== "plain" ? (
        <>
          <TexturePattern id={pid} color={item.color} texture={item.texture} motif={item.motif} />
          <path d={d} fill={`url(#${pid})`} />
        </>
      ) : null}
      <path d={seam} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

/** Ankles sit at about y=314, centred on x=82 and x=118. */
const HEM = 314;
const LEFT = 82;
const RIGHT = 118;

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
      <Cloth d="M74 58 C72 28 128 28 126 58 C124 70 76 70 74 58 Z" item={item} pid={pid} />
      <path d="M64 60 H136 Q146 74 124 78 H76 Q54 74 64 60 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M94 40 H106 L104 56 H96 Z" fill={item.accent} /> : null}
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
