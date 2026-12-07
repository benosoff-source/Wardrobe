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

/**
 * Shared body, in the figure's own coordinates (the svg group is shifted down by 28).
 * Broad, fairly square shoulders, wider than the waist. Arms drop from the shoulder
 * points and hang close to the torso. Every garment uses these edges so layers stack
 * and the trousers meet the hem with no gap.
 */
const BODY = {
  cuffY: 268,
  ankleY: 344,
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

type LegShape = ReturnType<typeof trouserShape>;

type Ankle = { outer: number; inner: number };

function xOf(value: number, flip: boolean): number {
  return flip ? 200 - value : value;
}

/** Commands are [op, x, y, x, y, ...]. X is mirrored when flip is set. */
function outline(flip: boolean, commands: Array<Array<string | number>>): string {
  return commands
    .map((command) => {
      const [op, ...nums] = command;
      if (op === "Z") return "Z";
      if (op === "H") return `H ${xOf(nums[0] as number, flip)}`;
      if (op === "V") return `V ${nums[0]}`;
      const bits: Array<string | number> = [op as string];
      for (let i = 0; i < nums.length; i += 2) bits.push(xOf(nums[i] as number, flip), nums[i + 1] as number);
      return bits.join(" ");
    })
    .join(" ");
}

/**
 * Crew neck and a flat shoulder line, then sleeves that drop straight down
 * beside the torso. The shoulder is the widest part; the waist is narrower.
 */
function closedTop(short: boolean): string {
  if (short) {
    return [
      "M 88 102",
      "H 48",
      "C 42 102 40 110 42 122",
      "L 46 154",
      "L 66 150",
      "L 70 200",
      "L 130 200",
      "L 134 150",
      "L 154 154",
      "C 160 110 158 102 152 102",
      "H 112",
      "C 106 114 94 114 88 102",
      "Z",
    ].join(" ");
  }
  return [
    "M 88 102",
    "H 48",
    "C 40 102 38 110 38 122",
    "L 38 266",
    "C 42 276 58 278 62 268",
    "L 66 200",
    "L 134 200",
    "L 138 268",
    "C 142 278 158 276 162 266",
    "L 162 122",
    "C 162 110 160 102 152 102",
    "H 112",
    "C 106 114 94 114 88 102",
    "Z",
  ].join(" ");
}

/**
 * Open fleece, jacket or coat. Each side is the sleeve plus a front panel, so the
 * sleeve leaves the shoulder instead of floating beside it. A yoke covers the shoulders.
 */
function openSide(hem: number, flip: boolean): string {
  const sleeveHangsPastHem = hem < BODY.cuffY;
  const below: Array<Array<string | number>> = sleeveHangsPastHem
    ? [
        ["L", 32, 266],
        ["C", 36, 278, 54, 280, 58, 268],
        ["L", 60, hem],
      ]
    : [["L", 34, hem]];
  return outline(flip, [
    ["M", 86, 100],
    ["H", 44],
    ["C", 34, 100, 32, 110, 32, 122],
    ...below,
    ["L", 92, hem],
    ["L", 94, 158],
    ["L", 82, 126],
    ["L", 84, 106],
    ["Z"],
  ]);
}

function yokePath(): string {
  return "M 80 98 H 120 V 110 H 80 Z";
}

function handPath(flip: boolean): string {
  return outline(flip, [
    ["M", 40, 266],
    ["C", 38, 272, 44, 284, 52, 286],
    ["C", 60, 286, 62, 274, 58, 266],
    ["Z"],
  ]);
}

function skinArm(flip: boolean): string {
  return outline(flip, [
    ["M", 44, 146],
    ["L", 40, 266],
    ["C", 44, 278, 66, 280, 70, 268],
    ["L", 74, 150],
    ["Z"],
  ]);
}

function legLayout(shape: LegShape): { d: string; ankles: [Ankle, Ankle] } {
  if (shape === "wide") {
    return {
      d: [
        "M 72 184",
        "L 70 208",
        "L 68 250",
        "C 64 290 58 330 56 344",
        "L 88 344",
        "L 96 250",
        "L 99 216",
        "L 101 216",
        "L 104 250",
        "L 112 344",
        "L 144 344",
        "C 142 330 136 290 132 250",
        "L 130 208",
        "L 128 184",
        "Z",
      ].join(" "),
      ankles: [
        { outer: 56, inner: 88 },
        { outer: 144, inner: 112 },
      ],
    };
  }
  if (shape === "barrel") {
    return {
      d: [
        "M 72 184",
        "L 70 206",
        "C 52 228 40 258 44 292",
        "C 48 322 56 340 64 344",
        "L 92 344",
        "L 98 230",
        "L 99 214",
        "L 101 214",
        "L 102 230",
        "L 108 344",
        "L 136 344",
        "C 144 340 152 322 156 292",
        "C 160 258 148 228 130 206",
        "L 128 184",
        "Z",
      ].join(" "),
      ankles: [
        { outer: 64, inner: 92 },
        { outer: 136, inner: 108 },
      ],
    };
  }
  if (shape === "jogger") {
    return {
      d: "M72 184 L70 208 C68 270 78 318 84 332 L98 344 L99 216 L101 216 L102 344 L116 332 C122 318 132 270 130 208 L128 184 Z",
      ankles: [
        { outer: 84, inner: 98 },
        { outer: 116, inner: 102 },
      ],
    };
  }
  return {
    d: "M72 184 L78 344 L96 344 L99 216 L101 216 L104 344 L122 344 L128 184 Z",
    ankles: [
      { outer: 78, inner: 96 },
      { outer: 122, inner: 104 },
    ],
  };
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

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const legs = legLayout(leg);
  const teeOnly = !!look.tee && !look.knit && !look.fleece && !look.coat;
  const coveredArms = !!look.knit || !!look.fleece || !!look.coat;
  const teeTrim = look.tee && look.knit ? look.tee : null;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;
  const coatHem = look.coat?.length === "long" ? 312 : 226;

  return (
    <figure
      className="figure"
      data-figure={leg}
      data-body={look.knit?.id ?? look.tee?.id ?? ""}
      data-trim={teeTrim?.id ?? ""}
      data-tee={look.tee?.id ?? ""}
      data-knit={look.knit?.id ?? ""}
      data-mid={look.fleece?.id ?? ""}
      data-coat={look.coat?.id ?? ""}
      style={FIGURE_STYLE}
    >
      <svg viewBox="0 0 200 460" role="img" aria-label={caption ?? "Outfit on a figure"}>
        <g transform="translate(0 28)">
          <ellipse cx="100" cy={BODY.ankleY + 28} rx="54" ry="6" fill="#1b1915" opacity="0.08" />
          {look.trousers ? <Cloth d={legs.d} item={look.trousers} pid={`${uid}leg`} /> : null}
          {look.sock ? <SockBands item={look.sock} pid={`${uid}sock`} ankles={legs.ankles} /> : null}
          {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} ankles={legs.ankles} /> : null}
          {teeOnly ? (
            <g data-arms="skin">
              <path d={skinArm(false)} fill={SKIN} />
              <path d={skinArm(true)} fill={SKIN} />
            </g>
          ) : null}
          {look.knit ? <Cloth d={closedTop(false)} item={look.knit} pid={`${uid}knit`} /> : null}
          {!look.knit && look.tee ? <Cloth d={closedTop(true)} item={look.tee} pid={`${uid}tee`} /> : null}
          {teeTrim ? <HemStrip item={teeTrim} pid={`${uid}hem`} /> : null}
          {look.fleece ? <OpenLayer item={look.fleece} pid={`${uid}mid`} hem={226} /> : null}
          {look.coat ? <OpenLayer item={look.coat} pid={`${uid}coat`} hem={coatHem} /> : null}
          {coveredArms ? (
            <g data-hands="skin">
              <path d={handPath(false)} fill={SKIN} />
              <path d={handPath(true)} fill={SKIN} />
            </g>
          ) : null}
          <path d="M88 94 H112 V104 Q100 110 88 104 Z" fill={SKIN} />
          {teeTrim ? <Collar item={teeTrim} pid={`${uid}col`} /> : null}
          <circle cx="100" cy="62" r="34" fill={SKIN} />
          {beanie && look.hat ? <Cloth d="M68 60 C68 26 132 26 132 60 C132 72 68 72 68 60 Z" item={look.hat} pid={`${uid}hat`} /> : null}
          {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
        </g>
      </svg>
    </figure>
  );
}

function Collar({ item, pid }: { item: Item; pid: string }) {
  return <Cloth d="M90 96 H110 V108 H90 Z" item={item} pid={pid} />;
}

function HemStrip({ item, pid }: { item: Item; pid: string }) {
  return (
    <g data-trim-item={item.id}>
      <Cloth d="M76 198 H124 V212 H76 Z" item={item} pid={pid} />
    </g>
  );
}

function OpenLayer({ item, pid, hem }: { item: Item; pid: string; hem: number }) {
  const stroke = clothStroke(item.color);
  return (
    <g data-open-item={item.id}>
      <Cloth d={yokePath()} item={item} pid={`${pid}y`} />
      <Cloth d={openSide(hem, false)} item={item} pid={`${pid}l`} />
      <Cloth d={openSide(hem, true)} item={item} pid={`${pid}r`} />
      {hem > BODY.cuffY ? (
        <g fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round">
          <path d="M34 268 H58" />
          <path d="M142 268 H166" />
        </g>
      ) : null}
    </g>
  );
}

function SockBands({ item, pid, ankles }: { item: Item; pid: string; ankles: [Ankle, Ankle] }) {
  const band = (ankle: Ankle) => {
    const x1 = Math.min(ankle.outer, ankle.inner) + 3;
    const x2 = Math.max(ankle.outer, ankle.inner) - 3;
    return `M ${x1} ${BODY.ankleY - 1} H ${x2} V ${BODY.ankleY + 8} H ${x1} Z`;
  };
  return (
    <g data-socks>
      <Cloth d={band(ankles[0])} item={item} pid={`${pid}l`} />
      <Cloth d={band(ankles[1])} item={item} pid={`${pid}r`} />
    </g>
  );
}

function Cap({ item, pid }: { item: Item; pid: string }) {
  const stroke = clothStroke(item.color);
  return (
    <g>
      <Cloth d="M68 58 C68 28 132 28 132 60 C132 72 68 72 68 58 Z" item={item} pid={pid} />
      <path d="M56 62 H144 Q152 74 136 78 H64 Q48 74 56 62 Z" fill={item.color} stroke={stroke.color} strokeWidth={stroke.width} />
      {item.accent ? <path d="M92 44 H108 L106 58 H94 Z" fill={item.accent} /> : null}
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

function Shoes({ item, pid, ankles }: { item: Item; pid: string; ankles: [Ankle, Ankle] }) {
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
  const top = BODY.ankleY + 2;
  const draw = (ankle: Ankle, side: string) => {
    const cx = (ankle.outer + ankle.inner) / 2;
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
      {draw(ankles[0], "l")}
      {draw(ankles[1], "r")}
    </g>
  );
}
