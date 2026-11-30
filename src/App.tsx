import { useState } from "react";
import {
  COATS,
  FLEECES,
  HATS,
  KNITS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
} from "./data/wardrobe";
import { Builder } from "./components/Builder";
import { Guide } from "./components/Guide";
import { Swatch } from "./components/Swatch";
import { useTheme } from "./useTheme";

function SwatchProof() {
  const items = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...COATS, ...HATS, ...SHOES, ...SOCKS];
  return (
    <div className="proof">
      {items.map((item) => (
        <div key={item.id} data-proof={item.id}>
          <Swatch item={item} labeled />
        </div>
      ))}
    </div>
  );
}

export function App() {
  const { theme, toggle } = useTheme();
  const [tab, setTab] = useState<"build" | "guide">("build");
  const proof = new URLSearchParams(window.location.search).has("swatches");

  if (proof) return <SwatchProof />;

  return (
    <>
      <header className="header">
        <p className="brand">Outfits</p>
        <nav className="tabs" aria-label="Sections">
          <button type="button" aria-pressed={tab === "build"} onClick={() => setTab("build")}>
            Build
          </button>
          <button type="button" aria-pressed={tab === "guide"} onClick={() => setTab("guide")}>
            Colours
          </button>
        </nav>
        <button
          type="button"
          className="theme-btn"
          onClick={toggle}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5 5 L6.7 6.7 M17.3 17.3 L19 19 M19 5 L17.3 6.7 M6.7 17.3 L5 19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M15 3.2 A8.2 8.2 0 1 0 20.8 14 A6.4 6.4 0 0 1 15 3.2 Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </header>
      <main className="frame">{tab === "build" ? <Builder /> : <Guide theme={theme} />}</main>
    </>
  );
}
