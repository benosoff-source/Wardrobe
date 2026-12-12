import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { downloadIcs, monthMatrix } from "../life/calendar";
import { clearScheduledDay, diaryNudge, savedOutfits, scheduleLook, type DiaryEntry, type SavedLook } from "../life/looks";
import { londonToday } from "../life/london";
import { displayName } from "../logic/outfit";
import type { Item } from "../data/wardrobe";
import { Figure, type FigureLook } from "./Figure";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type LookDetail = { line: string; figure: FigureLook; items: Item[] };

type SavesApi = {
  looks: SavedLook[];
  diary: DiaryEntry[];
  profile: SavedLook["profile"];
  open: boolean;
  editing: string | null;
  name: string;
  setName: (value: string) => void;
  commit: () => void;
  requestSave: () => void;
  startEdit: (look: SavedLook) => void;
  duplicate: (look: SavedLook) => void;
  schedule: (look: SavedLook, date: string) => void;
  clearDay: (look: SavedLook) => void;
  remove: (id: string) => void;
  load: (look: SavedLook) => void;
  describe: (look: SavedLook) => LookDetail;
};

const SavesContext = createContext<SavesApi | null>(null);

function useSaves(): SavesApi {
  const value = useContext(SavesContext);
  if (!value) throw new Error("Outfit saves are missing their provider");
  return value;
}

function lookId(): string {
  return `look-${Math.random().toString(36).slice(2, 8)}`;
}

function scheduledWhen(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const value = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return [part("weekday"), part("day"), part("month")].filter(Boolean).join(" ");
}

function revealOutfit() {
  window.setTimeout(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector(".stepper")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, 0);
}

