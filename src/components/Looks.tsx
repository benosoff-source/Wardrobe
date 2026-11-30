import { useState } from "react";
import { downloadIcs } from "../life/calendar";
import { diaryNudge, type DiaryEntry, type SavedLook } from "../life/looks";
import { monthMatrix } from "../life/calendar";
import { londonToday } from "../life/london";
import { addDays } from "../life/plan";
import { displayName } from "../logic/outfit";
import type { Item } from "../data/wardrobe";
import { Figure, type FigureLook } from "./Figure";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Saves({
  looks,
  diary,
  profile,
  current,
  describe,
  onSave,
  onLoad,
  onDelete,
}: {
  looks: SavedLook[];
  diary: DiaryEntry[];
  profile: SavedLook["profile"];
  current: SavedLook;
  describe: (look: SavedLook) => { line: string; figure: FigureLook; items: Item[] };
  onSave: (look: SavedLook) => void;
  onLoad: (look: SavedLook) => void;
  onDelete: (id: string) => void;
}) {
  const mine = looks.filter((look) => look.profile === profile);
  const [open, setOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [mode, setMode] = useState<"tomorrow" | "date" | "keep">("keep");
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const today = londonToday();
  const note = diary.find((entry) => entry.date === today);
  const nudge = diaryNudge(note?.kind);

  const commit = () => {
    const chosen = mode === "tomorrow" ? addDays(today, 1) : mode === "date" ? date : null;
    if (mode === "date" && !date) return;
    const now = new Date().toISOString();
    const look: SavedLook = {
      ...current,
      id: editing ?? `look-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim() || (mode === "tomorrow" ? "Tomorrow morning" : mode === "keep" ? "Kept look" : chosen ?? "Look"),
      kind: mode === "keep" ? "kept" : "dated",
      date: mode === "keep" ? null : chosen,
      profile,
      createdAt: mine.find((item) => item.id === editing)?.createdAt ?? now,
      updatedAt: now,
    };
    onSave(look);
    setOpen(false);
    setEditing(null);
    setName("");
  };

  return (
    <section className="looks">
      {nudge ? <p className="sync-line">The diary says {nudge.toLowerCase()}.</p> : null}
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={() => { setOpen(true); setEditing(null); }}>
          Save this look
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setDiaryOpen((value) => !value)}>
          Diary
        </button>
      </div>
      {open ? (
        <form
          className="look-form"
          onSubmit={(event) => {
            event.preventDefault();
            commit();
          }}
        >
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Tuesday, or the office" />
          </label>
          <div className="chip-row" role="group" aria-label="How to keep it">
            <button type="button" className="filter-chip" aria-pressed={mode === "tomorrow"} onClick={() => setMode("tomorrow")}>
              Tomorrow morning
            </button>
            <button type="button" className="filter-chip" aria-pressed={mode === "date"} onClick={() => setMode("date")}>
              A specific date
            </button>
            <button type="button" className="filter-chip" aria-pressed={mode === "keep"} onClick={() => setMode("keep")}>
              Keep
            </button>
          </div>
          {mode === "date" ? (
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            </label>
          ) : null}
          <button type="submit" className="btn btn-primary">
            {editing ? "Update look" : "Save look"}
          </button>
        </form>
      ) : null}
      {mine.length > 0 ? (
        <div className="saved-list">
          <h3>Saved looks</h3>
          {mine.map((look) => {
            const detail = describe(look);
            return (
              <article key={look.id} className="saved-look">
                <button type="button" className="party-row" onClick={() => setViewing(viewing === look.id ? null : look.id)}>
                  <span>{look.name}</span>
                  <span className="tile-note">{look.kind === "kept" ? "Kept" : look.date}</span>
                </button>
                {viewing === look.id ? (
                  <div className="saved-detail">
                    <Figure look={detail.figure} caption={look.name} />
                    <p className="lede">{detail.line}</p>
                    <div className="action-bar">
                      <button type="button" className="btn btn-primary" onClick={() => onLoad(look)}>
                        Load
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => {
                          onLoad(look);
                          setEditing(look.id);
                          setName(look.name);
                          setMode(look.kind === "kept" ? "keep" : look.date === addDays(today, 1) ? "tomorrow" : "date");
                          setDate(look.date ?? "");
                          setOpen(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() =>
                          onSave({
                            ...look,
                            id: `look-${Math.random().toString(36).slice(2, 8)}`,
                            name: `Copy of ${look.name}`,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          })
                        }
                      >
                        Duplicate
                      </button>
                      {look.date ? (
                        <button
                          type="button"
                          className="btn btn-quiet"
                          onClick={() =>
                            downloadIcs(`${look.id}.ics`, [
                              {
                                uid: `${look.id}@life-data`,
                                date: look.date ?? today,
                                start: "07:00",
                                end: "07:30",
                                summary: look.name,
                                description: detail.items.map(displayName).join("\n"),
                              },
                            ])
                          }
                        >
                          Add to calendar
                        </button>
                      ) : null}
                      <button type="button" className="btn btn-quiet" onClick={() => onDelete(look.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
      {diaryOpen ? <OutfitDiary looks={mine} diary={diary} onLoad={onLoad} /> : null}
    </section>
  );
}

function OutfitDiary({
  looks,
  diary,
  onLoad,
}: {
  looks: SavedLook[];
  diary: DiaryEntry[];
  onLoad: (look: SavedLook) => void;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(londonToday());
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const weeks = monthMatrix(year, month);
  const title = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const dayLooks = looks.filter((look) => look.date === selected);
  const note = diary.find((entry) => entry.date === selected);

  return (
    <section className="outfit-diary">
      <div className="library-head">
        <h3>{title}</h3>
        <div className="action-bar">
          <button type="button" className="btn btn-quiet" onClick={() => setCursor(new Date(year, month - 1, 1))}>
            Previous month
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setCursor(new Date(year, month + 1, 1))}>
            Next month
          </button>
        </div>
      </div>
      <div className="month-names">
        {DAY_NAMES.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="month">
        {weeks.flat().map((date) => {
          const marks = looks.filter((look) => look.date === date).map((look) => look.name);
          const kind = diary.find((entry) => entry.date === date)?.kind;
          const outside = Number(date.slice(5, 7)) - 1 !== month;
          return (
            <button
              key={date}
              type="button"
              className={selected === date ? "month-day is-selected" : outside ? "month-day is-outside" : "month-day"}
              aria-label={date}
              aria-pressed={selected === date}
              onClick={() => setSelected(date)}
            >
              <span className="month-num">{Number(date.slice(8))}</span>
              {kind ? <span className="month-mark">{diaryNudge(kind)}</span> : null}
              {marks.slice(0, 1).map((mark) => (
                <span key={mark} className="month-mark">
                  {mark}
                </span>
              ))}
            </button>
          );
        })}
      </div>
      <article className="day-card">
        <h3>{selected}</h3>
        {note ? <p className="lede">{note.title}. {diaryNudge(note.kind)}.</p> : null}
        {dayLooks.length === 0 ? <p className="lede">No look saved for this day.</p> : null}
        {dayLooks.map((look) => (
          <button key={look.id} type="button" className="party-row" onClick={() => onLoad(look)}>
            <span>{look.name}</span>
            <span className="tile-note">Load</span>
          </button>
        ))}
      </article>
    </section>
  );
}
