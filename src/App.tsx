import { useEffect, useState } from "react";
import { Budget } from "./budget/Budget";
import {
  COATS,
  FLEECES,
  JACKETS,
  HATS,
  KNITS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
} from "./data/wardrobe";
import { Builder } from "./components/Builder";
import { Generator } from "./components/Generator";
import { Guide } from "./components/Guide";
import { Shop } from "./components/Shop";
import type { SavedLook } from "./life/looks";
import { Swatch } from "./components/Swatch";
import { LifeProvider, useLife } from "./life/Life";
import { UpdateToast } from "./update/UpdateToast";
import { Settings } from "./life/Settings";
import { HealthApp } from "./health/HealthApp";
import { RecipesApp } from "./recipes/RecipesApp";
import { WineApp } from "./wine/WineApp";
import { useTheme } from "./useTheme";
import { OpenWineProvider } from "./life/openWine";

function SwatchProof({ frames = false }: { frames?: boolean }) {
  const items = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...JACKETS, ...COATS, ...HATS, ...SHOES, ...SOCKS];
  return (
    <div className={frames ? "proof proof-renders" : "proof"}>
      {items.map((item) => (
        <div key={item.id} data-proof={item.id}>
          <Swatch item={item} labeled={!frames} />
        </div>
      ))}
    </div>
  );
}

type Section = "outfits" | "recipes" | "wine" | "budget" | "health" | "settings";

function initialSection(locked: boolean): Section {
  if (locked) return "health";
  const tab = new URLSearchParams(window.location.search).get("tab");
  if (tab === "recipes" || tab === "wine" || tab === "budget" || tab === "health" || tab === "settings" || tab === "outfits") return tab;
  return "outfits";
}

export function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("renders")) return <SwatchProof frames />;
  if (params.has("swatches")) return <SwatchProof />;
  return (
    <LifeProvider>
      <Home locked={import.meta.env.VITE_SURFACE === "health"} />
    </LifeProvider>
  );
}

function Home({ locked }: { locked: boolean }) {
  const { theme, toggle } = useTheme();
  const life = useLife();
  const [section, setSection] = useState<Section>(() => initialSection(locked));
  const [wineId, setWineId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.section = section === "settings" ? "outfits" : section;
  }, [section]);

  return (
    <OpenWineProvider
      open={(id) => {
        setWineId(id);
        setSection("wine");
      }}
    >
      <header className="header">
        <p className="brand">{locked ? "Health" : "Home"}</p>
        <button
          type="button"
          className="theme-btn"
          aria-label="Settings"
          onClick={() => setSection((current) => (locked && current === "settings" ? "health" : "settings"))}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
            <path d="M12 3.5 V6 M12 18 V20.5 M3.5 12 H6 M18 12 H20.5 M6 6 L7.7 7.7 M16.3 16.3 L18 18 M18 6 L16.3 7.7 M7.7 16.3 L6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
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
      <main className="frame">
        {!life.ready ? null : section === "outfits" ? (
          <Outfits theme={theme} />
        ) : section === "recipes" ? (
          <RecipesApp />
        ) : section === "wine" ? (
          <WineApp initialId={wineId} />
        ) : section === "budget" ? (
          <Budget />
        ) : section === "health" ? (
          <HealthApp />
        ) : (
          <Settings />
        )}
      </main>
      {locked ? null : (
      <nav className="dock" aria-label="Sections">
        {(
          [
            ["outfits", "Outfits"],
            ["recipes", "Recipes"],
            ["wine", "Wine"],
            ["budget", "Budget"],
            ["health", "Health"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={section === id ? "page" : undefined}
            onClick={() => {
              setWineId(null);
              setSection(id);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      )}
      <UpdateToast />
      {life.detail ? (
        <div className="error-toast" role="alert">
          <p>{life.detail}</p>
          <button type="button" onClick={() => life.clearError()}>
            Dismiss
          </button>
        </div>
      ) : null}
    </OpenWineProvider>
  );
}

function Outfits({ theme }: { theme: "light" | "dark" }) {
  const [tab, setTab] = useState<"build" | "generate" | "guide" | "shop">("build");
  const [incoming, setIncoming] = useState<SavedLook | null>(null);
  return (
    <>
      <nav className="tabs outfits-tabs" aria-label="Outfits">
        <button type="button" aria-pressed={tab === "build"} onClick={() => setTab("build")}>
          Build
        </button>
        <button type="button" aria-pressed={tab === "generate"} onClick={() => setTab("generate")}>
          Generate
        </button>
        <button type="button" aria-pressed={tab === "guide"} onClick={() => setTab("guide")}>
          Colours
        </button>
        <button type="button" aria-pressed={tab === "shop"} onClick={() => setTab("shop")}>
          Shop
        </button>
      </nav>
      {tab === "build" ? (
        <Builder incoming={incoming} />
      ) : tab === "generate" ? (
        <Generator
          onTweak={(look) => {
            setIncoming(look);
            setTab("build");
          }}
        />
      ) : tab === "guide" ? (
        <Guide theme={theme} />
      ) : (
        <Shop />
      )}
    </>
  );
}