export function SavesProvider({
  looks,
  diary,
  profile,
  current,
  describe,
  initialName = "",
  onSave,
  onLoad,
  onDelete,
  children,
}: {
  looks: SavedLook[];
  diary: DiaryEntry[];
  profile: SavedLook["profile"];
  current: SavedLook;
  describe: (look: SavedLook) => LookDetail;
  /** Name offered when saving a new outfit. The builder leaves this blank. */
  initialName?: string;
  onSave: (look: SavedLook) => void;
  onLoad: (look: SavedLook) => void;
  onDelete: (id: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const commit = () => {
    const now = new Date().toISOString();
    const mine = looks.filter((look) => look.profile === profile);
    const existing = editing ? mine.find((item) => item.id === editing) : undefined;
    const look: SavedLook = {
      ...current,
      id: editing ?? lookId(),
      name: name.trim() || existing?.name || "Saved outfit",
      kind: existing?.kind ?? "kept",
      date: existing ? existing.date : null,
      profile,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSave(look);
    setOpen(false);
    setEditing(null);
    setName("");
  };

  const requestSave = () => {
    setEditing(null);
    if (!open || editing) setName(initialName);
    setOpen(true);
  };

  const startEdit = (look: SavedLook) => {
    onLoad(look);
    setEditing(look.id);
    setName(look.name);
    setOpen(true);
  };

  const schedule = (look: SavedLook, date: string) => {
    if (!date) return;
    onSave(scheduleLook(look, date));
  };

  const clearDay = (look: SavedLook) => {
    onSave(clearScheduledDay(look));
  };

  const duplicate = (look: SavedLook) => {
    const now = new Date().toISOString();
    onSave({
      ...look,
      id: lookId(),
      name: `Copy of ${look.name}`,
      createdAt: now,
      updatedAt: now,
    });
  };

  const api: SavesApi = {
    looks,
    diary,
    profile,
    open,
    editing,
    name,
    setName,
    commit,
    requestSave,
    startEdit,
    schedule,
    clearDay,
    duplicate,
    remove: onDelete,
    load: onLoad,
    describe,
  };

  return <SavesContext.Provider value={api}>{children}</SavesContext.Provider>;
}

export function SavedOutfitLibrary() {
  const api = useSaves();
  const saved = savedOutfits(api.looks, api.profile);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const mine = api.looks.filter((look) => look.profile === api.profile);

  return (
    <section className="outfit-library" id="saved-outfits">
      <OutfitGroup title="Saved outfits" looks={saved} viewing={viewing} onView={setViewing} />
      {api.open && api.editing ? <SaveForm /> : null}
      <div className="outfit-library-tools">
        <button type="button" className="btn btn-quiet" onClick={() => setDiaryOpen((value) => !value)}>
          Diary
        </button>
      </div>
      {diaryOpen ? (
        <OutfitDiary
          looks={mine}
          diary={api.diary}
          onLoad={(look) => {
            api.load(look);
            revealOutfit();
          }}
        />
      ) : null}
    </section>
  );
}

export function SaveOutfitBar() {
  const api = useSaves();
  return (
    <div className="save-outfit">
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={api.requestSave}>
          Save this outfit
        </button>
      </div>
      {api.open && !api.editing ? <SaveForm /> : null}
    </div>
  );
}

function SaveForm() {
  const api = useSaves();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }, []);
  return (
    <form
      ref={ref}
      id="save-outfit"
      className="look-form"
      onSubmit={(event) => {
        event.preventDefault();
        api.commit();
      }}
    >
      <label className="field">
        <span>Name</span>
        <input value={api.name} onChange={(event) => api.setName(event.target.value)} placeholder="Tuesday, or the office" />
      </label>
      <button type="submit" className="btn btn-primary">
        {api.editing ? "Update outfit" : "Save outfit"}
      </button>
    </form>
  );
}

function OutfitGroup({
  title,
  looks,
  viewing,
  onView,
}: {
  title: string;
  looks: SavedLook[];
  viewing: string | null;
  onView: (id: string | null) => void;
}) {
  if (looks.length === 0) return null;
  const open = looks.find((look) => look.id === viewing) ?? null;
  return (
    <div className="outfit-group">
      <h3>{title}</h3>
      <div className="outfit-tile-row">
        {looks.map((look) => (
          <OutfitTile key={look.id} look={look} open={viewing === look.id} onView={() => onView(viewing === look.id ? null : look.id)} />
        ))}
      </div>
      {open ? <TileActions key={open.id} look={open} /> : null}
    </div>
  );
}

function OutfitTile({ look, open, onView }: { look: SavedLook; open: boolean; onView: () => void }) {
  const api = useSaves();
  const detail = api.describe(look);
  const when = look.date ? scheduledWhen(look.date) : "";
  return (
    <article className={open ? "outfit-tile is-open" : "outfit-tile"}>
      <button
        type="button"
        className="outfit-tile-load"
        aria-label={when ? `Load ${look.name}, ${when}` : `Load ${look.name}`}
        onClick={() => {
          api.load(look);
          revealOutfit();
        }}
      >
        <Figure look={detail.figure} caption={look.name} />
        <span className="outfit-tile-name">{look.name}</span>
        {when ? <span className="outfit-tile-when">{when}</span> : null}
      </button>
      <button type="button" className="outfit-tile-more" aria-expanded={open} aria-label={`Actions for ${look.name}`} onClick={onView}>
        Actions
      </button>
    </article>
  );
}

function TileActions({ look }: { look: SavedLook }) {
  const api = useSaves();
  const detail = api.describe(look);
  const [picking, setPicking] = useState(false);
  const [date, setDate] = useState(look.date ?? londonToday());
  const openPicker = () => {
    setDate(look.date ?? londonToday());
    setPicking((value) => !value);
  };
  return (
    <div className="outfit-schedule">
      <div className="outfit-actions action-bar">
        <button type="button" className="btn btn-quiet" onClick={() => api.startEdit(look)}>
          Edit
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => api.duplicate(look)}>
          Duplicate
        </button>
        <button type="button" className="btn btn-quiet" aria-expanded={picking} onClick={openPicker}>
          {look.date ? "Change day" : "Schedule"}
        </button>
        {look.date ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              api.clearDay(look);
              setPicking(false);
            }}
          >
            Remove day
          </button>
        ) : null}
        {look.date ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              downloadIcs(`${look.id}.ics`, [
                {
                  uid: `${look.id}@life-data`,
                  date: look.date ?? londonToday(),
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
        <button type="button" className="btn btn-quiet" onClick={() => api.remove(look.id)}>
          Delete
        </button>
      </div>
      {picking ? (
        <form
          className="look-form"
          onSubmit={(event) => {
            event.preventDefault();
            api.schedule(look, date);
            setPicking(false);
          }}
        >
          <label className="field">
            <span>Day</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary">
            Set day
          </button>
        </form>
      ) : null}
    </div>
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
        {note ? (
          <p className="lede">
            {note.title}. {diaryNudge(note.kind)}.
          </p>
        ) : null}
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
