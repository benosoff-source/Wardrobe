import { useId } from "react";
import type { FigureLook } from "./figureLook";
import { rgb } from "../logic/colors";
import { blendHex, eyeHex, hairHex, skinHex, type FaceId, type HairId, type Person } from "../logic/person";

export type FigureView = "front" | "side" | "back";

const CX = 120;

function shade(hex: string, amount: number): string {
  return blendHex(hex, "#24160f", amount);
}

function lift(hex: string, amount: number): string {
  return blendHex(hex, "#fff8f2", amount);
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function featureTone(skin: string, hair: string) {
  const skinL = luminance(skin);
  const dark = skinL < 110;
  const close = Math.abs(luminance(hair) - skinL) < 42;
  return {
    line: dark ? lift(skin, 0.52) : shade(skin, 0.45),
    nose: dark ? lift(skin, 0.4) : shade(skin, 0.16),
    nostril: dark ? lift(skin, 0.18) : shade(skin, 0.32),
    lip: dark ? blendHex(skin, "#f2b4b8", 0.7) : blendHex(skin, "#9a3d48", 0.52),
    brow: close ? (dark ? lift(skin, 0.58) : shade(skin, 0.5)) : hair,
    frame: dark ? "#f6f1ea" : shade(skin, 0.72),
    lid: dark ? lift(skin, 0.5) : shade(skin, 0.4),
  };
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

function hairFront(style: HairId): string {
  if (style === "none") return "";
  if (style === "long") {
    return "M 120 18 C 74 14 52 46 54 82 C 50 140 58 210 70 250 L 90 246 C 82 190 86 130 96 96 C 108 58 132 58 144 96 C 154 130 158 190 150 246 L 170 250 C 182 210 190 140 186 82 C 188 46 166 14 120 18 Z";
  }
  if (style === "curls") {
    return "M 120 30 C 84 28 66 52 68 80 C 70 98 82 110 94 104 C 104 58 136 58 146 104 C 158 110 170 98 172 80 C 174 52 156 28 120 30 Z";
  }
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
  if (style === "curls") {
    return "M 116 40 C 145 22 178 28 186 58 C 192 88 176 112 158 108 C 170 78 150 52 128 50 C 120 44 116 42 116 40 Z";
  }
  if (style === "long") {
    return "M 116 36 C 160 12 208 32 212 78 C 216 140 198 230 184 268 L 164 262 C 176 190 178 120 156 78 C 144 48 128 40 116 36 Z";
  }
  if (style === "quiff") {
    return "M 100 48 C 124 8 176 12 188 46 C 198 72 180 88 160 78 C 176 108 168 130 148 118 C 140 70 118 62 116 88 C 104 70 92 56 100 48 Z";
  }
  return "M 112 36 C 150 14 182 26 192 64 C 198 96 182 118 160 112 C 176 80 162 50 134 46 C 120 40 114 38 112 36 Z";
}

function hairBack(style: HairId): string {
  if (style === "none") return "";
  if (style === "curls") {
    return "M 120 28 C 78 24 54 56 56 94 C 58 132 82 156 120 160 C 158 156 182 132 184 94 C 186 56 162 24 120 28 Z";
  }
  if (style === "long") {
    return "M 120 24 C 76 20 54 52 56 90 C 52 160 62 230 74 268 L 94 262 C 86 200 90 140 100 102 C 110 74 130 74 140 102 C 150 140 154 200 146 262 L 166 268 C 178 230 188 160 184 90 C 186 52 164 20 120 24 Z";
  }
  return "M 120 30 C 78 26 56 60 58 98 C 60 140 84 162 120 166 C 156 162 180 140 182 98 C 184 60 162 26 120 30 Z";
}

function eye(cx: number, cy: number, iris: string, lid: string, mirror = false) {
  const dir = mirror ? -1 : 1;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={11} ry={7.4} fill="#f6f3ee" />
      <ellipse cx={cx + dir * 0.4} cy={cy + 0.4} rx={5.6} ry={5.6} fill={iris} />
      <ellipse cx={cx + dir * 0.4} cy={cy + 0.6} rx={2.5} ry={2.5} fill="#1c140f" />
      <ellipse cx={cx - dir * 2.2} cy={cy - 2} rx={1.5} ry={1.5} fill="#fff" />
      <path d={`M ${cx - 12} ${cy - 2} Q ${cx} ${cy - 12} ${cx + 12} ${cy - 2}`} fill="none" stroke={lid} strokeWidth={2.3} strokeLinecap="round" />
      <path d={`M ${cx - 10} ${cy + 6} Q ${cx} ${cy + 9} ${cx + 10} ${cy + 6}`} fill="none" stroke={lid} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

function brow(cx: number, cy: number, color: string, mirror = false) {
  const a = mirror ? cx + 12 : cx - 12;
  const b = mirror ? cx - 12 : cx + 12;
  return <path d={`M ${a} ${cy + 2} Q ${cx} ${cy - 6} ${b} ${cy}`} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />;
}

function glassesFront(frame: string) {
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
  const thumb = side < 0 ? 18 : -18;
  return (
    <g>
      <path
        fill={skin}
        stroke={shade(skin, 0.22)}
        strokeWidth={1.15}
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

function shirt(color: string, inset: number, fill = color) {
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
        fill={fill}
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
  const top = boot ? 500 : 548;
  const sole = shade(color, 0.35);
  const toe = lift(color, 0.12);
  return (
    <g>
      <path fill={color} d={`M 82 ${top + 10} C 76 ${top + 26} 86 ${top + 42} 100 ${top + 44} L 116 ${top + 40} C 120 ${top + 22} 112 ${top + 4} 102 ${top} L 90 ${top + 4} Z`} />
      <path fill={toe} d={`M 90 ${top + 34} L 114 ${top + 30} L 110 ${top + 40} L 92 ${top + 42} Z`} />
      <path d={`M 88 ${top + 16} Q 104 ${top + 10} 116 ${top + 18}`} fill="none" stroke={sole} strokeWidth={1.6} />
      <path fill={color} d={`M 158 ${top + 10} C 164 ${top + 26} 154 ${top + 42} 140 ${top + 44} L 124 ${top + 40} C 120 ${top + 22} 128 ${top + 4} 138 ${top} L 150 ${top + 4} Z`} />
      <path fill={sole} d={`M 150 ${top + 34} L 126 ${top + 30} L 130 ${top + 40} L 148 ${top + 42} Z`} />
      <path d={`M 152 ${top + 16} Q 136 ${top + 10} 124 ${top + 18}`} fill="none" stroke={sole} strokeWidth={1.6} />
    </g>
  );
}

function CurlKnots({ hair, where }: { hair: string; where: "front" | "side" | "back" }) {
  const spots: Array<[number, number, number]> =
    where === "front"
      ? [
          [70, 64, 12],
          [92, 38, 13],
          [120, 26, 14],
          [148, 38, 13],
          [172, 64, 12],
          [62, 96, 11],
          [180, 96, 11],
        ]
      : where === "side"
        ? [
            [148, 22, 10],
            [166, 18, 11],
            [182, 34, 11],
            [190, 58, 10],
            [180, 84, 9],
            [162, 100, 8],
          ]
        : [
            [74, 46, 12],
            [98, 28, 13],
            [120, 22, 14],
            [144, 28, 13],
            [168, 46, 12],
            [60, 76, 11],
            [182, 76, 11],
          ];
  return (
    <g>
      {spots.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 2 === 0 ? hair : shade(hair, 0.22)} />
      ))}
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
  const tone = featureTone(skin, hair);
  const lip = tone.lip;
  const inset = person.body === "narrow" ? 16 : person.body === "regular" ? 8 : 0;
  const under = look.knit?.color ?? look.tee?.color ?? "#e7e2da";
  const outer = look.coat ?? look.fleece;
  const closed = outer ? null : look.knit ?? look.tee;
  const topColor = outer?.color ?? closed?.color ?? under;
  const boot = Boolean(look.shoe?.id.includes("boot"));
  const hairPath = view === "front" ? hairFront(person.hair) : view === "side" ? hairSide(person.hair) : hairBack(person.hair);
  const body = (
    <>
      <ellipse cx={120} cy={620} rx={50} ry={7} fill="#1b1915" opacity={0.1} />
      {view !== "side" ? (
        <>
          <g transform="translate(0 354) scale(1 0.78) translate(0 -354)">
            {legs(look.trousers?.color ?? "#2a3344")}
            {look.sock ? (
              <g>
                <rect x={82} y={600} width={32} height={22} fill={look.sock.color} />
                <rect x={126} y={600} width={32} height={22} fill={look.sock.color} />
              </g>
            ) : null}
          </g>
          {shoes(look.shoe?.color ?? "#161616", boot)}
          {outer ? (
            <>
              {shirt(under, inset)}
              {collar(under)}
              <g data-open-item={outer.id}>{openLayer(outer.color, inset)}</g>
            </>
          ) : (
            <>
              {shirt(topColor, inset, `url(#${rawId}-cloth)`)}
              {collar(topColor)}
            </>
          )}
          <g transform="translate(0 266) scale(1 0.8) translate(0 -266)">
            {forearm(-1, skin, outer ? under : topColor, inset)}
            {forearm(1, skin, outer ? under : topColor, inset)}
          </g>
        </>
      ) : (
        <SideBody skin={skin} look={look} under={under} top={topColor} open={outer?.id ?? ""} boot={boot} />
      )}
      {view === "front" ? (
        <g transform="translate(120 100) scale(1.12) translate(-120 -100)">
        <FrontHead skin={skin} skinFill={`url(#${rawId}-skin)`} hair={hair} hairPath={hairPath} face={person.face} iris={iris} lip={lip} person={person} />
        </g>
      ) : null}
      {view === "back" ? (
        <g transform="translate(120 100) scale(1.12) translate(-120 -100)">
          <BackHead skin={skin} hair={hair} hairPath={hairPath} curls={person.hair === "curls"} />
        </g>
      ) : null}
      {view === "side" ? (
        <g transform="translate(120 100) scale(1.12) translate(-120 -100)">
          <SideHead skin={skin} skinShade={skinShade} hair={hair} hairPath={hairPath} iris={iris} person={person} />
        </g>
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
        <linearGradient id={`${rawId}-cloth`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={lift(topColor, 0.14)} />
          <stop offset="0.42" stopColor={topColor} />
          <stop offset="1" stopColor={shade(topColor, 0.14)} />
        </linearGradient>
      </defs>
      <g transform={mirror ? "translate(240 0) scale(-1 1)" : undefined}>{body}</g>
    </svg>
  );
}

function FrontHead({
  skin,
  skinFill,
  hair,
  hairPath,
  face,
  iris,
  lip,
  person,
}: {
  skin: string;
  skinFill: string;
  hair: string;
  hairPath: string;
  face: FaceId;
  iris: string;
  lip: string;
  person: Person;
}) {
  const clip = useId().replace(/:/g, "");
  const tone = featureTone(skin, hair);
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
      {person.hair === "curls" ? <CurlKnots hair={hair} where="front" /> : null}
      <path fill={skinFill} d={frontFace(face)} />
      <path fill={skinFill} d="M 74 102 C 64 106 62 124 70 136 C 76 130 78 114 80 104 Z" />
      <path fill="none" stroke={tone.line} strokeWidth={1.2} d="M 70 112 C 66 120 68 128 73 126" />
      <path fill={skinFill} d="M 166 102 C 176 106 178 124 170 136 C 164 130 162 114 160 104 Z" />
      <path fill="none" stroke={tone.line} strokeWidth={1.2} d="M 170 112 C 174 120 172 128 167 126" />
      <ellipse cx={120} cy={166} rx={22} ry={6} fill="#1a120c" opacity={0.12} />
      <ellipse cx={96} cy={122} rx={10} ry={6} fill={tone.lip} opacity={0.22} />
      <ellipse cx={144} cy={122} rx={10} ry={6} fill={tone.lip} opacity={0.22} />
      {brow(99, 84, tone.brow)}
      {brow(141, 84, tone.brow, true)}
      {eye(99, 100, iris, tone.lid)}
      {eye(141, 100, iris, tone.lid, true)}
      <path fill={tone.nose} d="M 120 102 C 116 114 112 120 115 124 C 120 128 125 124 128 120 C 124 114 122 108 120 102 Z" />
      <ellipse cx={114} cy={124} rx={2.2} ry={1.4} fill={tone.nostril} />
      <ellipse cx={126} cy={124} rx={2.2} ry={1.4} fill={tone.nostril} />
      {beardFront(person, hair)}
      <path fill={lip} d="M 106 132 Q 120 128 134 132 Q 128 138 120 139 Q 112 138 106 132 Z" />
      <path fill={shade(lip, 0.25)} d="M 108 134 Q 120 140 132 134 Q 120 136 108 134 Z" />
      {person.glasses === "round" ? glassesFront(tone.frame) : null}
      {person.glasses === "browline" ? (
        <g fill="none" stroke={tone.frame} strokeWidth={2.6} strokeLinecap="round">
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
      {curls ? <CurlKnots hair={hair} where="back" /> : null}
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
      <path fill={skin} d="M 56 108 C 48 112 48 128 56 132 C 60 122 60 114 56 108 Z" />
      <path fill={skin} d="M 184 108 C 192 112 192 128 184 132 C 180 122 180 114 184 108 Z" />
    </g>
  );
}

function SideHead({
  skin,
  skinShade,
  hair,
  hairPath,
  iris,
  person,
}: {
  skin: string;
  skinShade: string;
  hair: string;
  hairPath: string;
  iris: string;
  person: Person;
}) {
  const tone = featureTone(skin, hair);
  return (
    <g>
      <path fill={skin} d="M 148 132 C 146 158 150 184 156 202 L 172 204 C 176 176 170 146 162 130 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
      {person.hair === "curls" ? <CurlKnots hair={hair} where="side" /> : null}
      <path fill={skin} d="M 126 72 C 142 74 148 92 138 108 C 130 114 120 102 122 86 C 122 76 124 72 126 72 Z" />
      <path fill={skinShade} d="M 130 84 C 136 90 136 102 130 104 C 126 96 126 86 130 84 Z" />
      <path
        fill={skin}
        d="M 118 42
          C 150 22 176 32 184 64
          C 190 96 178 128 156 142
          C 140 154 122 156 112 146
          C 104 138 102 128 108 120
          C 100 114 98 108 106 102
          C 90 96 86 88 98 80
          C 108 72 112 62 116 52
          C 114 46 114 44 118 42 Z"
      />
      <ellipse cx={128} cy={156} rx={12} ry={4} fill="#1a120c" opacity={0.1} />
      <path d="M 100 70 Q 110 64 120 72" fill="none" stroke={tone.brow} strokeWidth={2} strokeLinecap="round" />
      <ellipse cx={108} cy={84} rx={7} ry={5} fill="#f6f3ee" />
      <ellipse cx={106} cy={84} rx={3.6} ry={3.6} fill={iris} />
      <ellipse cx={106} cy={84} rx={1.7} ry={1.7} fill="#1c140f" />
      <path d="M 100 80 Q 108 76 116 81" fill="none" stroke={tone.lid} strokeWidth={1.6} strokeLinecap="round" />
      <path fill={tone.nose} d="M 96 90 C 94 96 98 102 104 98 C 102 94 100 90 96 90 Z" />
      <path fill={tone.lip} d="M 104 112 C 100 116 102 122 110 120 C 108 116 106 112 104 112 Z" />
      <path fill={shade(tone.lip, 0.15)} d="M 104 118 C 102 122 106 126 112 122 C 108 118 106 116 104 118 Z" />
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
        <g fill="none" stroke={tone.frame} strokeWidth={2.4} strokeLinecap="round">
          <circle cx={108} cy={84} r={8} />
          <path d="M 100 88 L 96 96" strokeWidth={1.4} />
          <path d="M 116 84 L 130 84" strokeWidth={1.6} />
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
      <g transform="translate(0 350) scale(1 0.78) translate(0 -350)">
      <path fill={shade(trouser, 0.08)} d="M 100 350 C 86 450 88 560 104 634 L 164 632 C 176 530 160 430 148 350 Z" />
      {look.sock ? <path fill={look.sock.color} d="M 114 600 L 150 598 L 148 632 L 116 634 Z" /> : null}
      </g>
      <path fill={shoe} d={`M 116 ${boot ? 530 : 558} C 82 ${boot ? 548 : 572} 78 ${boot ? 578 : 598} 98 ${boot ? 588 : 606} L 150 602 C 158 584 148 ${boot ? 538 : 562} 136 ${boot ? 530 : 558} Z`} />
      <path fill={shade(shoe, 0.28)} d="M 98 596 L 148 592 L 146 604 L 100 606 Z" />
      <path fill={cloth} d="M 136 224 C 104 240 92 280 104 324 C 112 356 114 366 124 378 L 176 382 C 198 330 204 260 186 232 C 174 218 154 216 136 224 Z" />
      <path fill={shade(cloth, 0.1)} opacity={0.4} d="M 160 228 C 184 250 190 310 176 380 L 150 382 C 164 310 158 250 146 226 Z" />
      <path fill={cloth} d="M 176 230 C 160 256 152 286 148 318 L 170 322 C 176 286 184 256 188 232 Z" />
      <path fill={shade(cloth, 0.22)} d="M 132 214 C 138 230 156 232 164 216 L 156 208 C 146 216 136 214 132 214 Z" />
      <g transform="translate(0 312) scale(1 0.82) translate(0 -312)">
      <path fill={skin} d="M 150 308 L 172 314 L 166 400 C 164 426 154 456 140 470 C 126 460 122 434 130 410 L 128 400 L 146 312 Z" />
      <ellipse cx={156} cy={420} rx={14} ry={7} fill="#1a120c" opacity={0.08} />
      </g>
      <path d="M 148 316 L 170 320" stroke={shade(cloth, 0.4)} strokeWidth={2.2} strokeLinecap="round" />
      {open ? (
        <g data-open-item={open}>
          <path fill={top} d="M 112 180 L 100 360 L 118 362 L 124 200 Z" />
          <path fill={top} d="M 140 176 L 150 360 L 132 362 L 128 196 Z" />
        </g>
      ) : null}
    </g>
  );
}
