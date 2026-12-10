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
    return "M 146 36 C 160 18 174 10 186 20 C 198 28 202 42 200 54 C 206 66 202 80 200 94 C 206 108 200 122 188 132 C 174 144 158 150 150 138 C 144 124 150 110 156 96 C 148 82 152 68 160 56 C 152 44 146 38 146 36 Z";
  }
  if (style === "long") {
    return "M 116 36 C 160 12 208 32 212 78 C 216 140 198 230 184 268 L 164 262 C 176 190 178 120 156 78 C 144 48 128 40 116 36 Z";
  }
  if (style === "quiff") {
    return "M 100 48 C 124 8 176 12 188 46 C 198 72 180 88 160 78 C 176 108 168 130 148 118 C 140 70 118 62 116 88 C 104 70 92 56 100 48 Z";
  }
  return "M 112 38 C 150 16 178 28 190 62 C 200 100 188 132 164 128 C 178 96 170 64 142 52 C 124 44 116 40 112 38 Z";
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
      <ellipse cx={cx} cy={cy} rx={16} ry={15} fill="#fff" />
      <ellipse cx={cx + dir * 0.6} cy={cy + 1} rx={8.5} ry={8.5} fill={iris} />
      <ellipse cx={cx + dir * 0.8} cy={cy + 1.4} rx={4} ry={4} fill="#1a120c" />
      <ellipse cx={cx - dir * 3.2} cy={cy - 3.4} rx={2.6} ry={2.6} fill="#fff" />
      <ellipse cx={cx + dir * 2.4} cy={cy + 3.6} rx={1.2} ry={1.2} fill="#fff" opacity={0.85} />
      <path d={`M ${cx - 16} ${cy - 1} Q ${cx} ${cy - 18} ${cx + 16} ${cy - 1}`} fill={lid} fillOpacity={0.12} stroke={lid} strokeWidth={2.4} strokeLinecap="round" />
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
      <circle cx={99} cy={96} r={18} />
      <circle cx={141} cy={96} r={18} />
      <path d="M 117 100 Q 120 108 123 100" />
      <path d="M 81 94 L 72 92" />
      <path d="M 159 94 L 168 92" />
    </g>
  );
}

function forearm(side: number, skin: string, cloth: string, inset: number) {
  const left = side < 0;
  const cuffOut = left ? 46 + inset : 194 - inset;
  const cuffIn = left ? 80 + inset : 160 - inset;
  const out = left ? -1 : 1;
  const palm = (cuffOut + cuffIn) / 2 + out * 2;
  const thumb = (cuffOut + cuffIn) / 2 - out * 18;
  const wristOut = cuffOut + out * 6;
  const wristIn = cuffIn - out * 2;
  return (
    <g>
      <path
        fill={skin}
        d={`M ${cuffOut} 262
          C ${wristOut} 320 ${wristOut + out * 4} 380 ${palm + out * 12} 424
          C ${palm + out * 18} 444 ${palm + out * 10} 464 ${palm} 470
          C ${palm - out * 12} 476 ${thumb + out * 8} 466 ${thumb} 450
          C ${thumb - out * 6} 436 ${wristIn - out * 8} 422 ${wristIn} 404
          C ${wristIn} 350 ${cuffIn - out * 2} 300 ${cuffIn} 264 Z`}
      />
      <path d={`M ${cuffOut} 266 L ${cuffIn} 264`} stroke={shade(cloth, 0.35)} strokeWidth={2.4} strokeLinecap="round" />
      <path
        d={`M ${palm - out * 6} 450 Q ${palm} 464 ${palm + out * 8} 452`}
        fill="none"
        stroke={shade(skin, 0.28)}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </g>
  );
}

