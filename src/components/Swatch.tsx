import { useId } from "react";
import type { Item, Texture } from "../data/wardrobe";
import { inkFor, threadColors } from "../logic/colors";
import { GarmentSvg, garmentKind } from "./garment";

/**
 * The cloth colour is an SVG rect fill, never a CSS background.
 * iPad Safari in light theme was replacing a near-black background-color
 * with white. color-scheme: only light and forced-color-adjust: none keep
 * the fill literal in light mode, dark mode, and an installed PWA.
 * The pattern draws threads only: no second base rect, no clipPath,
 * no filter, and no invert. Labels sit in HTML over the SVG.
 */

const SWATCH_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

type Box = { x: number; y: number; w: number; h: number };

export function TexturePattern({
  id,
  color,
  texture,
  motif,
}: {
  id: string;
  color: string;
  texture: Texture;
  motif?: string;
}) {
  const { hi, lo } = threadColors(color);
  const mark = motif ?? hi;
  if (texture === "plain") return null;

  if (texture === "herringbone") {
    return (
      <pattern id={id} width="12" height="10" patternUnits="userSpaceOnUse">
        <path d="M0 4.6 L3 0.6 L6 4.6" fill="none" stroke={hi} strokeWidth="1.05" strokeLinejoin="miter" />
        <path d="M6 4.6 L9 0.6 L12 4.6" fill="none" stroke={hi} strokeWidth="1.05" strokeLinejoin="miter" />
        <path d="M0 9.4 L3 5.4 L6 9.4" fill="none" stroke={lo} strokeWidth="0.9" strokeLinejoin="miter" />
        <path d="M6 9.4 L9 5.4 L12 9.4" fill="none" stroke={lo} strokeWidth="0.9" strokeLinejoin="miter" />
      </pattern>
    );
  }
  if (texture === "cords" || texture === "rib" || texture === "fine-rib") {
    const w = texture === "fine-rib" ? 5 : texture === "rib" ? 9 : 7;
    const rib = texture === "cords" ? 0.34 : 0.22;
    return (
      <pattern id={id} width={w} height="8" patternUnits="userSpaceOnUse">
        <rect x="0" y="0" width={w * rib} height="8" fill={hi} />
        <rect x={w * rib} y="0" width={w * 0.08} height="8" fill={lo} />
      </pattern>
    );
  }
  if (texture === "denim") {
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <path d="M-2 2 L2 -2 M0 8 L8 0 M6 10 L10 6" stroke={hi} strokeWidth="1" fill="none" />
        <path d="M-2 5 L5 -2 M3 10 L12 1" stroke={lo} strokeWidth="0.55" fill="none" />
      </pattern>
    );
  }
  if (texture === "knit") {
    return (
      <pattern id={id} width="12" height="8" patternUnits="userSpaceOnUse">
        <path d="M0 3 C2 1 4 1 6 3 C8 5 10 5 12 3" fill="none" stroke={hi} strokeWidth="1.15" />
        <path d="M0 7 C2 5 4 5 6 7 C8 9 10 9 12 7" fill="none" stroke={lo} strokeWidth="1" />
      </pattern>
    );
  }
  if (texture === "fleece" || texture === "suede" || texture === "sheepskin") {
    const radius = texture === "sheepskin" ? 1.15 : texture === "fleece" ? 0.75 : 0.5;
    const dots: Array<[number, number]> = [
      [2, 3], [5, 8], [9, 2], [14, 11], [3, 15], [11, 16], [17, 5], [8, 12], [16, 14], [6, 5],
      [13, 7], [1, 10], [18, 17], [7, 18], [12, 1], [4, 12], [15, 8], [10, 6], [19, 12], [0, 7],
    ];
    return (
      <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
        {dots.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={radius} fill={i % 3 === 0 ? lo : hi} />
        ))}
      </pattern>
    );
  }
  if (texture === "wax" || texture === "sheen") {
    return (
      <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M-8 30 L30 -8" stroke={hi} strokeWidth={texture === "wax" ? 10 : 7} fill="none" />
        <path d="M4 44 L44 4" stroke={lo} strokeWidth="4" fill="none" />
      </pattern>
    );
  }
  if (texture === "leather") {
    return (
      <pattern id={id} width="14" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 3 Q3 2 7 3.2 Q11 4.2 14 3" fill="none" stroke={lo} strokeWidth="0.6" />
        <path d="M0 8 Q4 7 8 8.2 Q11 8.8 14 8" fill="none" stroke={hi} strokeWidth="0.55" />
        <circle cx="3" cy="5" r="0.45" fill={hi} />
        <circle cx="10" cy="9" r="0.4" fill={lo} />
      </pattern>
    );
  }
  if (texture === "weave") {
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <path d="M0 4 H8 M4 0 V8" stroke={hi} strokeWidth="0.7" fill="none" />
        <path d="M0 0 H8 M0 8 H8 M0 0 V8 M8 0 V8" stroke={lo} strokeWidth="0.4" fill="none" />
        {motif ? <circle cx="2" cy="6" r="0.45" fill={mark} /> : null}
      </pattern>
    );
  }
  if (texture === "jersey") {
    return (
      <pattern id={id} width="10" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 3 H10" stroke={lo} strokeWidth="0.45" fill="none" />
      </pattern>
    );
  }
  if (texture === "triangles") {
    return (
      <pattern id={id} width="16" height="14" patternUnits="userSpaceOnUse">
        <path d="M8 1 L15 12 L1 12 Z" fill={mark} />
      </pattern>
    );
  }
  if (texture === "stripe") {
    return (
      <pattern id={id} width="10" height="7" patternUnits="userSpaceOnUse">
        <rect x="0" y="0" width="10" height="2.1" fill={hi} />
        <rect x="0" y="3.5" width="10" height="1.3" fill={lo} />
      </pattern>
    );
  }
  if (texture === "check") {
    return (
      <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M0 0 H16 M0 8 H16 M0 0 V16 M8 0 V16" stroke={hi} strokeWidth="1.15" fill="none" />
        <path d="M0 4 H16 M0 12 H16 M4 0 V16 M12 0 V16" stroke={lo} strokeWidth="0.4" fill="none" />
      </pattern>
    );
  }
  if (texture === "cable") {
    return (
      <pattern id={id} width="18" height="16" patternUnits="userSpaceOnUse">
        <path d="M4 0 C4 5 10 5 10 8 C10 11 4 11 4 16" fill="none" stroke={hi} strokeWidth="1.35" />
        <path d="M10 0 C10 5 4 5 4 8 C4 11 10 11 10 16" fill="none" stroke={lo} strokeWidth="1.15" />
        <path d="M14 0 V16" stroke={hi} strokeWidth="0.55" fill="none" />
      </pattern>
    );
  }
  return null;
}

