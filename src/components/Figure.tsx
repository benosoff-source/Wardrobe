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

function legPath(leg: ReturnType<typeof trouserShape>): string {
  if (leg === "wide") return "M68 186 L40 338 L82 344 L98 188 L102 188 L118 344 L160 338 L132 186 Z";
  if (leg === "barrel") return "M76 186 C50 230 44 286 64 338 L88 344 C98 300 100 246 98 188 L102 188 C100 246 102 300 112 344 L136 338 C156 286 150 230 124 186 Z";
  if (leg === "jogger") return "M74 186 C62 236 78 300 86 332 L96 344 L98 188 L102 188 L104 344 L114 332 C122 300 138 236 126 186 Z";
  return "M80 186 L70 338 L92 344 L99 188 L101 188 L108 344 L130 338 L120 186 Z";
}

function Cloth({
  d,
  item,
  pid,
}: {
  d: string;
  item: Item;
  pid: string;
}) {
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

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const leg = trouserShape(look.trousers);
  const outer = look.coat ?? look.fleece ?? look.knit ?? look.tee;
  const neck = look.knit ?? look.fleece ?? look.tee;
  const beanie = look.hat?.id.includes("beanie");
  const cap = !!look.hat && !beanie;

  return (
    <figure className="figure" data-figure={leg} style={FIGURE_STYLE}>
      <svg viewBox="0 0 200 430" role="img" aria-label={caption ?? "Outfit on a figure"}>
        <ellipse cx="100" cy="408" rx="46" ry="7" fill="#1b1915" opacity="0.08" />
        {look.sock ? <Cloth d="M74 332 L68 358 L92 362 L96 336 L104 336 L108 362 L132 358 L126 332 Z" item={look.sock} pid={`${uid}sock`} /> : null}
        {look.trousers ? <Cloth d={legPath(leg)} item={look.trousers} pid={`${uid}leg`} /> : null}
        {leg === "jogger" && look.trousers ? (
          <path d="M84 328 H96 V344 H84 Z M104 328 H116 V344 H104 Z" fill={look.trousers.color} />
        ) : null}
        {look.shoe ? <Shoes item={look.shoe} pid={`${uid}shoe`} /> : null}
        {look.tee ? <Cloth d="M78 112 L64 168 L74 176 L86 132 L100 148 L114 132 L126 176 L136 168 L122 112 Q100 124 78 112 Z" item={look.tee} pid={`${uid}tee`} /> : null}
        {look.knit ? <Cloth d="M72 104 L58 172 L72 184 L86 128 L100 150 L114 128 L128 184 L142 172 L128 104 Q100 118 72 104 Z" item={look.knit} pid={`${uid}knit`} /> : null}
        {look.fleece ? <Cloth d="M66 108 L52 186 L148 186 L134 108 Q100 122 66 108 Z" item={look.fleece} pid={`${uid}fleece`} /> : null}
        {look.coat ? <CoatShape coat={look.coat} pid={`${uid}coat`} /> : null}
        {outer ? (
          <Cloth d="M58 118 L42 196 L58 200 L70 140 L76 118 Z M142 118 L158 196 L142 200 L130 140 L124 118 Z" item={outer} pid={`${uid}arm`} />
        ) : null}
        <path d="M88 86 H112 V108 H88 Z" fill={SKIN} />
        <circle cx="100" cy="62" r="28" fill={SKIN} />
        {neck && !look.coat ? <path d="M90 100 Q100 112 110 100" fill="none" stroke={neck.color} strokeWidth="3" /> : null}
        {beanie && look.hat ? <Cloth d="M74 58 C74 30 126 30 126 58 C126 66 74 66 74 58 Z" item={look.hat} pid={`${uid}hat`} /> : null}
        {cap && look.hat ? <Cap item={look.hat} pid={`${uid}hat`} /> : null}
      </svg>
    </figure>
  );
}

function CoatShape({ coat, pid }: { coat: Coat; pid: string }) {
  const long = coat.length === "long";
  const d = long
    ? "M70 96 L46 168 L40 300 L92 304 L98 150 L102 150 L108 304 L160 300 L154 168 L130 96 Q100 114 70 96 Z"
    : "M70 98 L50 164 L54 214 L90 218 L98 150 L102 150 L110 218 L146 214 L150 164 L130 98 Q100 114 70 98 Z";
  return <Cloth d={d} item={coat} pid={pid} />;
}

function Cap({ item, pid }: { item: Item; pid: string }) {
  return (
    <g>
      <Cloth d="M76 52 C76 32 124 32 124 54 C124 62 76 62 76 52 Z" item={item} pid={pid} />
      <path d="M70 56 H142 Q146 64 138 66 H74 Q66 64 70 56 Z" fill={item.color} />
      {item.accent ? <path d="M94 40 H106 L104 52 H96 Z" fill={item.accent} /> : null}
    </g>
  );
}

function Shoes({ item, pid }: { item: Item; pid: string }) {
  const boot = item.id === "shoes-boots";
  const trainer = item.id === "shoes-galaxy";
  const d = boot
    ? "M62 336 L58 392 L96 396 L100 348 L100 348 L104 396 L142 392 L138 336 Z"
    : trainer
      ? "M60 352 L56 386 L98 392 L102 360 L98 360 L104 392 L144 386 L140 352 Z"
      : "M64 356 L60 388 L98 392 L102 362 L98 362 L104 392 L140 388 L136 356 Z";
  return <Cloth d={d} item={item} pid={pid} />;
}
