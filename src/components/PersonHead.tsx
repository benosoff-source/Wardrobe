import { blendHex, eyeHex, hairHex, skinHex, type FaceId, type Person } from "../logic/person";

/** Round head. Other faces vary the box; hats cover this crown. */
export const HEAD = { cx: 100, cy: 60, r: 27 };

type Box = { cx: number; cy: number; rx: number; ry: number };

function boxFor(face: FaceId): Box {
  if (face === "oval") return { cx: 100, cy: 62, rx: 23, ry: 31 };
  if (face === "square") return { cx: 100, cy: 61, rx: 26, ry: 28 };
  return { cx: HEAD.cx, cy: HEAD.cy, rx: HEAD.r, ry: HEAD.r };
}

type Metrics = Box & {
  eyeY: number;
  eyeDx: number;
  eyeRx: number;
  eyeRy: number;
  noseY: number;
  mouthY: number;
  mouthW: number;
};

function metrics(face: FaceId): Metrics {
  const box = boxFor(face);
  return {
    ...box,
    eyeY: box.cy - box.ry * 0.06,
    eyeDx: box.rx * 0.4,
    eyeRx: box.rx * 0.2,
    eyeRy: box.ry * 0.14,
    noseY: box.cy + box.ry * 0.2,
    mouthY: box.cy + box.ry * 0.42,
    mouthW: box.rx * 0.46,
  };
}

export function PersonHead({ person }: { person: Person }) {
  const skin = skinHex(person.skin);
  const hair = hairHex(person.hairColour);
  const edge = blendHex(skin, "#1b1915", 0.22);
  const shadow = blendHex(skin, "#1b1915", 0.35);
  const lip = blendHex(skin, "#8a3d45", 0.55);
  const brow = person.hair === "none" ? blendHex(skin, "#1b1915", 0.62) : hair;
  const stubble = blendHex(skin, hair, 0.42);
  const m = metrics(person.face);

  return (
    <g data-head={person.face}>
      {person.hair !== "none" ? <HairBack style={person.hair} color={hair} m={m} /> : null}
      <Ears skin={skin} edge={edge} m={m} />
      <HeadShape face={person.face} fill={skin} edge={edge} m={m} />
      {person.beard === "stubble" ? <Beard color={stubble} full={false} m={m} /> : null}
      {person.beard === "short" || person.beard === "full" ? <Beard color={hair} full={person.beard === "full"} m={m} /> : null}
      <Eyes m={m} iris={eyeHex(person.eyes)} lid={shadow} />
      <Brows m={m} color={brow} />
      <Nose m={m} color={shadow} />
      <Mouth m={m} color={lip} line={blendHex(lip, "#1b1915", 0.35)} />
      {person.beard === "moustache" || person.beard === "short" || person.beard === "full" ? <Moustache color={hair} m={m} /> : null}
      {person.hair !== "none" ? <HairFront style={person.hair} color={hair} m={m} /> : null}
      {person.glasses !== "none" ? <Glasses kind={person.glasses} m={m} /> : null}
    </g>
  );
}

function HeadShape({ face, fill, edge, m }: { face: FaceId; fill: string; edge: string; m: Metrics }) {
  if (face === "oval") {
    return <ellipse cx={m.cx} cy={m.cy} rx={m.rx} ry={m.ry} fill={fill} stroke={edge} strokeWidth="0.8" />;
  }
  if (face === "square") {
    const { cx, cy, rx, ry } = m;
    return (
      <path
        d={[
          `M ${cx - rx} ${cy - ry * 0.15}`,
          `C ${cx - rx} ${cy - ry} ${cx - rx * 0.55} ${cy - ry - 1} ${cx} ${cy - ry - 1}`,
          `C ${cx + rx * 0.55} ${cy - ry - 1} ${cx + rx} ${cy - ry} ${cx + rx} ${cy - ry * 0.15}`,
          `L ${cx + rx} ${cy + ry * 0.42}`,
          `C ${cx + rx} ${cy + ry} ${cx + rx * 0.45} ${cy + ry + 1} ${cx} ${cy + ry + 1}`,
          `C ${cx - rx * 0.45} ${cy + ry + 1} ${cx - rx} ${cy + ry} ${cx - rx} ${cy + ry * 0.42}`,
          "Z",
        ].join(" ")}
        fill={fill}
        stroke={edge}
        strokeWidth="0.8"
      />
    );
  }
  return <circle cx={m.cx} cy={m.cy} r={m.rx} fill={fill} stroke={edge} strokeWidth="0.8" />;
}

