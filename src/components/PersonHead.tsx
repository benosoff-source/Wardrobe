import { blendHex, eyeHex, hairHex, skinHex, type Person } from "../logic/person";

/** Head sits at y 72, radius 16, in the figure's translated space. */
export function PersonHead({ person }: { person: Person }) {
  const skin = skinHex(person.skin);
  const hair = hairHex(person.hairColour);
  const edge = blendHex(skin, "#1b1915", 0.28);
  const lip = blendHex(skin, "#7a3030", 0.4);
  const brow = person.hair === "none" ? blendHex(skin, "#1b1915", 0.55) : hair;
  const stubble = blendHex(skin, hair, 0.45);
  const eyeY = person.face === "oval" ? 72 : 70;
  const mouthY = person.face === "oval" ? 81 : 79.2;

  return (
    <g data-head={person.face}>
      <Ears skin={skin} edge={edge} />
      {person.hair === "long" ? <LongLocks color={hair} /> : null}
      <HeadShape face={person.face} fill={skin} edge={edge} />
      {person.beard === "stubble" ? <Beard color={stubble} full={false} /> : null}
      {person.beard === "short" || person.beard === "full" ? <Beard color={hair} full={person.beard === "full"} /> : null}
      {person.beard === "moustache" || person.beard === "short" || person.beard === "full" ? <Moustache color={hair} /> : null}
      <Eyes y={eyeY} iris={eyeHex(person.eyes)} />
      <Brows y={eyeY} color={brow} />
      <path
        d={`M 94.5 ${mouthY} Q 100 ${mouthY + 3.6} 105.5 ${mouthY}`}
        fill="none"
        stroke={lip}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {person.hair !== "none" && person.hair !== "long" ? <HairStyle style={person.hair} color={hair} /> : null}
      {person.hair === "long" ? <HairStyle style="crop" color={hair} /> : null}
      {person.glasses !== "none" ? <Glasses kind={person.glasses} y={eyeY} /> : null}
    </g>
  );
}

function Ears({ skin, edge }: { skin: string; edge: string }) {
  return (
    <g>
      <ellipse cx="82" cy="73" rx="3.2" ry="4.4" fill={skin} stroke={edge} strokeWidth="0.6" />
      <ellipse cx="118" cy="73" rx="3.2" ry="4.4" fill={skin} stroke={edge} strokeWidth="0.6" />
    </g>
  );
}

function HeadShape({ face, fill, edge }: { face: Person["face"]; fill: string; edge: string }) {
  if (face === "oval") return <ellipse cx="100" cy="73" rx="14.2" ry="18" fill={fill} stroke={edge} strokeWidth="0.7" />;
  if (face === "square") return <rect x="85" y="55.5" width="30" height="33" rx="8" fill={fill} stroke={edge} strokeWidth="0.7" />;
  return <circle cx="100" cy="72" r="16" fill={fill} stroke={edge} strokeWidth="0.7" />;
}

function Eyes({ y, iris }: { y: number; iris: string }) {
  const eye = (cx: number) => (
    <g key={cx}>
      <ellipse cx={cx} cy={y} rx="2.4" ry="2.6" fill="#fffdf8" />
      <circle cx={cx} cy={y + 0.15} r="1.35" fill={iris} />
      <circle cx={cx + 0.15} cy={y + 0.15} r="0.62" fill="#161616" />
    </g>
  );
  return (
    <g>
      {eye(93.6)}
      {eye(106.4)}
    </g>
  );
}

function Brows({ y, color }: { y: number; color: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="1.15" strokeLinecap="round">
      <path d={`M 91 ${y - 4.1} Q 93.6 ${y - 5.5} 96.2 ${y - 3.5}`} />
      <path d={`M 103.8 ${y - 3.5} Q 106.4 ${y - 5.5} 109 ${y - 4.1}`} />
    </g>
  );
}

function HairStyle({ style, color }: { style: Exclude<Person["hair"], "none" | "long"> | "crop"; color: string }) {
  if (style === "side") {
    return <path d="M82 74 C78 48 104 38 120 58 C114 50 96 54 82 74 Z" fill={color} />;
  }
  if (style === "curls") {
    return (
      <path
        d="M78 70 C76 40 124 40 122 70 Q114 82 106 68 Q100 84 94 68 Q86 82 78 70 Z"
        fill={color}
      />
    );
  }
  if (style === "quiff") {
    return <path d="M84 72 C80 52 92 36 110 36 C124 38 124 56 116 70 C108 54 92 56 84 72 Z" fill={color} />;
  }
  return <path d="M82 70 C80 44 120 44 118 70 C110 58 90 58 82 70 Z" fill={color} />;
}

function LongLocks({ color }: { color: string }) {
  return (
    <g>
      <path d="M84 64 C78 78 76 94 82 104 C88 98 90 82 88 68 Z" fill={color} />
      <path d="M116 64 C122 78 124 94 118 104 C112 98 110 82 112 68 Z" fill={color} />
    </g>
  );
}

function Beard({ color, full }: { color: string; full: boolean }) {
  const d = full
    ? "M87 76 C84 90 90 100 100 102 C110 100 116 90 113 76 C108 84 100 86 92 84 Z"
    : "M88 76 C86 86 92 94 100 95 C108 94 114 86 112 76 C108 82 100 84 92 82 Z";
  return <path d={d} fill={color} />;
}

function Moustache({ color }: { color: string }) {
  return <path d="M93.5 75.2 Q97 78.2 100 75.4 Q103 78.2 106.5 75.2 Q103 76.4 100 76.2 Q97 76.4 93.5 75.2 Z" fill={color} />;
}

function Glasses({ kind, y }: { kind: Exclude<Person["glasses"], "none">; y: number }) {
  const ink = "#241c16";
  if (kind === "round") {
    return (
      <g fill="none" stroke={ink} strokeWidth="1.35">
        <circle cx="93.6" cy={y} r="5.1" />
        <circle cx="106.4" cy={y} r="5.1" />
        <path d={`M98.6 ${y} H101.4`} />
        <path d={`M88.5 ${y} H83 M111.5 ${y} H117`} strokeWidth="1" />
      </g>
    );
  }
  return (
    <g fill="none" stroke={ink} strokeWidth="1.35">
      <rect x="87.2" y={y - 4.2} width="12.2" height="8.4" rx="1.4" />
      <rect x="100.6" y={y - 4.2} width="12.2" height="8.4" rx="1.4" />
      <path d={`M99.4 ${y} H100.6`} />
      <path d={`M 87.2 ${y} H 83 M 112.8 ${y} H 117`} strokeWidth="1" />
    </g>
  );
}