function shirt(color: string, inset: number, fill = color) {
  const cuffOutL = 46 + inset;
  const cuffInL = 80 + inset;
  const cuffOutR = 194 - inset;
  const cuffInR = 160 - inset;
  const shoulderL = 34 + inset;
  const shoulderR = 206 - inset;
  const pitL = 88 + inset;
  const pitR = 152 - inset;
  const fold = shade(color, 0.18);
  return (
    <g>
      <path
        fill={fill}
        d={`M ${cuffOutL} 268
          C ${cuffOutL - 10} 236 ${shoulderL - 2} 208 ${shoulderL + 8} 186
          C ${shoulderL + 30} 162 ${86 + inset} 154 106 162
          Q 120 178 134 162
          C ${154 - inset} 154 ${shoulderR - 30} 162 ${shoulderR - 8} 186
          C ${shoulderR + 2} 208 ${cuffOutR + 10} 236 ${cuffOutR} 268
          L ${cuffInR} 264
          C ${cuffInR - 4} 232 ${pitR} 212 ${pitR - 2} 204
          C ${pitR - 8} 256 ${146} 322 ${150} 362
          L 90 362
          C 94 322 ${pitL + 8} 256 ${pitL + 2} 204
          C ${pitL} 212 ${cuffInL + 4} 232 ${cuffInL} 264 Z`}
      />
      <path d="M 110 196 Q 102 270 98 348" fill="none" stroke={fold} strokeWidth={6} strokeLinecap="round" opacity={0.22} />
      <path d="M 130 194 Q 140 260 144 332" fill="none" stroke={fold} strokeWidth={4} strokeLinecap="round" opacity={0.16} />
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
      <path fill={color} d="M 86 350 C 72 420 74 520 86 618 L 114 620 C 118 510 114 410 120 350 Z" />
      <path fill={color} d="M 154 350 C 168 420 166 520 154 618 L 126 620 C 122 510 126 410 120 350 Z" />
      <path d="M 118 368 Q 116 500 116 620" stroke={seam} strokeWidth={2} opacity={0.55} fill="none" />
      <path fill={shade(color, 0.1)} opacity={0.4} d="M 128 356 C 150 450 154 560 146 630 L 126 632 L 122 356 Z" />
    </g>
  );
}

