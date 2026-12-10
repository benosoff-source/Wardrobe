import { useId } from "react";
import type { FigureLook } from "./figureLook";
import { blendHex, eyeHex, hairHex, skinHex, type FaceId, type HairId, type Person } from "../logic/person";

export type FigureView = "front" | "side" | "back";

const CX = 120;

function shade(hex: string, amount: number): string {
  return blendHex(hex, "#24160f", amount);
}

function lift(hex: string, amount: number): string {
  return blendHex(hex, "#fff8f2", amount);
}

function frontFace(face: FaceId): string {
  const cheek = face === "oval" ? 40 : face === "square" ? 50 : 46;
  const jaw = face === "oval" ? 32 : face === "square" ? 48 : 38;
  const top = face === "oval" ? 46 : 42;
  const chin = face === "oval" ? 164 : face === "square" ? 152 : 158;
  return [
    `M ${CX} ${chin}`,
    `C ${CX - jaw} ${chin - 1}, ${CX - cheek - 2} ${chin - 24}, ${CX - cheek} ${chin - 48}`,
    `C ${CX - cheek - 1} ${top + 26}, ${CX - cheek + 10} ${top + 6}, ${CX - 26} ${top}`,
    `C ${CX - 10} ${top - 8}, ${CX + 10} ${top - 8}, ${CX + 26} ${top}`,
    `C ${CX + cheek - 10} ${top + 6}, ${CX + cheek + 1} ${top + 26}, ${CX + cheek} ${chin - 48}`,
    `C ${CX + cheek + 2} ${chin - 24}, ${CX + jaw} ${chin - 1}, ${CX} ${chin}`,
    "Z",
  ].join(" ");
}

