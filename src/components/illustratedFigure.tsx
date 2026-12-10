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

function hairFront(style: HairId): string {
  if (style === "none") return "";
  if (style === "long") {
    return "M 120 18 C 74 14 52 46 54 82 C 50 140 58 210 70 250 L 90 246 C 82 190 86 130 96 96 C 108 58 132 58 144 96 C 154 130 158 190 150 246 L 170 250 C 182 210 190 140 186 82 C 188 46 166 14 120 18 Z";
  }
  if (style === "curls") {
    return "M 120 16 C 86 8 58 28 48 58 C 38 88 46 118 64 136 C 78 150 92 140 100 124 C 92 96 104 64 120 52 C 136 64 148 96 140 124 C 148 140 162 150 176 136 C 194 118 202 88 192 58 C 182 28 154 8 120 16 Z";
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
    return "M 112 26 C 148 4 196 30 198 74 C 200 118 178 150 150 160 C 170 118 164 72 140 50 C 124 36 108 42 112 26 Z";
  }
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
  if (style === "curls") {
    return "M 120 20 C 82 12 52 36 44 70 C 36 104 50 136 74 150 C 92 132 104 116 120 112 C 136 116 148 132 166 150 C 190 136 204 104 196 70 C 188 36 158 12 120 20 Z";
  }
  if (style === "long") {
    return "M 120 24 C 76 20 54 52 56 90 C 52 160 62 230 74 268 L 94 262 C 86 200 90 140 100 102 C 110 74 130 74 140 102 C 150 140 154 200 146 262 L 166 268 C 178 230 188 160 184 90 C 186 52 164 20 120 24 Z";
  }
  return "M 120 26 C 82 22 58 50 58 84 C 58 122 78 140 96 128 C 108 86 132 86 144 128 C 162 140 182 122 182 84 C 182 50 158 22 120 26 Z";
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

function limb(side: number, skin: string, cloth: string, inset: number) {
  const outer = side < 0 ? 34 + inset : 206 - inset;
  const pit = side < 0 ? 78 + inset : 162 - inset;
  const cuffOut = side < 0 ? 48 + inset : 192 - inset;
  const cuffIn = side < 0 ? 70 + inset : 170 - inset;
  const tip = side < 0 ? 58 + inset : 182 - inset;
  const thumb = side < 0 ? 14 : -14;
  return (
    <g>
      <path
        fill={skin}
        d={`M ${cuffOut} 248
          L ${cuffOut - (side < 0 ? 2 : -2)} 404
          C ${cuffOut - 6} 430 ${cuffOut} 456 ${tip} 470
          C ${tip + thumb} 480 ${cuffIn + thumb * 0.2} 466 ${cuffIn} 448
          C ${cuffIn + thumb} 430 ${cuffIn + (side < 0 ? 6 : -6)} 414 ${cuffIn} 400
          L ${cuffIn} 248 Z`}
      />
      <path
        fill={cloth}
        d={`M ${outer} 186
          L ${cuffOut} 252
          L ${cuffIn} 248
          L ${pit} 190 Z`}
      />
      <path d={`M ${cuffOut} 250 L ${cuffIn} 246`} stroke={shade(cloth, 0.35)} strokeWidth={2} strokeLinecap="round" />
      <g fill="none" stroke={shade(skin, 0.35)} strokeWidth={1.2} strokeLinecap="round">
        <path d={`M ${tip - 7} 454 L ${tip - 8} 468`} />
        <path d={`M ${tip} 452 L ${tip - 1} 472`} />
        <path d={`M ${tip + 7} 454 L ${tip + 6} 466`} />
      </g>
    </g>
  );
}

function shirt(color: string, inset: number) {
  const left = 76 + inset;
  const right = 164 - inset;
  return (
    <path
      fill={color}
      d={`M ${left} 206
        Q ${left + 10} 174 106 166
        Q 120 178 134 166
        Q ${right - 10} 174 ${right} 206
        L ${right - 6} 358
        Q 120 372 ${left + 6} 358 Z`}
    />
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
  const seam = shade(color, 0.18);
  return (
    <g>
      <path fill={color} d="M 92 348 C 76 430 72 530 78 620 L 112 622 C 116 520 114 420 120 348 Z" />
      <path fill={seam} d="M 148 348 C 164 430 168 530 162 620 L 128 622 C 124 520 126 420 120 348 Z" />
      <path fill={color} d="M 148 348 C 164 430 168 530 162 620 L 128 622 C 124 520 126 420 120 348 Z" />
      <path d="M 120 360 L 118 608" stroke={seam} strokeWidth={2} opacity={0.7} />
    </g>
  );
}

function shoes(color: string, boot: boolean) {
  const top = boot ? 548 : 608;
  const sole = lift(color, 0.28);
  return (
    <g>
      <path fill={color} d={`M 68 ${top + 16} C 62 ${top + 36} 66 676 78 686 L 108 684 C 114 660 110 ${top + 20} 102 ${top} L 84 ${top} Z`} />
      <path fill={color} d={`M 172 ${top + 16} C 178 ${top + 36} 174 676 162 686 L 132 684 C 126 660 130 ${top + 20} 138 ${top} L 156 ${top} Z`} />
      <path d="M 74 678 L 108 676" stroke={sole} strokeWidth={3} strokeLinecap="round" />
      <path d="M 166 678 L 132 676" stroke={sole} strokeWidth={3} strokeLinecap="round" />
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
          {limb(-1, skin, outer ? under : topColor, inset)}
          {limb(1, skin, outer ? under : topColor, inset)}
        </>
      ) : (
        <SideBody skin={skin} look={look} under={under} top={topColor} open={outer?.id ?? ""} boot={boot} />
      )}
      {view === "front" ? (
        <FrontHead skin={skin} skinShade={skinShade} hair={hair} hairPath={hairPath} face={person.face} iris={iris} lip={lip} brow={browColor} person={person} />
      ) : null}
      {view === "back" ? <BackHead skin={skin} skinShade={skinShade} hair={hair} hairPath={hairPath} /> : null}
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
        <linearGradient id={`${rawId}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lift(skin, 0.18)} />
          <stop offset="1" stopColor={skinShade} />
        </linearGradient>
      </defs>
      <g transform={mirror ? "translate(240 0) scale(-1 1)" : undefined}>{body}</g>
    </svg>
  );
}

function FrontHead({
  skin,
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
  skinShade: string;
  hair: string;
  hairPath: string;
  face: FaceId;
  iris: string;
  lip: string;
  brow: string;
  person: Person;
}) {
  return (
    <g>
      <path fill={skin} d="M 106 150 C 104 166 108 182 114 188 L 126 188 C 132 182 136 166 134 150 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
      <path fill={skinShade} d="M 72 108 C 64 112 60 126 66 136 C 72 128 78 118 80 108 Z" />
      <path fill={skinShade} d="M 168 108 C 176 112 180 126 174 136 C 168 128 162 118 160 108 Z" />
      <path fill={skin} d={frontFace(face)} />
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

function BackHead({ skin, skinShade, hair, hairPath }: { skin: string; skinShade: string; hair: string; hairPath: string }) {
  return (
    <g>
      <path fill={skin} d="M 108 148 C 106 166 110 184 118 192 L 122 192 C 130 184 134 166 132 148 Z" />
      <path fill={skinShade} d="M 76 108 C 66 116 66 138 78 146 C 84 128 90 114 94 104 Z" />
      <path fill={skinShade} d="M 164 108 C 174 116 174 138 162 146 C 156 128 150 114 146 104 Z" />
      <path fill={skin} d="M 120 150 C 96 150 78 128 78 102 C 78 70 96 48 120 48 C 144 48 162 70 162 102 C 162 128 144 150 120 150 Z" />
      {hairPath ? <path fill={hair} d={hairPath} /> : null}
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
      <path fill={trouser} d="M 104 348 C 92 450 90 560 102 622 L 156 620 C 164 530 150 430 140 348 Z" />
      {look.sock ? <rect x={108} y={598} width={36} height={16} fill={look.sock.color} /> : null}
      <path fill={shoe} d={`M 90 ${boot ? 546 : 608} C 74 ${boot ? 590 : 646} 84 678 112 686 L 158 680 C 164 646 148 ${boot ? 558 : 616} 140 ${boot ? 546 : 608} Z`} />
      <path fill={cloth} d="M 102 168 C 94 188 100 230 108 270 L 104 356 L 164 358 L 168 250 C 174 196 160 162 136 158 C 118 168 108 166 102 168 Z" />
      <path fill={skin} d="M 150 186 L 132 250 L 118 248 L 108 400 C 106 428 112 456 126 468 C 138 458 140 430 132 404 L 146 252 L 158 248 L 168 188 Z" />
      <path d="M 118 250 L 146 254" stroke={shade(cloth, 0.35)} strokeWidth={2} strokeLinecap="round" />
      <path fill="none" stroke={shade(skin, 0.3)} strokeWidth={1.15} strokeLinecap="round" d="M 114 446 L 114 462 M 122 444 L 123 466 M 130 446 L 130 460" />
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