function Ears({ skin, edge, m }: { skin: string; edge: string; m: Metrics }) {
  const ear = (cx: number, flip: boolean) => {
    const dir = flip ? -1 : 1;
    return (
      <g key={cx}>
        <ellipse cx={cx} cy={m.cy + 2} rx="4.2" ry="6.4" fill={skin} stroke={edge} strokeWidth="0.7" />
        <path
          d={`M ${cx + dir * 0.4} ${m.cy - 2} C ${cx + dir * 2.4} ${m.cy + 1} ${cx + dir * 2.2} ${m.cy + 5} ${cx + dir * 0.2} ${m.cy + 6}`}
          fill="none"
          stroke={edge}
          strokeWidth="0.7"
        />
      </g>
    );
  };
  return (
    <g>
      {ear(m.cx - m.rx - 1.2, false)}
      {ear(m.cx + m.rx + 1.2, true)}
    </g>
  );
}

function Eyes({ m, iris, lid }: { m: Metrics; iris: string; lid: string }) {
  const eye = (cx: number) => (
    <g key={cx}>
      <path
        d={`M ${cx - m.eyeRx} ${m.eyeY} Q ${cx} ${m.eyeY - m.eyeRy * 1.35} ${cx + m.eyeRx} ${m.eyeY} Q ${cx} ${m.eyeY + m.eyeRy * 1.15} ${cx - m.eyeRx} ${m.eyeY} Z`}
        fill="#fffdf8"
        stroke={lid}
        strokeWidth="0.6"
      />
      <circle cx={cx} cy={m.eyeY + 0.3} r={m.eyeRx * 0.58} fill={iris} />
      <circle cx={cx} cy={m.eyeY + 0.45} r={m.eyeRx * 0.3} fill="#141414" />
      <circle cx={cx - m.eyeRx * 0.22} cy={m.eyeY - m.eyeRy * 0.15} r={m.eyeRx * 0.16} fill="#ffffff" />
    </g>
  );
  return (
    <g>
      {eye(m.cx - m.eyeDx)}
      {eye(m.cx + m.eyeDx)}
    </g>
  );
}

function Brows({ m, color }: { m: Metrics; color: string }) {
  const brow = (cx: number, flip: boolean) => {
    const a = flip ? 1 : -1;
    const y = m.eyeY - m.eyeRy - 3.2;
    return (
      <path
        key={cx}
        d={`M ${cx - a * m.eyeRx} ${y + 1.1} Q ${cx} ${y - 1.8} ${cx + a * m.eyeRx} ${y + 0.2}`}
        fill="none"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    );
  };
  return (
    <g>
      {brow(m.cx - m.eyeDx, false)}
      {brow(m.cx + m.eyeDx, true)}
    </g>
  );
}

function Nose({ m, color }: { m: Metrics; color: string }) {
  return (
    <g>
      <path
        d={`M ${m.cx} ${m.eyeY + m.eyeRy + 1} Q ${m.cx + 1.4} ${m.noseY} ${m.cx} ${m.noseY + 2.2}`}
        fill="none"
        stroke={color}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <ellipse cx={m.cx - 2.5} cy={m.noseY + 2.4} rx="1.5" ry="1.05" fill={color} />
      <ellipse cx={m.cx + 2.5} cy={m.noseY + 2.4} rx="1.5" ry="1.05" fill={color} />
    </g>
  );
}

function Mouth({ m, color, line }: { m: Metrics; color: string; line: string }) {
  const y = m.mouthY;
  const w = m.mouthW;
  return (
    <g>
      <path
        d={`M ${m.cx - w} ${y} Q ${m.cx - w * 0.45} ${y - 1.6} ${m.cx} ${y - 0.7} Q ${m.cx + w * 0.45} ${y - 1.6} ${m.cx + w} ${y} Q ${m.cx} ${y + 5.2} ${m.cx - w} ${y} Z`}
        fill={color}
      />
      <path
        d={`M ${m.cx - w * 0.82} ${y + 0.2} Q ${m.cx} ${y + 1.5} ${m.cx + w * 0.82} ${y + 0.2}`}
        fill="none"
        stroke={line}
        strokeWidth="0.7"
        strokeLinecap="round"
      />
    </g>
  );
}

