import { useId } from "react";
import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import { threadColors } from "../logic/colors";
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

/** Solid torso with sleeves that leave the shoulder. Neck and hem are the y of the crew and the waist. */
function torso(neck: number, hem: number, cuff: number): string {
  return [
    `M 88 ${neck}`,
    `C 74 ${neck + 4} 58 ${neck + 8} 48 ${neck + 16}`,
    `C 30 ${neck + 36} 24 ${cuff - 16} 30 ${cuff}`,
    `L 48 ${cuff + 8}`,
    `C 44 ${cuff - 18} 56 ${neck + 34} 70 ${neck + 22}`,
    `L 72 ${hem}`,
    `L 128 ${hem}`,
    `L 130 ${neck + 22}`,
    `C 144 ${neck + 34} 156 ${cuff - 18} 152 ${cuff + 8}`,
    `L 170 ${cuff}`,
    `C 176 ${cuff - 16} 170 ${neck + 36} 152 ${neck + 16}`,
    `C 142 ${neck + 8} 126 ${neck + 4} 112 ${neck}`,
    `Q 100 ${neck + 12} 88 ${neck}`,
    "Z",
  ].join(" ");
}

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M64 196 L36 340 L84 346 L98 198 L102 198 L116 346 L164 340 L136 196 Z";
  if (leg === "barrel") return "M72 196 C46 240 42 292 62 340 L90 346 C100 304 100 250 98 198 L102 198 C100 250 100 304 110 346 L138 340 C158 292 154 240 128 196 Z";
  if (leg === "jogger") return "M72 196 C58 244 74 306 86 334 L98 348 L100 198 L100 198 L102 348 L114 334 C126 306 142 244 128 196 Z";
  return "M76 196 L66 340 L94 346 L99 198 L101 198 L106 346 L134 340 L124 196 Z";
}

function Cloth({ d, item, pid }: { d: string; item: Item; pid: string }) {
  const { hi } = threadColors(item.color);
  return (
    <g>
      <path d={d} fill={item.color} stroke={hi} strokeWidth="1.15" strokeLinejoin="round" />
      {item.texture !== "plain" ? (
        <>
          <TexturePattern id={pid} color={item.color} texture={item.texture} motif={item.motif} />
          <path d={d} fill={`url(#${pid})`} />
        </>
      ) : null}
    </g>
  );
}

type Layer = { item: Item; neck: number; hem: number; cuff: number; long?: boolean };

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const long = look.coat?.length === "long";
  const layers: Layer[] = [];
  if (look.tee) layers.push({ item: look.tee, neck: 96, hem: 206, cuff: 214 });
  if (look.knit) layers.push({ item: look.knit, neck: 108, hem: 198, cuff: 206 });
  if (look.fleece) layers.push({ item: look.fleece, neck: 116, hem: 190, cuff: 198 });
  if (look.coat) layers.push({ item: look.coat, neck: 124, hem: long ? 292 : 214, cuff: long ? 250 : 210, long });
  const outer = layers[layers.length - 1];
  const under = layers.length > 1 ? layers[layers.length - 2] : undefined;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;

  return (
    <figure className="figure" data-figure={leg} data-knit={look.knit ? "solid" : "none"} style={FIGURE_STYLE}>
      <svg viewBox="0 0 200 430" role="img" aria-label={caption ?? "Outfit on a figure"}>
        <ellipse cx="100" cy="408" rx="50" ry="7" fill="#1b1915" opacity="0.08" />
        {look.sock ? (
          <g>
            <Cloth d="M76 336 L74 350 L98 352 L96 338 Z" item={look.sock} pid={`${uid}sockl`} />
            <Cloth d="M104 338 L102 352 L126 350 L124 336 Z" item={look.sock} pid={`${uid}sockr`} />
          </g>
        ) : null}
        {look.trousers ? <Cloth d={legPath(leg)} item={look.trousers} pid={`${uid}leg`} /> : null}
        {leg === "jogger" && look.trousers ? (
          <path d="M84 330 H100 V348 H84 Z M100 330 H116 V348 H100 Z" fill={look.trousers.color} />
        ) : null}
        {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} /> : null}
        {under && outer ? <Peek item={under.item} neck={outer.neck} hem={outer.hem} showHem={!outer.long} pid={`${uid}peek`} /> : null}
        {outer ? <Cloth d={torso(outer.neck, outer.hem, outer.cuff)} item={outer.item} pid={`${uid}body`} /> : null}
        <path d="M90 84 H110 V104 Q100 110 90 104 Z" fill={SKIN} />
        <circle cx="100" cy="58" r="30" fill={SKIN} />
        {beanie && look.hat ? <Cloth d="M72 54 C72 26 128 26 128 54 C128 64 72 64 72 54 Z" item={look.hat} pid={`${uid}hat`} /> : null}
        {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
      </svg>
    </figure>
  );
}

