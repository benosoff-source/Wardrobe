import { useEffect, useRef, useState } from "react";
import { useLife } from "../life/Life";
import {
  WINE_COLOURS,
  WINE_LOCATIONS,
  bottleLabel,
  cellarValue,
  cellarValueNote,
  changeStock,
  colourLabel,
  formatCellarValue,
  labelPathOf,
  locationOf,
  priceLabel,
  sortWines,
  winesIn,
  type Wine,
  type WineColour,
  type WineLocation,
  type WineSort,
} from "./cellar";
import { WineLog } from "../health/WineLog";
import "./wine.css";

type Sheet = { title: string; detail: string };

export function WineApp({ initialId = null }: { initialId?: string | null }) {
  const life = useLife();
  const [filter, setFilter] = useState<WineColour | "all">("all");
  const [place, setPlace] = useState<WineLocation | "all">("all");
  const [sort, setSort] = useState<WineSort>("price-desc");
  const [openId, setOpenId] = useState<string | null>(initialId);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState<string | null>(null);
  const cellarRef = useRef(life.cellar);
  cellarRef.current = life.cellar;
  const wines = life.cellar.wines;
  const shown = sortWines(winesIn(wines, filter, place), sort);
  const open = wines.find((wine) => wine.id === openId) ?? null;

  useEffect(() => {
    setOpenId(initialId);
    if (!initialId) return;
    const frame = document.querySelector("main.frame");
    if (frame instanceof HTMLElement) frame.scrollTop = 0;
    else window.scrollTo(0, 0);
  }, [initialId]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheet(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  async function update(next: Wine) {
    const current = cellarRef.current;
    const saved = { ...current, wines: current.wines.map((wine) => (wine.id === next.id ? next : wine)) };
    cellarRef.current = saved;
    await life.saveCellar(saved);
  }

  function adjust(id: string, delta: number) {
    const wine = cellarRef.current.wines.find((item) => item.id === id);
    if (!wine) return;
    void update(changeStock(wine, delta));
  }

  return (
    <section data-screen="wine">
      {open ? (
        <WineDetail
          wine={open}
          label={labelImage(open, life.images)}
          editing={editing}
          onBack={() => {
            setEditing(false);
            setOpenId(null);
          }}
          onEdit={() => setEditing(true)}
          onCancel={() => setEditing(false)}
          onSave={async (next) => {
            await update(next);
            setEditing(false);
          }}
          onProducer={() => setSheet({ title: open.producer, detail: open.producerDetail })}
          onGrape={() => setSheet({ title: open.grape, detail: open.grapeDetail })}
          onLog={() => setLogging(open.id)}
        />
      ) : (
        <>
          <div className="wine-head">
            <h2 className="step-title">Cellar</h2>
            <CellarTotal wines={wines} />
          </div>
          <div className="filter-bar wine-filters" role="group" aria-label="Colour">
            <FilterChip label="All" pressed={filter === "all"} onClick={() => setFilter("all")} />
            {WINE_COLOURS.map((colour) => (
              <FilterChip
                key={colour}
                label={colourLabel(colour)}
                pressed={filter === colour}
                onClick={() => setFilter(colour)}
              />
            ))}
          </div>
          <div className="filter-bar wine-filters" role="group" aria-label="Location">
            <FilterChip label="All places" pressed={place === "all"} onClick={() => setPlace("all")} />
            {WINE_LOCATIONS.map((location) => (
              <FilterChip key={location} label={location} pressed={place === location} onClick={() => setPlace(location)} />
            ))}
          </div>
          <div className="filter-bar wine-filters" role="group" aria-label="Sort">
            {(
              [
                ["price-desc", "Price high to low"],
                ["price-asc", "Price low to high"],
                ["name", "Alphabetical"],
              ] as const
            ).map(([option, label]) => (
              <FilterChip key={option} label={label} pressed={sort === option} onClick={() => setSort(option)} />
            ))}
          </div>
          {wines.length === 0 ? (
            <p className="wine-empty">No wines yet. They are added in the private cellar file.</p>
          ) : shown.length === 0 ? (
            <p className="wine-empty">{filter !== "all" && place === "all" ? "Nothing in this colour." : "Nothing matches."}</p>
          ) : (
            <ul className="wine-list">
              {shown.map((wine) => {
                const src = labelImage(wine, life.images);
                const meta = metaLine(wine);
                return (
                  <li key={wine.id} className="wine-row">
                    <button type="button" className="wine-main" onClick={() => setOpenId(wine.id)}>
                      <span className="wine-thumb" data-colour={wine.colour ?? "none"}>
                        {src ? <img src={src} alt="" /> : null}
                      </span>
                      <span className="wine-copy">
                        <span className="wine-name">{wine.name}</span>
                        {meta ? <span className="wine-meta">{meta}</span> : null}
                        {wine.location ? <span className="wine-place">{wine.location}</span> : null}
                      </span>
                    </button>
                    <div className="wine-side">
                      <span className="wine-price">{priceLabel(wine)}</span>
                      <div className="wine-stock">
                        <button
                          type="button"
                          disabled={wine.bottles === 0}
                          aria-label={`Open one bottle of ${wine.name}`}
                          onClick={() => adjust(wine.id, -1)}
                        >
                          −
                        </button>
                        <span className="wine-count">{wine.bottles}</span>
                        <button
                          type="button"
                          className="wine-add"
                          aria-label={`Add one bottle of ${wine.name}`}
                          onClick={() => adjust(wine.id, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {sheet ? (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div
            className="picker-sheet wine-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={sheet.title}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-grab" />
            <h2 className="sheet-title">{sheet.title}</h2>
            <p className="lede">{sheet.detail || "No note saved for this yet."}</p>
            <button type="button" className="btn btn-quiet" onClick={() => setSheet(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
      {logging ? <WineLog wineId={logging} onClose={() => setLogging(null)} /> : null}
    </section>
  );
}

function CellarTotal({ wines }: { wines: Wine[] }) {
  const value = cellarValue(wines);
  if (!value) return null;
  const note = cellarValueNote(value);
  return (
    <div className="wine-total" data-cellar-total={formatCellarValue(value.pence)}>
      <div className="wine-total-row">
        <span>Cellar value</span>
        <strong>{formatCellarValue(value.pence)}</strong>
      </div>
      {note ? <p className="wine-total-gap">{note}</p> : null}
    </div>
  );
}

function FilterChip({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" className="filter-chip" aria-pressed={pressed} onClick={onClick}>
      {label}
    </button>
  );
}

function metaLine(wine: Wine): string {
  const parts = [wine.colour ? colourLabel(wine.colour) : "", wine.producer, wine.grape].filter(Boolean);
  return parts.join(" · ");
}

function labelImage(wine: Wine, images: Record<string, string>): string {
  return wine.label ? images[wine.label] ?? "" : "";
}

function WineDetail({
  wine,
  label,
  editing,
  onBack,
  onEdit,
  onCancel,
  onSave,
  onProducer,
  onGrape,
  onLog,
}: {
  wine: Wine;
  label: string;
  editing: boolean;
  onBack: () => void;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (wine: Wine) => Promise<void>;
  onProducer: () => void;
  onGrape: () => void;
  onLog: () => void;
}) {
  return (
    <div className="wine-detail" data-screen="wine-detail">
      <button type="button" className="back-btn" onClick={onBack}>
        Back
      </button>
      {editing ? (
        <WineEdit wine={wine} onCancel={onCancel} onSave={onSave} />
      ) : (
        <>
          {label ? <img className="wine-label" src={label} alt="" /> : null}
          <h2 className="step-title">{wine.name}</h2>
          <p className="wine-facts">
            {wine.colour ? <span>{colourLabel(wine.colour)}</span> : null}
            {priceLabel(wine) ? <span>{priceLabel(wine)}</span> : null}
            <span>{bottleLabel(wine.bottles)}</span>
            {wine.alcohol ? <span>{wine.alcohol}</span> : null}
          </p>
          {wine.location ? (
            <div className="wine-field">
              <span>Location</span>
              <p className="wine-notes">{wine.location}</p>
            </div>
          ) : null}
          {wine.notes ? (
            <div className="wine-field">
              <span>Tasting notes</span>
              <p className="wine-notes">{wine.notes}</p>
            </div>
          ) : null}
          <div className="wine-field">
            <span>Producer</span>
            {wine.producer ? (
              <button type="button" className="wine-link" onClick={onProducer}>
                {wine.producer}
              </button>
            ) : (
              <p className="wine-notes">Not recorded.</p>
            )}
          </div>
          <div className="wine-field">
            <span>Grape</span>
            {wine.grape ? (
              <button type="button" className="wine-link" onClick={onGrape}>
                {wine.grape}
              </button>
            ) : (
              <p className="wine-notes">Not recorded.</p>
            )}
          </div>
          <div className="action-bar">
            <button type="button" className="btn btn-primary" onClick={onLog}>
              Log a glass
            </button>
            <button type="button" className="btn btn-quiet" onClick={onEdit}>
              Edit
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function WineEdit({
  wine,
  onCancel,
  onSave,
}: {
  wine: Wine;
  onCancel: () => void;
  onSave: (wine: Wine) => Promise<void>;
}) {
  const [draft, setDraft] = useState(wine);
  const [price, setPrice] = useState(wine.pricePounds !== null ? String(wine.pricePounds) : wine.priceText);
  const [bottles, setBottles] = useState(String(wine.bottles));

  const set = (patch: Partial<Wine>) => setDraft((current) => ({ ...current, ...patch }));

  return (
    <form
      className="wine-edit"
      onSubmit={(event) => {
        event.preventDefault();
        const name = draft.name.trim();
        if (!name) return;
        const numeric = price.replace(/£/g, "").replace(/,/g, "").trim();
        const pricePounds = /^\d+(\.\d+)?$/.test(numeric) ? Number(numeric) : null;
        const count = Math.max(0, Math.floor(Number(bottles)));
        void onSave({
          ...draft,
          name,
          label: labelPathOf(draft.label),
          location: locationOf(draft.location),
          pricePounds,
          priceText: pricePounds === null ? price.trim() : "",
          bottles: Number.isFinite(count) ? count : 0,
        });
      }}
    >
      <h2 className="step-title">Edit</h2>
      <label className="field">
        <span>Name</span>
        <input value={draft.name} onChange={(event) => set({ name: event.target.value })} />
      </label>
      <label className="field">
        <span>Tasting notes</span>
        <textarea value={draft.notes} onChange={(event) => set({ notes: event.target.value })} />
      </label>
      <label className="field">
        <span>Producer</span>
        <input value={draft.producer} onChange={(event) => set({ producer: event.target.value })} />
      </label>
      <label className="field">
        <span>Producer detail</span>
        <textarea value={draft.producerDetail} onChange={(event) => set({ producerDetail: event.target.value })} />
      </label>
      <label className="field">
        <span>Grape</span>
        <input value={draft.grape} onChange={(event) => set({ grape: event.target.value })} />
      </label>
      <label className="field">
        <span>Grape detail</span>
        <textarea value={draft.grapeDetail} onChange={(event) => set({ grapeDetail: event.target.value })} />
      </label>
      <label className="field">
        <span>Alcohol</span>
        <input value={draft.alcohol} onChange={(event) => set({ alcohol: event.target.value })} />
      </label>
      <label className="field">
        <span>Price</span>
        <input value={price} onChange={(event) => setPrice(event.target.value)} />
      </label>
      <label className="field">
        <span>Bottles</span>
        <input inputMode="numeric" value={bottles} onChange={(event) => setBottles(event.target.value)} />
      </label>
      <label className="field">
        <span>Label image</span>
        <input value={draft.label} onChange={(event) => set({ label: event.target.value })} />
      </label>
      <label className="field">
        <span>Location</span>
        <select
          value={draft.location ?? ""}
          onChange={(event) => set({ location: locationOf(event.target.value) })}
        >
          <option value="">Not set</option>
          {WINE_LOCATIONS.map((location) => (
            <option key={location} value={location}>
              {location}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Colour</span>
        <select
          value={draft.colour ?? ""}
          onChange={(event) => set({ colour: (event.target.value || null) as WineColour | null })}
        >
          <option value="">Not set</option>
          {WINE_COLOURS.map((colour) => (
            <option key={colour} value={colour}>
              {colourLabel(colour)}
            </option>
          ))}
        </select>
      </label>
      <div className="editor-row">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  );
}