function HairBack({ style, color, m }: { style: Person["hair"]; color: string; m: Metrics }) {
  if (style === "none") return null;
  const top = m.cy - m.ry - 10;
  const side = m.rx + 9;
  if (style === "long") {
    return (
      <path
        d={`M ${m.cx - side} ${m.cy} C ${m.cx - side - 4} ${m.cy + 20} ${m.cx - side + 2} ${m.cy + m.ry + 28} ${m.cx - m.rx} ${m.cy + m.ry + 36} L ${m.cx + m.rx} ${m.cy + m.ry + 36} C ${m.cx + side - 2} ${m.cy + m.ry + 28} ${m.cx + side + 4} ${m.cy + 20} ${m.cx + side} ${m.cy} C ${m.cx + side} ${top} ${m.cx - side} ${top} ${m.cx - side} ${m.cy} Z`}
        fill={color}
      />
    );
  }
  if (style === "curls") {
    const left = m.cx - m.rx - 6;
    const right = m.cx + m.rx + 6;
    const crown = m.cy - m.ry - 8;
    return (
      <path
        d={[
          `M ${left} ${m.cy}`,
          `Q ${left - 2} ${m.cy - 16} ${left + 8} ${crown + 16}`,
          `Q ${m.cx - 16} ${crown - 2} ${m.cx - 6} ${crown + 4}`,
          `Q ${m.cx} ${crown - 8} ${m.cx + 6} ${crown + 4}`,
          `Q ${m.cx + 16} ${crown - 2} ${right - 8} ${crown + 16}`,
          `Q ${right + 2} ${m.cy - 16} ${right} ${m.cy}`,
          `Q ${m.cx} ${m.cy - m.ry * 0.2} ${left} ${m.cy}`,
          "Z",
        ].join(" ")}
        fill={color}
      />
    );
  }
  const right = style === "side" ? side + 4 : side;
  const left = style === "quiff" ? side - 1 : side;
  const crown = style === "quiff" ? top - 8 : top;
  return (
    <path
      d={`M ${m.cx - left} ${m.cy - 4} C ${m.cx - left - 2} ${crown + 8} ${m.cx - m.rx * 0.2} ${crown} ${m.cx + (style === "side" ? 6 : 0)} ${crown + (style === "quiff" ? 2 : 6)} C ${m.cx + right} ${crown} ${m.cx + right + 2} ${m.cy - m.ry} ${m.cx + right - 2} ${m.cy + 2} C ${m.cx + m.rx} ${m.cy - m.ry * 0.2} ${m.cx - m.rx} ${m.cy - m.ry * 0.2} ${m.cx - left} ${m.cy - 4} Z`}
      fill={color}
    />
  );
}

function HairFront({ style, color, m }: { style: Person["hair"]; color: string; m: Metrics }) {
  if (style === "none") return null;
  const y = m.cy - m.ry * 0.55;
  if (style === "long") {
    return (
      <g>
        <path
          d={`M ${m.cx - m.rx + 2} ${y - 2} Q ${m.cx} ${y - 8} ${m.cx + m.rx - 2} ${y - 2} Q ${m.cx + m.rx * 0.4} ${y + 6} ${m.cx} ${y + 3} Q ${m.cx - m.rx * 0.4} ${y + 6} ${m.cx - m.rx + 2} ${y - 2} Z`}
          fill={color}
        />
        <path d={`M ${m.cx - m.rx - 1} ${m.cy - 6} C ${m.cx - m.rx - 6} ${m.cy + 16} ${m.cx - m.rx - 2} ${m.cy + m.ry + 8} ${m.cx - m.rx + 4} ${m.cy + m.ry + 18} L ${m.cx - m.rx + 10} ${m.cy + m.ry + 8} C ${m.cx - m.rx + 2} ${m.cy + 8} ${m.cx - m.rx + 4} ${m.cy - 4} ${m.cx - m.rx + 2} ${m.cy - 10} Z`} fill={color} />
        <path d={`M ${m.cx + m.rx + 1} ${m.cy - 6} C ${m.cx + m.rx + 6} ${m.cy + 16} ${m.cx + m.rx + 2} ${m.cy + m.ry + 8} ${m.cx + m.rx - 4} ${m.cy + m.ry + 18} L ${m.cx + m.rx - 10} ${m.cy + m.ry + 8} C ${m.cx + m.rx - 2} ${m.cy + 8} ${m.cx + m.rx - 4} ${m.cy - 4} ${m.cx + m.rx - 2} ${m.cy - 10} Z`} fill={color} />
      </g>
    );
  }
  if (style === "side") {
    return (
      <path
        d={`M ${m.cx - m.rx + 4} ${y + 2} Q ${m.cx - 4} ${y - 6} ${m.cx + m.rx - 2} ${y + 6} Q ${m.cx + 4} ${y + 8} ${m.cx - 6} ${y + 7} Q ${m.cx - m.rx} ${y + 6} ${m.cx - m.rx + 4} ${y + 2} Z`}
        fill={color}
      />
    );
  }
  if (style === "quiff") {
    return (
      <path
        d={`M ${m.cx - m.rx + 6} ${y + 4} C ${m.cx - 4} ${y - 16} ${m.cx + m.rx} ${y - 18} ${m.cx + m.rx - 2} ${y + 2} Q ${m.cx} ${y + 8} ${m.cx - m.rx + 6} ${y + 4} Z`}
        fill={color}
      />
    );
  }
  return (
    <path
      d={`M ${m.cx - m.rx + 3} ${y} Q ${m.cx} ${y - 7} ${m.cx + m.rx - 3} ${y} Q ${m.cx + m.rx * 0.35} ${y + 6} ${m.cx} ${y + 4} Q ${m.cx - m.rx * 0.35} ${y + 6} ${m.cx - m.rx + 3} ${y} Z`}
      fill={color}
    />
  );
}