function regions(width: number, height: number, item: Item): { main: Box; accent: Box | null } {
  if (!item.accent) return { main: { x: 0, y: 0, w: width, h: height }, accent: null };
  if (item.accentAt === "foot") {
    const mainH = Math.round(height * 0.7);
    return {
      main: { x: 0, y: 0, w: width, h: mainH },
      accent: { x: 0, y: mainH, w: width, h: height - mainH },
    };
  }
  const mainW = Math.round(width * 0.74);
  return {
    main: { x: 0, y: 0, w: mainW, h: height },
    accent: { x: mainW, y: 0, w: width - mainW, h: height },
  };
}

export function Swatch({
  item,
  labeled = false,
  shape = "wide",
}: {
  item: Item;
  labeled?: boolean;
  shape?: "wide" | "square";
}) {
  const kind = garmentKind(item);
  if (kind) {
    const ink = inkFor(item.color);
    return (
      <div
        className={shape === "square" ? "swatch is-square is-garment" : "swatch is-garment"}
        data-color={item.color}
        data-garment={kind}
        style={SWATCH_STYLE}
      >
        <GarmentSvg item={item} kind={kind} />
        {labeled ? (
          <span className={ink === "#ffffff" ? "swatch-label on-dark" : "swatch-label on-light"}>{item.colorName}</span>
        ) : null}
      </div>
    );
  }
  return <ColourSwatch item={item} labeled={labeled} shape={shape} />;
}

function ColourSwatch({
  item,
  labeled,
  shape,
}: {
  item: Item;
  labeled: boolean;
  shape: "wide" | "square";
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const width = shape === "square" ? 80 : 100;
  const height = 80;
  const { main, accent } = regions(width, height, item);
  const ink = inkFor(item.color);
  const mainPattern = `${uid}m`;
  const accentPattern = `${uid}a`;
  const labelAtTop = item.accentAt === "foot";

  return (
    <div
      className={shape === "square" ? "swatch is-square" : "swatch"}
      data-color={item.color}
      style={SWATCH_STYLE}
    >
      <svg
        className="swatch-svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={SWATCH_STYLE}
      >
        <defs>
          <TexturePattern id={mainPattern} color={item.color} texture={item.texture} motif={item.motif} />
          {accent ? (
            <TexturePattern
              id={accentPattern}
              color={item.accent!}
              texture={item.accentTexture ?? "plain"}
            />
          ) : null}
        </defs>
        <rect x={main.x} y={main.y} width={main.w} height={main.h} fill={item.color} />
        {item.texture !== "plain" ? (
          <rect x={main.x} y={main.y} width={main.w} height={main.h} fill={`url(#${mainPattern})`} />
        ) : null}
        {accent ? (
          <>
            <rect x={accent.x} y={accent.y} width={accent.w} height={accent.h} fill={item.accent} />
            {item.accentTexture && item.accentTexture !== "plain" ? (
              <rect x={accent.x} y={accent.y} width={accent.w} height={accent.h} fill={`url(#${accentPattern})`} />
            ) : null}
          </>
        ) : null}
      </svg>
      {labeled ? (
        <span
          className={ink === "#ffffff" ? "swatch-label on-dark" : "swatch-label on-light"}
          style={labelAtTop ? { top: 8, bottom: "auto" } : undefined}
        >
          {item.colorName}
        </span>
      ) : null}
    </div>
  );
}