function scallop(cx: number, cy: number, rx: number, ry: number, count: number, phase: number): string {
  const at = (i: number, scale: number): [number, number] => {
    const t = (i / count) * Math.PI * 2 - Math.PI / 2;
    const wobble = scale * (1 + 0.07 * Math.sin(i * 2.1 + phase));
    return [cx + Math.cos(t) * rx * wobble, cy + Math.sin(t) * ry * wobble];
  };
  const first = at(0, 1);
  let d = `M ${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 0; i < count; i++) {
    const next = at(i + 1, 1);
    const control = at(i + 0.5, 1.08);
    d += ` Q ${control[0].toFixed(1)} ${control[1].toFixed(1)} ${next[0].toFixed(1)} ${next[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

function hairFront(style: HairId): string {
  if (style === "none") return "";
  if (style === "long") {
    return "M 120 18 C 74 14 52 46 54 82 C 50 140 58 210 70 250 L 90 246 C 82 190 86 130 96 96 C 108 58 132 58 144 96 C 154 130 158 190 150 246 L 170 250 C 182 210 190 140 186 82 C 188 46 166 14 120 18 Z";
  }
  if (style === "curls") return scallop(120, 96, 58, 58, 11, 0.4);
  if (style === "quiff") {
    return "M 120 28 C 86 26 64 46 62 74 C 60 100 74 112 86 106 C 98 56 142 40 156 18 C 176 2 196 28 184 58 C 176 78 164 92 150 96 C 164 110 160 124 146 116 C 138 70 100 64 90 108 C 76 118 68 100 72 78 C 76 50 96 28 120 28 Z";
  }
  if (style === "side") {
    return "M 120 22 C 84 18 62 42 60 72 C 58 98 70 112 84 106 C 96 58 150 48 168 78 C 186 48 196 70 188 98 C 180 118 164 116 154 104 C 146 70 110 62 96 104 C 82 116 70 104 72 82 C 74 52 94 24 120 22 Z";
  }
  return "M 120 22 C 80 20 58 46 58 76 C 58 104 72 116 86 108 C 98 58 142 58 154 108 C 168 116 182 104 182 76 C 182 46 160 20 120 22 Z";
}

function hairSide(style: HairId): string {
  if (style === "none") return "";
  if (style === "curls") return scallop(136, 104, 54, 58, 11, 1.1);
  if (style === "long") {
    return "M 120 30 C 156 16 190 40 188 78 C 186 140 174 220 164 258 L 146 252 C 158 190 160 120 146 84 C 136 52 114 48 112 72 C 100 46 108 28 120 30 Z";
  }
  if (style === "quiff") {
    return "M 108 40 C 128 6 176 10 182 42 C 188 66 170 80 156 74 C 168 104 160 122 146 114 C 138 72 114 66 110 92 C 98 74 96 52 108 40 Z";
  }
  return "M 114 30 C 148 18 184 40 184 74 C 184 108 166 122 152 112 C 146 68 118 58 112 90 C 98 100 88 80 98 54 C 102 38 106 32 114 30 Z";
}

function hairBack(style: HairId): string {
  if (style === "none") return "";
  if (style === "curls") return scallop(120, 104, 58, 60, 11, 0.2);
  if (style === "long") {
    return "M 120 24 C 76 20 54 52 56 90 C 52 160 62 230 74 268 L 94 262 C 86 200 90 140 100 102 C 110 74 130 74 140 102 C 150 140 154 200 146 262 L 166 268 C 178 230 188 160 184 90 C 186 52 164 20 120 24 Z";
  }
  return "M 120 30 C 78 26 56 60 58 98 C 60 140 84 162 120 166 C 156 162 180 140 182 98 C 184 60 162 26 120 30 Z";
}

function eye(cx: number, cy: number, iris: string, skin: string, mirror = false) {
  const lid = shade(skin, 0.38);
  const dir = mirror ? -1 : 1;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={11} ry={7.4} fill="#f6f3ee" />
      <ellipse cx={cx + dir * 0.4} cy={cy + 0.4} rx={5.6} ry={5.6} fill={iris} />
      <ellipse cx={cx + dir * 0.4} cy={cy + 0.6} rx={2.5} ry={2.5} fill="#1c140f" />
      <ellipse cx={cx - dir * 2.2} cy={cy - 2} rx={1.5} ry={1.5} fill="#fff" />
      <path d={`M ${cx - 12} ${cy - 2} Q ${cx} ${cy - 12} ${cx + 12} ${cy - 2}`} fill="none" stroke={lid} strokeWidth={2.3} strokeLinecap="round" />
      <path d={`M ${cx - 10} ${cy + 6} Q ${cx} ${cy + 9} ${cx + 10} ${cy + 6}`} fill="none" stroke={shade(skin, 0.22)} strokeWidth={1.2} strokeLinecap="round" />
    </g>
  );
}

function brow(cx: number, cy: number, color: string, mirror = false) {
  const a = mirror ? cx + 12 : cx - 12;
  const b = mirror ? cx - 12 : cx + 12;
  return <path d={`M ${a} ${cy + 2} Q ${cx} ${cy - 6} ${b} ${cy}`} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />;
}

function glassesFront(skin: string) {
  const frame = shade(skin, 0.72);
  return (
    <g fill="none" stroke={frame} strokeWidth={2.4} strokeLinecap="round">
      <circle cx={99} cy={100} r={13} />
      <circle cx={141} cy={100} r={13} />
      <path d="M 112 102 Q 120 110 128 102" />
      <path d="M 86 98 L 74 96" />
      <path d="M 154 98 L 166 96" />
    </g>
  );
}

function forearm(side: number, skin: string, cloth: string, inset: number) {
  const cuffOut = side < 0 ? 44 + inset : 196 - inset;
  const cuffIn = side < 0 ? 82 + inset : 158 - inset;
  const wristOut = side < 0 ? 52 + inset : 188 - inset;
  const wristIn = side < 0 ? 72 + inset : 168 - inset;
  const tip = side < 0 ? 64 + inset : 176 - inset;
  const thumb = side < 0 ? 11 : -11;
  return (
    <g>
      <path
        fill={skin}
        d={`M ${cuffOut} 262
          C ${wristOut} 330 ${wristOut} 400 ${wristOut + (side < 0 ? 2 : -2)} 424
          C ${wristOut} 446 ${tip - 4} 462 ${tip} 472
          C ${tip + thumb * 0.7} 478 ${tip + thumb} 466 ${tip + thumb * 0.45} 454
          C ${wristIn + thumb} 446 ${wristIn + thumb * 1.15} 428 ${wristIn + thumb * 0.7} 416
          C ${wristIn} 408 ${wristIn - thumb * 0.2} 390 ${cuffIn} 264 Z`}
      />
      <path d={`M ${cuffOut} 266 L ${cuffIn} 264`} stroke={shade(cloth, 0.4)} strokeWidth={2.2} strokeLinecap="round" />
      <g fill="none" stroke={shade(skin, 0.42)} strokeWidth={1.3} strokeLinecap="round">
        <path d={`M ${tip - 6} 456 Q ${tip - 8} 466 ${tip - 4} 472`} />
        <path d={`M ${tip} 454 Q ${tip - 1} 466 ${tip + 1} 474`} />
        <path d={`M ${tip + 6} 456 Q ${tip + 5} 464 ${tip + 3} 470`} />
      </g>
    </g>
  );
}

function shirt(color: string, inset: number) {
  const shoulderL = 30 + inset;
  const shoulderR = 210 - inset;
  const cuffOutL = 44 + inset;
  const cuffInL = 82 + inset;
  const cuffOutR = 196 - inset;
  const cuffInR = 158 - inset;
  const pitL = 86 + inset;
  const pitR = 154 - inset;
  return (
    <g>
      <path
        fill={color}
        d={`M ${cuffOutL} 270
          L ${shoulderL} 198
          Q ${shoulderL + 30} 166 106 162
          Q 120 176 134 162
          Q ${shoulderR - 30} 166 ${shoulderR} 198
          L ${cuffOutR} 270
          L ${cuffInR} 266
          L ${pitR} 228
          C ${pitR - 4} 286 148 332 152 362
          L 88 362
          C 92 332 ${pitL + 4} 286 ${pitL} 228
          L ${cuffInL} 266 Z`}
      />
      <path fill={shade(color, 0.14)} opacity={0.5} d={`M 128 172 C 156 196 ${pitR - 8} 240 150 360 L 120 368 L 124 176 Z`} />
    </g>
  );
}

function collar(color: string) {
  const band = shade(color, 0.22);
  return <path fill={band} d="M 102 162 C 106 186 134 186 138 162 C 132 176 108 176 102 162 Z" />;
}

function openLayer(color: string, inset: number) {
  const left = 28 + inset;
  const right = 212 - inset;
  const edge = shade(color, 0.2);
  return (
    <g>
      <path
        fill={color}
        d={`M ${left} 198
          C ${left + 20} 168 96 158 112 176
          L 104 360
          L ${left + 18} 368
          L ${left + 28} 250
          L ${left + 16} 292
          C ${left + 6} 260 ${left - 2} 230 ${left} 198 Z`}
      />
      <path
        fill={color}
        d={`M ${right} 198
          C ${right - 20} 168 144 158 128 176
          L 136 360
          L ${right - 18} 368
          L ${right - 28} 250
          L ${right - 16} 292
          C ${right - 6} 260 ${right + 2} 230 ${right} 198 Z`}
      />
      <path d="M 108 176 Q 120 196 132 176" fill="none" stroke={edge} strokeWidth={3} />
    </g>
  );
}

function legs(color: string) {
  const seam = shade(color, 0.16);
  return (
    <g>
      <path fill={color} d="M 90 354 C 80 430 78 530 88 618 L 112 620 C 116 520 112 420 118 354 Z" />
      <path fill={color} d="M 150 354 C 160 430 162 530 152 618 L 128 620 C 124 520 128 420 122 354 Z" />
      <path d="M 118 368 L 116 628" stroke={seam} strokeWidth={2} opacity={0.65} />
      <path fill={shade(color, 0.1)} opacity={0.45} d="M 128 360 C 148 450 152 560 146 636 L 128 638 L 122 360 Z" />
    </g>
  );
}

function shoes(color: string, boot: boolean) {
  const top = boot ? 574 : 630;
  const sole = shade(color, 0.35);
  const toe = lift(color, 0.12);
  return (
    <g>
      <path fill={color} d={`M 82 ${top + 10} C 76 ${top + 26} 86 ${top + 42} 100 ${top + 44} L 116 ${top + 40} C 120 ${top + 22} 112 ${top + 4} 102 ${top} L 90 ${top + 4} Z`} />
      <path fill={toe} d={`M 90 ${top + 34} L 114 ${top + 30} L 110 ${top + 40} L 92 ${top + 42} Z`} />
      <path fill={color} d={`M 158 ${top + 10} C 164 ${top + 26} 154 ${top + 42} 140 ${top + 44} L 124 ${top + 40} C 120 ${top + 22} 128 ${top + 4} 138 ${top} L 150 ${top + 4} Z`} />
      <path fill={sole} d={`M 150 ${top + 34} L 126 ${top + 30} L 130 ${top + 40} L 148 ${top + 42} Z`} />
    </g>
  );
}

function beardFront(person: Person, color: string) {
  if (person.beard === "none") return null;
  if (person.beard === "moustache") {
    return <path fill={color} d="M 104 128 Q 120 122 136 128 Q 128 134 120 132 Q 112 134 104 128 Z" />;
  }
  const full = person.beard === "full";
  const opacity = person.beard === "stubble" ? 0.38 : 1;
  return (
    <g opacity={opacity}>
      <path
        fill={color}
        d={
          full
            ? "M 78 112 C 72 140 80 168 120 176 C 160 168 168 140 162 112 C 150 128 132 136 120 136 C 108 136 90 128 78 112 Z"
            : "M 86 124 C 84 148 96 164 120 166 C 144 164 156 148 154 124 C 144 136 132 140 120 140 C 108 140 96 136 86 124 Z"
        }
      />
      {person.beard !== "stubble" ? <path fill={color} d="M 104 126 Q 120 120 136 126 Q 120 132 104 126 Z" /> : null}
    </g>
  );
}

export function IllustratedFigure({
  look,
  person,
  view,
  mirror = false,
  caption,
}: {
  look: FigureLook;
  person: Person;
  view: FigureView;
  mirror?: boolean;
  caption?: string;
}) {
  const rawId = useId().replace(/:/g, "");
  const skin = skinHex(person.skin);
  const skinShade = shade(skin, 0.16);
  const hair = hairHex(person.hairColour);
  const iris = eyeHex(person.eyes);
  const lip = blendHex(skin, "#9a3d48", person.skin === "deep" || person.skin === "brown" ? 0.28 : 0.42);
  const inset = person.body === "narrow" ? 16 : person.body === "regular" ? 8 : 0;
  const under = look.knit?.color ?? look.tee?.color ?? "#e7e2da";
  const outer = look.coat ?? look.fleece;
  const closed = outer ? null : look.knit ?? look.tee;
  const topColor = outer?.color ?? closed?.color ?? under;
  const boot = Boolean(look.shoe?.id.includes("boot"));
  const hairPath = view === "front" ? hairFront(person.hair) : view === "side" ? hairSide(person.hair) : hairBack(person.hair);
  const browColor = person.hair === "none" ? shade(skin, 0.45) : shade(hair, 0.15);

  const body = (
    <>
      <ellipse cx={120} cy={694} rx={58} ry={8} fill="#1b1915" opacity={0.1} />
      {view !== "side" ? (
        <>
          {legs(look.trousers?.color ?? "#2a3344")}
          {look.sock ? (
            <g>
              <rect x={82} y={608} width={32} height={18} fill={look.sock.color} />
              <rect x={126} y={608} width={32} height={18} fill={look.sock.color} />
            </g>
          ) : null}
          {shoes(look.shoe?.color ?? "#161616", boot)}
          {outer ? (
            <>
              {shirt(under, inset)}
              {collar(under)}
              <g data-open-item={outer.id}>{openLayer(outer.color, inset)}</g>
            </>
          ) : (
            <>
              {shirt(topColor, inset)}
              {collar(topColor)}
            </>
          )}
          {forearm(-1, skin, outer ? under : topColor, inset)}
          {forearm(1, skin, outer ? under : topColor, inset)}
        </>
      ) : (
        <SideBody skin={skin} look={look} under={under} top={topColor} open={outer?.id ?? ""} boot={boot} />
      )}
      {view === "front" ? (
        <FrontHead skin={skin} skinFill={`url(#${rawId}-skin)`} skinShade={skinShade} hair={hair} hairPath={hairPath} face={person.face} iris={iris} lip={lip} brow={browColor} person={person} />
      ) : null}
      {view === "back" ? <BackHead skin={skin} hair={hair} hairPath={hairPath} curls={person.hair === "curls"} /> : null}
      {view === "side" ? (
        <SideHead skin={skin} skinShade={skinShade} hair={hair} hairPath={hairPath} iris={iris} lip={lip} brow={browColor} person={person} />
      ) : null}
      {look.hat && view !== "side" ? (
        <path
          fill={look.hat.color}
          d={view === "back"
            ? "M 64 78 C 64 36 176 36 176 78 L 168 96 L 72 96 Z"
            : "M 68 70 C 70 28 170 28 172 70 C 150 58 90 58 68 70 Z"}
        />
      ) : null}
      {look.hat && view === "side" ? <path fill={look.hat.color} d="M 108 34 C 150 18 186 40 184 72 L 150 64 C 156 48 124 44 112 58 Z" /> : null}
    </>
  );

  return (
    <svg viewBox="0 0 240 720" role="img" aria-label={caption ?? "Outfit on a figure"}>
      <defs>
        <linearGradient id={`${rawId}-skin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={lift(skin, 0.22)} />
          <stop offset="0.55" stopColor={skin} />
          <stop offset="1" stopColor={skinShade} />
        </linearGradient>
      </defs>
      <g transform={mirror ? "translate(240 0) scale(-1 1)" : undefined}>{body}</g>
    </svg>
  );
}

function FrontHead({
  skin,
  skinFill,
  skinShade,
  hair,
  hairPath,
  face,
  iris,
  lip,
  brow: browColor,
  person,
}: {
  skin: string;
  skinFill: string;
  skinShade: string;
  hair: string;
  hairPath: string;
  face: FaceId;
  iris: string;
  lip: string;
  brow: string;
  person: Person;
}) {
  const clip = useId().replace(/:/g, "");
  return (
    <g>
      <path fill={skinFill} d="M 106 150 C 104 166 108 182 114 188 L 126 188 C 132 182 136 166 134 150 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
      {person.hair === "curls" && hairPath ? (
        <>
          <clipPath id={clip}>
            <path d={hairPath} />
          </clipPath>
          <g clipPath={`url(#${clip})`} fill="none" stroke={lift(hair, 0.32)} strokeWidth={4} strokeLinecap="round" opacity={0.75}>
            <path d="M 70 70 Q 90 52 108 74" />
            <path d="M 132 68 Q 152 52 170 76" />
            <path d="M 78 108 Q 98 92 116 112" />
            <path d="M 124 110 Q 146 96 164 116" />
          </g>
        </>
      ) : null}
      <path fill={skinFill} d={frontFace(face)} />
      <path fill={skinShade} d="M 70 104 C 60 110 58 128 66 138 C 74 128 78 114 80 104 Z" />
      <path fill={skinShade} d="M 170 104 C 180 110 182 128 174 138 C 166 128 162 114 160 104 Z" />
      <ellipse cx={96} cy={122} rx={10} ry={6} fill="#e09084" opacity={0.28} />
      <ellipse cx={144} cy={122} rx={10} ry={6} fill="#e09084" opacity={0.28} />
      {brow(99, 84, browColor)}
      {brow(141, 84, browColor, true)}
      {eye(99, 100, iris, skin)}
      {eye(141, 100, iris, skin, true)}
      <path fill={shade(skin, 0.2)} d="M 120 102 C 116 114 112 120 115 124 C 120 128 125 124 128 120 C 124 114 122 108 120 102 Z" />
      <ellipse cx={114} cy={124} rx={2.2} ry={1.4} fill={shade(skin, 0.32)} />
      <ellipse cx={126} cy={124} rx={2.2} ry={1.4} fill={shade(skin, 0.32)} />
      {beardFront(person, hair)}
      <path fill={lip} d="M 106 132 Q 120 128 134 132 Q 128 138 120 139 Q 112 138 106 132 Z" />
      <path fill={shade(lip, 0.2)} d="M 108 134 Q 120 140 132 134 Q 120 136 108 134 Z" />
      {person.glasses === "round" ? glassesFront(skin) : null}
      {person.glasses === "browline" ? (
        <g fill="none" stroke={shade(skin, 0.75)} strokeWidth={2.6} strokeLinecap="round">
          <path d="M 86 92 H 112" />
          <path d="M 128 92 H 154" />
          <path d="M 86 92 Q 99 114 112 96" />
          <path d="M 154 92 Q 141 114 128 96" />
          <path d="M 112 98 Q 120 106 128 98" />
        </g>
      ) : null}
    </g>
  );
}

function BackHead({ skin, hair, hairPath, curls }: { skin: string; hair: string; hairPath: string; curls: boolean }) {
  const clip = useId().replace(/:/g, "");
  return (
    <g>
      <path fill={skin} d="M 108 158 L 112 198 L 128 198 L 132 158 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : <path fill={shade(skin, 0.08)} d="M 120 150 C 94 150 76 122 76 96 C 76 64 94 42 120 42 C 146 42 164 64 164 96 C 164 122 146 150 120 150 Z" />}
      {curls && hairPath ? (
        <>
          <clipPath id={clip}>
            <path d={hairPath} />
          </clipPath>
          <g clipPath={`url(#${clip})`} fill="none" stroke={lift(hair, 0.26)} strokeWidth={4} strokeLinecap="round" opacity={0.7}>
            <path d="M 74 64 Q 98 46 120 66" />
            <path d="M 118 58 Q 146 44 168 68" />
            <path d="M 80 96 Q 104 82 124 98" />
            <path d="M 116 94 Q 142 82 164 100" />
          </g>
        </>
      ) : null}
      <path fill={shade(skin, 0.12)} d="M 78 112 C 70 118 70 134 80 140 C 86 126 90 116 92 108 Z" />
      <path fill={shade(skin, 0.12)} d="M 162 112 C 170 118 170 134 160 140 C 154 126 150 116 148 108 Z" />
    </g>
  );
}

function SideHead({
  skin,
  skinShade,
  hair,
  hairPath,
  iris,
  lip,
  brow: browColor,
  person,
}: {
  skin: string;
  skinShade: string;
  hair: string;
  hairPath: string;
  iris: string;
  lip: string;
  brow: string;
  person: Person;
}) {
  const frame = shade(skin, 0.72);
  return (
    <g>
      <path fill={skin} d="M 118 156 C 114 172 118 190 128 196 L 152 196 C 156 176 154 158 148 146 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
      <path fill={skinShade} d="M 150 92 C 168 96 174 118 166 138 C 158 150 148 146 146 128 C 144 112 146 98 150 92 Z" />
      <path
        fill={skin}
        d="M 116 46
          C 138 30 168 40 174 68
          C 180 98 172 128 158 146
          C 148 160 132 166 118 160
          C 108 156 104 146 108 136
          C 100 130 96 122 102 116
          C 92 110 88 100 102 86
          C 110 76 108 58 116 46 Z"
      />
      <path d="M 108 78 Q 124 70 136 82" fill="none" stroke={browColor} strokeWidth={2.4} strokeLinecap="round" />
      <ellipse cx={112} cy={96} rx={8} ry={6} fill="#f6f3ee" />
      <ellipse cx={113} cy={96} rx={4.2} ry={4.2} fill={iris} />
      <ellipse cx={113} cy={96} rx={2} ry={2} fill="#1c140f" />
      <path d="M 104 92 Q 112 86 122 92" fill="none" stroke={shade(skin, 0.38)} strokeWidth={2} strokeLinecap="round" />
      <path fill={shade(skin, 0.18)} d="M 100 96 C 86 100 88 112 100 114 C 104 106 106 100 100 96 Z" />
      <path fill={lip} d="M 102 122 C 96 126 98 134 108 132 C 106 126 104 122 102 122 Z" />
      {person.beard !== "none" && person.beard !== "moustache" ? (
        <path
          fill={hair}
          opacity={person.beard === "stubble" ? 0.4 : 1}
          d="M 112 128 C 104 146 112 164 132 166 C 144 160 140 140 130 128 Z"
        />
      ) : null}
      {person.beard === "moustache" || person.beard === "short" || person.beard === "full" ? (
        <path fill={hair} d="M 100 118 C 108 114 114 120 108 124 C 102 124 98 120 100 118 Z" />
      ) : null}
      {person.glasses !== "none" ? (
        <g fill="none" stroke={frame} strokeWidth={2.4} strokeLinecap="round">
          <circle cx={112} cy={96} r={11} />
          <path d="M 102 98 L 96 104" />
          <path d="M 122 94 C 136 90 150 96 160 102" />
        </g>
      ) : null}
    </g>
  );
}

function SideBody({
  skin,
  look,
  under,
  top,
  open,
  boot,
}: {
  skin: string;
  look: FigureLook;
  under: string;
  top: string;
  open: string;
  boot: boolean;
}) {
  const trouser = look.trousers?.color ?? "#2a3344";
  const shoe = look.shoe?.color ?? "#161616";
  const cloth = open ? under : top;
  return (
    <g>
      <path fill={shade(trouser, 0.08)} d="M 108 350 C 96 460 98 570 112 634 L 158 632 C 168 540 156 430 146 350 Z" />
      {look.sock ? <path fill={look.sock.color} d="M 114 618 L 150 616 L 148 634 L 116 636 Z" /> : null}
      <path fill={shoe} d={`M 112 ${boot ? 560 : 622} C 70 ${boot ? 590 : 640} 62 ${boot ? 640 : 668} 86 ${boot ? 656 : 678} L 152 672 C 160 648 150 ${boot ? 572 : 628} 140 ${boot ? 560 : 622} Z`} />
      <path fill={shade(shoe, 0.25)} d={`M 86 ${boot ? 648 : 670} L 150 666 L 148 674 L 90 ${boot ? 654 : 676} Z`} />
      <path fill={cloth} d="M 114 164 C 82 186 76 236 92 280 C 100 320 98 344 110 358 L 168 362 C 186 300 190 210 174 180 C 162 160 140 152 126 158 Z" />
      <path fill={shade(cloth, 0.12)} opacity={0.45} d="M 150 170 C 168 200 172 280 160 358 L 140 360 C 150 280 146 200 132 168 Z" />
      <path fill={cloth} d="M 150 170 C 132 196 122 232 118 266 L 158 270 C 162 224 166 190 170 174 Z" />
      <path fill={skin} d="M 120 258 L 156 264 L 150 396 C 148 424 140 456 126 470 C 112 460 108 434 116 408 L 114 396 L 118 262 Z" />
      <path d="M 128 266 L 150 270" stroke={shade(cloth, 0.4)} strokeWidth={2.2} strokeLinecap="round" />
      <path fill="none" stroke={shade(skin, 0.32)} strokeWidth={1.2} strokeLinecap="round" d="M 118 448 Q 117 458 120 466 M 124 446 Q 124 458 126 468 M 130 450 Q 129 458 128 464" />
      {collar(cloth)}
      {open ? (
        <g data-open-item={open}>
          <path fill={top} d="M 112 180 L 100 360 L 118 362 L 124 200 Z" />
          <path fill={top} d="M 140 176 L 150 360 L 132 362 L 128 196 Z" />
        </g>
      ) : null}
    </g>
  );
}