function Beard({ color, full, m }: { color: string; full: boolean; m: Metrics }) {
  const drop = full ? 16 : 8;
  const y = m.cy + m.ry * 0.35;
  return (
    <path
      d={`M ${m.cx - m.rx + 2} ${y - 6} C ${m.cx - m.rx - 1} ${y + 8} ${m.cx - m.rx * 0.4} ${m.cy + m.ry + drop} ${m.cx} ${m.cy + m.ry + drop + 1} C ${m.cx + m.rx * 0.4} ${m.cy + m.ry + drop} ${m.cx + m.rx + 1} ${y + 8} ${m.cx + m.rx - 2} ${y - 6} C ${m.cx + m.rx * 0.45} ${m.mouthY + 3} ${m.cx - m.rx * 0.45} ${m.mouthY + 3} ${m.cx - m.rx + 2} ${y - 6} Z`}
      fill={color}
    />
  );
}

function Moustache({ color, m }: { color: string; m: Metrics }) {
  const y = m.mouthY - 3.2;
  return (
    <path
      d={`M ${m.cx - m.mouthW * 0.95} ${y} Q ${m.cx - m.mouthW * 0.4} ${y + 3.4} ${m.cx} ${y + 0.6} Q ${m.cx + m.mouthW * 0.4} ${y + 3.4} ${m.cx + m.mouthW * 0.95} ${y} Q ${m.cx} ${y + 2.2} ${m.cx - m.mouthW * 0.95} ${y} Z`}
      fill={color}
    />
  );
}

function Glasses({ kind, m }: { kind: Exclude<Person["glasses"], "none">; m: Metrics }) {
  const ink = "#241c16";
  const y = m.eyeY;
  const left = m.cx - m.eyeDx;
  const right = m.cx + m.eyeDx;
  if (kind === "round") {
    const r = m.eyeRx + 2.4;
    return (
      <g fill="none" stroke={ink} strokeWidth="1.45">
        <circle cx={left} cy={y} r={r} />
        <circle cx={right} cy={y} r={r} />
        <path d={`M ${left + r} ${y} H ${right - r}`} />
        <path d={`M ${left - r} ${y} H ${m.cx - m.rx - 2} M ${right + r} ${y} H ${m.cx + m.rx + 2}`} strokeWidth="1.05" />
      </g>
    );
  }
  const w = m.eyeRx * 2 + 3.5;
  const h = m.eyeRy * 2 + 3.2;
  return (
    <g fill="none" stroke={ink} strokeWidth="1.45">
      <rect x={left - w / 2} y={y - h / 2} width={w} height={h} rx="1.6" />
      <rect x={right - w / 2} y={y - h / 2} width={w} height={h} rx="1.6" />
      <path d={`M ${left + w / 2} ${y} H ${right - w / 2}`} />
      <path d={`M ${left - w / 2} ${y} H ${m.cx - m.rx - 2} M ${right + w / 2} ${y} H ${m.cx + m.rx + 2}`} strokeWidth="1.05" />
    </g>
  );
}