function shoes(color: string, boot: boolean) {
  const top = boot ? 496 : 544;
  const sole = shade(color, 0.42);
  const toe = lift(color, 0.22);
  return (
    <g>
      <path fill={sole} d={`M 74 ${top + 40} C 72 ${top + 56} 90 ${top + 64} 114 ${top + 60} C 126 ${top + 56} 124 ${top + 46} 114 ${top + 44} L 80 ${top + 46} Z`} />
      <path fill={color} d={`M 84 ${top + 8} C 74 ${top + 20} 74 ${top + 36} 88 ${top + 46} L 116 ${top + 44} C 126 ${top + 32} 120 ${top + 10} 104 ${top + 2} C 94 ${top} 88 ${top + 2} 84 ${top + 8} Z`} />
      <path fill={toe} d={`M 92 ${top + 12} C 102 ${top + 6} 114 ${top + 14} 112 ${top + 22} C 104 ${top + 16} 94 ${top + 16} 92 ${top + 12} Z`} />
      <path fill={sole} d={`M 166 ${top + 40} C 168 ${top + 56} 150 ${top + 64} 126 ${top + 60} C 114 ${top + 56} 116 ${top + 46} 126 ${top + 44} L 160 ${top + 46} Z`} />
      <path fill={color} d={`M 156 ${top + 8} C 166 ${top + 20} 166 ${top + 36} 152 ${top + 46} L 124 ${top + 44} C 114 ${top + 32} 120 ${top + 10} 136 ${top + 2} C 146 ${top} 152 ${top + 2} 156 ${top + 8} Z`} />
      <path fill={toe} d={`M 148 ${top + 12} C 138 ${top + 6} 126 ${top + 14} 128 ${top + 22} C 136 ${top + 16} 146 ${top + 16} 148 ${top + 12} Z`} />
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
            [160, 30, 10],
            [172, 18, 11],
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
        <g transform="translate(120 100) scale(1.2) translate(-120 -100)">
        <FrontHead skin={skin} skinFill={`url(#${rawId}-skin)`} hair={hair} hairPath={hairPath} face={person.face} iris={iris} lip={lip} person={person} />
        </g>
      ) : null}
      {view === "back" ? (
        <g transform="translate(120 100) scale(1.2) translate(-120 -100)">
          <BackHead skin={skin} hair={hair} hairPath={hairPath} curls={person.hair === "curls"} />
        </g>
      ) : null}
      {view === "side" ? (
        <g transform="translate(120 100) scale(1.2) translate(-120 -100)">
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
      <ellipse cx={90} cy={118} rx={13} ry={8} fill="#e07078" opacity={0.32} />
      <ellipse cx={150} cy={118} rx={13} ry={8} fill="#e07078" opacity={0.32} />
      {brow(99, 72, tone.brow)}
      {brow(141, 72, tone.brow, true)}
      {eye(99, 96, iris, tone.lid)}
      {eye(141, 96, iris, tone.lid, true)}
      <path fill={tone.nose} d="M 120 112 C 116 118 115 122 118 124 C 122 126 125 122 120 112 Z" />
      <ellipse cx={116} cy={124} rx={1.8} ry={1.2} fill={tone.nostril} />
      <ellipse cx={124} cy={124} rx={1.8} ry={1.2} fill={tone.nostril} />
      {beardFront(person, hair)}
      <path d="M 106 134 Q 120 146 134 134" fill="none" stroke={lip} strokeWidth={3.4} strokeLinecap="round" />
      <path fill={lip} d="M 110 134 Q 120 142 130 134 Q 120 138 110 134 Z" />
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
  const clip = useId().replace(/:/g, "");
  return (
    <g>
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
      <path fill={skin} d="M 108 140 C 96 148 100 160 106 174 C 112 190 126 204 142 202 L 154 198 C 164 184 158 160 146 150 C 132 142 118 140 108 140 Z" />
      <path fill={skin} d="M 112 142 C 98 150 96 164 106 174 C 116 166 126 156 128 148 C 122 144 116 142 112 142 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
      {person.hair === "curls" && hairPath ? (
        <>
          <clipPath id={clip}>
            <path d={hairPath} />
          </clipPath>
          <g clipPath={`url(#${clip})`} fill="none" stroke={lift(hair, 0.28)} strokeWidth={2} strokeLinecap="round" opacity={0.45}>
            <path d="M 170 32 Q 186 26 198 38" />
            <path d="M 176 60 Q 194 56 204 72" />
            <path d="M 172 88 Q 190 86 202 100" />
            <path d="M 166 112 Q 182 110 194 124" />
          </g>
        </>
      ) : null}
      <path fill={skin} d="M 126 72 C 142 74 148 92 138 108 C 130 114 120 102 122 86 C 122 76 124 72 126 72 Z" />
      <path fill={skinShade} d="M 130 84 C 136 90 136 102 130 104 C 126 96 126 86 130 84 Z" />
      <path d="M 100 70 Q 110 64 120 72" fill="none" stroke={tone.brow} strokeWidth={2} strokeLinecap="round" />
      <ellipse cx={108} cy={84} rx={10} ry={9} fill="#fff" />
      <ellipse cx={106} cy={85} rx={5.4} ry={5.4} fill={iris} />
      <ellipse cx={106} cy={85.4} rx={2.4} ry={2.4} fill="#1c140f" />
      <ellipse cx={103} cy={82} rx={1.8} ry={1.8} fill="#fff" />
      <path d="M 98 80 Q 108 74 118 81" fill="none" stroke={tone.lid} strokeWidth={1.8} strokeLinecap="round" />
      <path fill={tone.nose} d="M 94 92 C 90 98 94 106 102 102 C 100 96 98 92 94 92 Z" />
      <path d="M 102 116 Q 110 122 116 114" fill="none" stroke={tone.lip} strokeWidth={2.6} strokeLinecap="round" />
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
          <circle cx={106} cy={84} r={9} />
          <path d="M 115 84 L 134 90" strokeWidth={1.8} />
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
  const ankle = boot ? 518 : 558;
  return (
    <g>
      <g transform="translate(0 350) scale(1 0.78) translate(0 -350)">
        <path fill={shade(trouser, 0.06)} d="M 108 348 C 92 440 96 540 112 636 L 158 634 C 172 520 164 420 150 348 Z" />
        <path fill={shade(trouser, 0.16)} opacity={0.35} d="M 140 352 C 156 450 160 540 150 632 L 132 634 L 128 352 Z" />
        {look.sock ? <path fill={look.sock.color} d="M 116 598 L 152 596 L 150 634 L 118 636 Z" /> : null}
      </g>
      <path fill={shade(shoe, 0.4)} d={`M 68 ${ankle + 46} C 64 ${ankle + 58} 88 ${ankle + 64} 154 ${ankle + 56} L 160 ${ankle + 46} L 78 ${ankle + 50} Z`} />
      <path
        fill={shoe}
        d={`M 146 ${ankle + 2} C 118 ${ankle + 8} 92 ${ankle + 22} 76 ${ankle + 42} C 72 ${ankle + 50} 88 ${ankle + 52} 112 ${ankle + 46} L 152 ${ankle + 42} C 164 ${ankle + 32} 162 ${ankle + 10} 146 ${ankle + 2} Z`}
      />
      <path d={`M 86 ${ankle + 34} Q 112 ${ankle + 26} 140 ${ankle + 32}`} fill="none" stroke={shade(shoe, 0.28)} strokeWidth={1.6} />
      <path
        fill={cloth}
        d="M 124 198 C 104 210 96 248 106 292 C 112 330 116 352 128 372 L 170 376 C 190 340 198 270 184 226 C 174 198 152 188 136 196 Z"
      />
      <path fill={lift(cloth, 0.16)} opacity={0.38} d="M 116 230 C 108 270 112 320 122 360 L 138 358 C 128 310 124 260 130 220 Z" />
      <path fill={shade(cloth, 0.12)} opacity={0.4} d="M 158 214 C 176 250 180 320 166 372 L 150 370 C 162 310 158 250 146 208 Z" />
      <path d="M 132 248 Q 126 310 134 358" fill="none" stroke={shade(cloth, 0.2)} strokeWidth={3} strokeLinecap="round" opacity={0.35} />
      <path fill={cloth} d="M 160 228 C 174 220 188 234 184 258 C 180 282 170 304 158 318 L 144 312 C 154 286 152 258 148 240 C 150 232 154 228 160 228 Z" />
      <path fill={shade(cloth, 0.22)} d="M 120 202 C 128 216 150 218 162 206 L 154 198 C 142 208 128 206 120 202 Z" />
      <path
        fill={skin}
        d="M 148 308 C 140 348 138 388 144 418 C 140 434 148 454 160 458 C 172 460 178 444 172 428 C 180 396 182 348 168 310 Z"
      />
      <path fill={skin} d="M 162 396 C 176 400 184 416 174 428 C 164 432 154 418 158 406 Z" />
      <path d="M 144 312 L 168 316" stroke={shade(cloth, 0.4)} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M 152 436 Q 160 448 168 438" fill="none" stroke={shade(skin, 0.3)} strokeWidth={1.2} strokeLinecap="round" />
      {open ? (
        <g data-open-item={open}>
          <path fill={top} d="M 108 188 C 96 210 94 280 102 360 L 120 362 L 126 206 Z" />
          <path fill={top} d="M 148 184 C 160 210 164 280 156 360 L 138 362 L 134 200 Z" />
        </g>
      ) : null}
    </g>
  );
}
