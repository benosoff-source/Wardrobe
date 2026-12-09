import { useEffect, useMemo, useState } from "react";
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
import { Guide } from "./components/Guide";
import { Shop } from "./components/Shop";
import { Swatch } from "./components/Swatch";
import { LifeProvider, useLife } from "./life/Life";
import { addDays } from "./life/plan";
import { londonToday, lookForDay } from "./life/london";
import type { SavedLook } from "./life/looks";
import { TodayOutfit } from "./components/TodayOutfit";
import { UpdateToast } from "./update/UpdateToast";
import { Settings } from "./life/Settings";
import { readSectionPalette, writeSectionPalette, type SectionPalette } from "./looks/sectionPalette";
import { RecipesApp } from "./recipes/RecipesApp";
import { useTheme } from "./useTheme";

function SwatchProof() {
  const items = [...TROUSERS, ...TEES, ...KNITS, ...FLEECES, ...JACKETS, ...COATS, ...HATS, ...SHOES, ...SOCKS];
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

type Section = "outfits" | "recipes" | "budget" | "settings";

export function App() {
  const proof = new URLSearchParams(window.location.search).has("swatches");
  if (proof) return <SwatchProof />;
  return (
    <LifeProvider>
      <Home />
    </LifeProvider>
  );
}

function Home() {
  const { theme, toggle } = useTheme();
  const life = useLife();
  const [section, setSection] = useState<Section>("outfits");
  const [palette, setPalette] = useState<SectionPalette>(readSectionPalette);
  const [day, setDay] = useState(londonToday);
  const [dayView, setDayView] = useState<"today" | "tomorrow" | null>(null);
  const [incoming, setIncoming] = useState<SavedLook | null>(null);
  const [freshKey, setFreshKey] = useState(0);
  const tomorrow = addDays(day, 1);
  const todayLook = useMemo(() => lookForDay(life.looks, life.profile, day), [life.looks, life.profile, day]);
  const tomorrowLook = useMemo(() => lookForDay(life.looks, life.profile, tomorrow), [life.looks, life.profile, tomorrow]);
  const viewed = dayView === "tomorrow" ? tomorrowLook : dayView === "today" ? todayLook : null;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.section = section === "settings" ? "outfits" : section;
    root.dataset.palette = palette;
    writeSectionPalette(palette);
  }, [section, palette]);

  useEffect(() => {
    const syncDay = () => {
      if (document.visibilityState === "hidden") return;
      const next = londonToday();
      setDay((current) => {
        if (current !== next) setDayView(null);
        return next;
      });
    };
    document.addEventListener("visibilitychange", syncDay);
    window.addEventListener("focus", syncDay);
    return () => {
      document.removeEventListener("visibilitychange", syncDay);
      window.removeEventListener("focus", syncDay);
    };
  }, []);

  return (
    <>
      <header className="header">
        <p className="brand">Home</p>
        {section === "outfits" && life.ready ? (
          <div className="day-jump" role="group" aria-label="Saved outfits">
            <button type="button" aria-pressed={dayView === "today"} onClick={() => setDayView((current) => (current === "today" ? null : "today"))}>
              Today
            </button>
            <button
              type="button"
              aria-pressed={dayView === "tomorrow"}
              onClick={() => setDayView((current) => (current === "tomorrow" ? null : "tomorrow"))}
            >
              Tomorrow
            </button>
          </div>
        ) : null}
        <button type="button" className="theme-btn" aria-label="Settings" onClick={() => setSection("settings")}>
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
          <>
            <div className="picker-home" hidden={dayView !== null}>
              <Outfits theme={theme} incoming={incoming} freshKey={freshKey} />
            </div>
            {dayView ? (
              viewed ? (
                <TodayOutfit
                  look={viewed}
                  when={dayView}
                  onBack={() => setDayView(null)}
                  onChange={() => {
                    setIncoming(viewed);
                    setDayView(null);
                  }}
                  onFresh={() => {
                    setIncoming(null);
                    setFreshKey((value) => value + 1);
                    setDayView(null);
                  }}
                />
              ) : (
                <section className="today-outfit" data-screen="today">
                  <div className="today-lead">
                    <button type="button" className="btn btn-quiet today-back" onClick={() => setDayView(null)}>
                      Back
                    </button>
                    <h2 className="step-title">
                      {dayView === "tomorrow" ? "Tomorrow's" : "Today's"} <em>outfit</em>
                    </h2>
                  </div>
                </section>
              )
            ) : null}
          </>
        ) : section === "recipes" ? (
          <RecipesApp />
        ) : section === "budget" ? (
          <Budget />
        ) : (
          <Settings palette={palette} onPalette={setPalette} />
        )}
      </main>
      <nav className="dock" aria-label="Sections">
        {(
          [
            ["outfits", "Outfits"],
            ["recipes", "Recipes"],
            ["budget", "Budget"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => setSection(id)}>
            {label}
          </button>
        ))}
      </nav>
      <UpdateToast />
      {life.detail ? (
        <div className="error-toast" role="alert">
          <p>{life.detail}</p>
          <button type="button" onClick={() => life.clearError()}>
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );
}

function Outfits({ theme, incoming, freshKey }: { theme: "light" | "dark"; incoming: SavedLook | null; freshKey: number }) {
  const [tab, setTab] = useState<"build" | "guide" | "shop">("build");
  return (
    <>
      <nav className="tabs outfits-tabs" aria-label="Outfits">
        <button type="button" aria-pressed={tab === "build"} onClick={() => setTab("build")}>
          Build
        </button>
        <button type="button" aria-pressed={tab === "guide"} onClick={() => setTab("guide")}>
          Colours
        </button>
        <button type="button" aria-pressed={tab === "shop"} onClick={() => setTab("shop")}>
          Shop
        </button>
      </nav>
      {tab === "build" ? <Builder incoming={incoming} freshKey={freshKey} /> : tab === "guide" ? <Guide theme={theme} /> : <Shop />}
    </>
  );
}