function Peek({ item, neck, hem, showHem, pid }: { item: Item; neck: number; hem: number; showHem: boolean; pid: string }) {
  const collar = `M 84 ${neck - 12} Q 100 ${neck - 2} 116 ${neck - 12} L 114 ${neck} Q 100 ${neck + 8} 86 ${neck} Z`;
  const strip = `M 74 ${hem} H 126 V ${hem + 7} H 74 Z`;
  return (
    <g>
      <Cloth d={collar} item={item} pid={`${pid}c`} />
      {showHem ? <Cloth d={strip} item={item} pid={`${pid}h`} /> : null}
    </g>
  );
}

function Cap({ item, pid }: { item: Item; pid: string }) {
  return (
    <g>
      <Cloth d="M74 48 C74 28 126 28 126 50 C126 60 74 60 74 48 Z" item={item} pid={pid} />
      <path d="M66 52 H148 Q152 62 142 64 H70 Q60 62 66 52 Z" fill={item.color} />
      {item.accent ? <path d="M92 36 H108 L106 50 H94 Z" fill={item.accent} /> : null}
    </g>
  );
}

function Shoes({ item, pid }: { item: Item; pid: string }) {
  const kind = item.id === "shoes-boots" ? "boot" : item.id === "shoes-galaxy" ? "trainer" : item.id === "shoes-brisbane" ? "loafer" : "vivo";
  const { lo } = threadColors(item.color);
  return (
    <g data-shoe={kind}>
      <Shoe side="left" kind={kind} item={item} pid={`${pid}l`} sole={lo} />
      <Shoe side="right" kind={kind} item={item} pid={`${pid}r`} sole={lo} />
    </g>
  );
}

function Shoe({
  side,
  kind,
  item,
  pid,
  sole,
}: {
  side: "left" | "right";
  kind: "vivo" | "boot" | "trainer" | "loafer";
  item: Item;
  pid: string;
  sole: string;
}) {
  const flip = side === "right" ? "translate(200 0) scale(-1 1)" : undefined;
  const body =
    kind === "boot"
      ? "M78 322 C70 326 66 348 64 364 C60 378 50 386 46 390 C52 400 86 402 102 392 L104 332 C100 318 88 314 78 322 Z"
      : kind === "trainer"
        ? "M80 352 C72 356 66 368 62 376 C56 386 48 390 46 392 C52 400 84 402 102 392 L104 358 C100 348 90 346 80 352 Z"
        : kind === "loafer"
          ? "M84 360 C76 364 66 372 58 378 C50 384 46 388 48 390 C56 396 86 398 102 390 L100 364 C96 358 90 356 84 360 Z"
          : "M82 358 C76 360 70 368 66 374 C58 382 50 386 48 388 C54 394 82 396 100 388 L102 362 C98 354 90 352 82 358 Z";
  const solePath =
    kind === "boot"
      ? "M46 392 C64 402 92 400 104 392"
      : kind === "trainer"
        ? "M46 394 C66 402 90 400 104 392"
        : kind === "loafer"
          ? "M48 390 C66 398 90 396 102 390"
          : "M48 388 C66 396 88 394 102 388";
  return (
    <g transform={flip}>
      <Cloth d={body} item={item} pid={pid} />
      <path d={solePath} fill="none" stroke={sole} strokeWidth={kind === "vivo" ? 2 : 3.2} strokeLinecap="round" />
    </g>
  );
}
