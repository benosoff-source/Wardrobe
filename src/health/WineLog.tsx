import { useState } from "react";
import { bottleLabel } from "../wine/cellar";
import type { Wine } from "../wine/cellar";
import { useHealth } from "./useHealth";
import { POURS, parseAbv, wineKcal, type PourId } from "./wineKcal";
import type { Slot } from "./types";

/** Logging a glass writes the food log only. The cellar changes when Bottle finished is tapped. */
export function WineLog({ date, wineId, onClose }: { date?: string; wineId?: string; onClose: () => void }) {
  const health = useHealth();
  const wines = [...health.wines].sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  const [chosen, setChosen] = useState(wineId ?? wines[0]?.id ?? "");
  const [pour, setPour] = useState<PourId>("175");
  const wine = wines.find((item) => item.id === chosen) ?? null;
  const parsed = wine ? parseAbv(wine.alcohol) : null;
  const [abvText, setAbvText] = useState(parsed ? String(parsed) : "");
  const abv = parsed ?? Number(abvText);
  const size = POURS.find((item) => item.id === pour) ?? POURS[1];
  const kcal = wineKcal(size?.ml ?? 0, abv);
  const dinnerOn = health.todayView?.slots.some((slot) => slot.slot === "dinner" && !slot.skipped) ?? true;
  const [slot, setSlot] = useState<Slot>(dinnerOn ? "dinner" : "treats");

  const log = () => {
    if (!wine) {
      health.reportError("Choose a wine.");
      return;
    }
    if (!Number.isFinite(abv) || abv <= 0) {
      health.reportError("Enter the ABV.");
      return;
    }
    void health.logWine({
      wineId: wine.id,
      wineName: wine.name,
      ml: size?.ml ?? 175,
      abv,
      pour: size?.label ?? "175 ml",
      slot,
      date,
    });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="picker-sheet health-sheet" role="dialog" aria-modal="true" aria-label="Wine" onClick={(event) => event.stopPropagation()} data-screen="health-wine">
        <div className="sheet-grab" aria-hidden="true" />
        <div className="sheet-list health-wine-list">
          {wines.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === chosen} onClick={() => pick(item, setChosen, setAbvText)}>
              <span>{item.name}</span>
              <span>{[item.alcohol, bottleLabel(item.bottles)].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
        </div>
        <div className="health-chips" role="group" aria-label="Glass">
          {POURS.map((item) => (
            <button key={item.id} type="button" className="filter-chip" aria-pressed={pour === item.id} onClick={() => setPour(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="health-chips" role="group" aria-label="Meal">
          {(
            [
              ["dinner", "Dinner"],
              ["treats", "Treats"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className="filter-chip" aria-pressed={slot === id} onClick={() => setSlot(id)}>
              {label}
            </button>
          ))}
        </div>
        {parsed === null ? (
          <label className="field">
            <span>ABV</span>
            <input inputMode="decimal" value={abvText} onChange={(event) => setAbvText(event.target.value)} />
          </label>
        ) : null}
        <div className="health-sheet-actions">
          <button type="button" className="btn btn-primary" onClick={log} disabled={!wine}>
            {kcal > 0 ? `Log ${kcal} kcal` : "Log"}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={!wine || wine.bottles <= 0}
            onClick={() => {
              if (!wine) return;
              void health.finishBottle(wine.id);
            }}
          >
            Bottle finished
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function pick(wine: Wine, setChosen: (id: string) => void, setAbvText: (value: string) => void) {
  setChosen(wine.id);
  const abv = parseAbv(wine.alcohol);
  setAbvText(abv ? String(abv) : "");
}
