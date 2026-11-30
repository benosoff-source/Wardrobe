type Wedge = { key: string; fill: string; label: string; ink: string };

const NEUTRALS: Wedge[] = [
  { key: "white", fill: "#FFFFFF", label: "White", ink: "#1b1915" },
  { key: "cream", fill: "#EFE6D2", label: "Cream", ink: "#1b1915" },
  { key: "oatmeal", fill: "#D8C7A3", label: "Oatmeal", ink: "#1b1915" },
  { key: "brown", fill: "#6B4A32", label: "Brown", ink: "#ffffff" },
  { key: "olive", fill: "#6B6B3A", label: "Olive", ink: "#ffffff" },
  { key: "grey", fill: "#8A8A8A", label: "Grey", ink: "#1b1915" },
  { key: "navy", fill: "#1F2A44", label: "Navy", ink: "#ffffff" },
  { key: "black", fill: "#111111", label: "Black", ink: "#ffffff" },
];

const POPS: Wedge[] = [
  { key: "yellow", fill: "#E3C44B", label: "Yellow", ink: "#1b1915" },
  { key: "orange", fill: "#D2691E", label: "Orange", ink: "#1b1915" },
  { key: "rust", fill: "#B85C38", label: "Rust", ink: "#ffffff" },
  { key: "green", fill: "#2F4F2F", label: "Green", ink: "#ffffff" },
  { key: "teal", fill: "#1F7A7A", label: "Teal", ink: "#ffffff" },
];

function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0);
  const [x1, y1] = p(r1, a1);
  const [x2, y2] = p(r0, a1);
  const [x3, y3] = p(r0, a0);
  return `M ${x0} ${y0} A ${r1} ${r1} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z`;
}

function ring(items: Wedge[], cx: number, cy: number, r0: number, r1: number) {
  const step = (Math.PI * 2) / items.length;
  const start = -Math.PI / 2;
  return items.map((item, i) => {
    const a0 = start + i * step;
    const a1 = a0 + step;
    const mid = (a0 + a1) / 2;
    const lr = (r0 + r1) / 2;
    return (
      <g key={item.key}>
        <path d={arcPath(cx, cy, r0, r1, a0, a1)} fill={item.fill} stroke="#6d675e" strokeWidth={1} />
        <text
          x={cx + Math.cos(mid) * lr}
          y={cy + Math.sin(mid) * lr + 4}
          textAnchor="middle"
          fontFamily="Outfit Variable, Outfit, sans-serif"
          fontSize={items.length > 6 ? 11 : 13}
          fontWeight={600}
          fill={item.ink}
        >
          {item.label}
        </text>
      </g>
    );
  });
}

export function ColourWheel({ theme }: { theme: "light" | "dark" }) {
  const cx = 200;
  const cy = 200;
  const ground = theme === "dark" ? "#1b212b" : "#f7f3ea";
  const ink = theme === "dark" ? "#f4efe6" : "#1b2433";
  return (
    <div className="wheel-wrap">
      <svg
        viewBox="0 0 400 400"
        role="img"
        aria-label="Colour wheel. Neutrals on the inner ring, one pop on the outer ring."
        style={{ colorScheme: "only light", forcedColorAdjust: "none", filter: "none" }}
      >
        {ring(POPS, cx, cy, 132, 188)}
        {ring(NEUTRALS, cx, cy, 68, 124)}
        <circle cx={cx} cy={cy} r={58} fill={ground} stroke="#6d675e" />
        <text x={cx} y={cy - 6} textAnchor="middle" fontFamily="Bodoni Moda Variable, Georgia, serif" fontSize={16} fontWeight={500} fill={ink}>
          Neutrals
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fontFamily="Bodoni Moda Variable, Georgia, serif" fontSize={16} fontStyle="italic" fontWeight={500} fill={ink}>
          then one pop
        </text>
      </svg>
    </div>
  );
}
