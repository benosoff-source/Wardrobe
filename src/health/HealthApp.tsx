import { useEffect, useState } from "react";
import { newId, type Recipe } from "../life/types";
import { formatDay, formatKcal, formatKg, londonNow } from "./dates";
import "./health.css";
import { defaultPatterns, defaultSlot } from "./slots";
import { ACTIVITIES, ACTIVITY_LABEL, SLOT_LABEL, SLOTS, type Activity, type DayPattern, type FoodEntry, type Sex, type Slot } from "./types";
import { ownPortion } from "./people";
import { useHealth, type DayView, type Glance, type SlotView } from "./useHealth";
import { WineLog } from "./WineLog";

type Pane = "today" | "week" | "ideas" | "body";

export function HealthApp() {
  const health = useHealth();
  const [pane, setPane] = useState<Pane>(health.profile ? "today" : "body");
  return (
    <section className="health" data-screen={`health-${pane}`}>
      <nav className="recipe-nav health-nav" aria-label="Health">
        {(
          [
            ["today", "Today"],
            ["week", "Week"],
            ["ideas", "Ideas"],
            ["body", "Body"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={pane === id} onClick={() => setPane(id)}>
            {label}
          </button>
        ))}
      </nav>
      <People glance={pane === "today"} />
      {pane === "today" ? (
        <Today onBody={() => setPane("body")} />
      ) : pane === "week" ? (
        <Week />
      ) : pane === "ideas" ? (
        <Ideas onLogged={() => setPane("today")} />
      ) : (
        <Body key={health.person} onSaved={() => setPane("today")} />
      )}
    </section>
  );
}

function People({ glance }: { glance: boolean }) {
  const health = useHealth();
  return (
    <div className="health-together" role="group" aria-label="Person" data-screen="health-people">
      {health.glances.map((item) => (
        <button key={item.person} type="button" aria-pressed={health.person === item.person} onClick={() => health.choose(item.person)}>
          <span className="health-who">{item.label}</span>
          {glance ? <GlanceFigures item={item} /> : null}
        </button>
      ))}
    </div>
  );
}

function GlanceFigures({ item }: { item: Glance }) {
  const left = item.remaining;
  const figure = left === null ? item.eaten : Math.abs(left);
  const unit = left === null ? "kcal" : left < 0 ? "over" : "left";
  const weekPct = item.weekBudget ? Math.min(100, (item.weekUsed / item.weekBudget) * 100) : 0;
  return (
    <>
      <strong>{formatKcal(figure)}</strong>
      <span className="health-together-unit">{unit}</span>
      {item.weekBudget !== null ? (
        <div className="health-bar health-bar-thin" aria-hidden="true">
          <span style={{ width: `${weekPct}%` }} />
        </div>
      ) : null}
      <span className="health-quiet">
        {item.weekBudget !== null ? `${formatKcal(item.weekUsed)} / ${formatKcal(item.weekBudget)}` : `${formatKcal(item.weekUsed)} kcal`}
      </span>
    </>
  );
}

function Today({ onBody }: { onBody: () => void }) {
  const health = useHealth();
  const day = health.todayView;
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [wine, setWine] = useState(false);
  const [hit, setHit] = useState(false);
  const [treatHit, setTreatHit] = useState(false);

  useEffect(() => {
    if (!day || day.allowance <= 0) return;
    const landed = day.eaten > 0 && day.eaten <= day.allowance && day.eaten >= day.allowance * 0.9;
    if (!landed) return;
    const key = `health-hit-${day.date}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setHit(true);
    const timer = window.setTimeout(() => setHit(false), 1400);
    return () => window.clearTimeout(timer);
  }, [day]);

  const treatsEaten = day?.slots.find((slot) => slot.slot === "treats")?.eaten ?? 0;
  const treatsAllowance = day?.slots.find((slot) => slot.slot === "treats")?.allowance ?? 0;
  useEffect(() => {
    if (treatsEaten <= 0 || treatsEaten > treatsAllowance) return;
    setTreatHit(true);
    const timer = window.setTimeout(() => setTreatHit(false), 1200);
    return () => window.clearTimeout(timer);
  }, [treatsAllowance, treatsEaten]);

  const targeted = Boolean(health.energy && day.allowance > 0);
  const weekBudget = health.energy ? health.energy.daily * 7 : 0;
  const weekUsed = health.weekRows.reduce((sum, item) => sum + item.eaten, 0);
  const wineSlot = day.slots.find((slot) => slot.slot === "dinner" && !slot.skipped) ?? day.slots.find((slot) => slot.slot === "treats" && !slot.skipped);

  return (
    <div className="health-today">
      <div className="health-hero">
        {targeted ? <Ring allowance={day.allowance} eaten={day.eaten} celebrate={hit} /> : <EatenFigure eaten={day.eaten} />}
        {targeted ? <WeekMeter used={weekUsed} budget={weekBudget} /> : null}
        <p className="health-streaks">
          <span>
            <strong>{health.streak.logged}</strong> logged
          </span>
          <span>
            <strong>{health.streak.onTarget}</strong> on target
          </span>
        </p>
        {health.trend ? (
          <button type="button" className="health-weight" onClick={onBody}>
            {formatKg(health.trend.latest.kg)} kg
          </button>
        ) : null}
      </div>
      <div className="health-day-slots">
        {day.slots.map((slot) => (
          <SlotCard
            key={slot.slot}
            slot={slot}
            light={slot.slot === "lunch" && day.lightLunch}
            targeted={targeted}
            treatHit={slot.slot === "treats" && treatHit}
            treats={slot.slot === "treats" ? health.treats : []}
            showWine={wineSlot?.slot === slot.slot}
            onSkip={() => void health.toggleSlot(day.date, slot.slot)}
            onOpen={setEditing}
            onTreat={(treat) =>
              void health.saveEntry({
                id: newId("log"),
                date: day.date,
                time: londonNow().time,
                slot: "treats",
                name: treat.name,
                kcal: treat.kcal,
                treatId: treat.id,
                source: "app",
              })
            }
            onWine={() => setWine(true)}
          />
        ))}
        <QuickAdd day={day} />
      </div>
      {editing ? <EntrySheet entry={editing} onClose={() => setEditing(null)} /> : null}
      {wine ? <WineLog date={day.date} onClose={() => setWine(false)} /> : null}
    </div>
  );
}

function Ring({ allowance, eaten, celebrate }: { allowance: number; eaten: number; celebrate: boolean }) {
  const radius = 86;
  const circ = 2 * Math.PI * radius;
  const pct = allowance > 0 ? Math.min(1, eaten / allowance) : 0;
  const left = Math.round(allowance - eaten);
  return (
    <div
      className={celebrate ? "health-ring is-hit" : "health-ring"}
      data-over={left < 0 ? "true" : "false"}
      role="img"
      aria-label={left >= 0 ? `${formatKcal(left)} kcal left of ${formatKcal(allowance)}` : `${formatKcal(Math.abs(left))} kcal over ${formatKcal(allowance)}`}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle className="health-ring-track" cx="100" cy="100" r={radius} />
        <circle
          className="health-ring-arc"
          cx="100"
          cy="100"
          r={radius}
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
        />
      </svg>
      <div className="health-ring-copy">
        <strong>{formatKcal(Math.abs(left))}</strong>
        <span>{left >= 0 ? "kcal left" : "kcal over"}</span>
        <small>of {formatKcal(allowance)}</small>
      </div>
    </div>
  );
}

function WeekMeter({ used, budget }: { used: number; budget: number }) {
  const pct = budget > 0 ? Math.min(100, (used / budget) * 100) : 0;
  return (
    <div className="health-meter">
      <div className="health-bar" role="img" aria-label={`${formatKcal(used)} of ${formatKcal(budget)} kcal this week`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <p>
        <strong>{formatKcal(used)}</strong> / {formatKcal(budget)}
      </p>
    </div>
  );
}

function EatenFigure({ eaten }: { eaten: number }) {
  return (
    <p className="health-eaten">
      <strong>{formatKcal(eaten)}</strong>
      <span>kcal</span>
    </p>
  );
}

function SlotCard({
  slot,
  light,
  targeted,
  treatHit,
  treats,
  showWine,
  onSkip,
  onOpen,
  onTreat,
  onWine,
}: {
  slot: SlotView;
  light: boolean;
  targeted: boolean;
  treatHit: boolean;
  treats: { id: string; name: string; kcal: number }[];
  showWine: boolean;
  onSkip: () => void;
  onOpen: (entry: FoodEntry) => void;
  onTreat: (treat: { id: string; name: string; kcal: number }) => void;
  onWine: () => void;
}) {
  const treatsCard = targeted && slot.slot === "treats" && !slot.skipped;
  return (
    <section className={`health-slot${slot.skipped ? " is-skipped" : ""}${treatsCard ? " health-treats" : ""}${treatHit ? " is-hit" : ""}`}>
      <div className="health-slot-head">
        <h3>
          {slot.label}
          {light ? <em>Light</em> : null}
        </h3>
        {targeted && !treatsCard && !slot.skipped ? <p className="health-slot-kcal">{formatKcal(slot.allowance)} kcal</p> : null}
        {targeted ? (
          <button type="button" className="filter-chip" aria-pressed={slot.skipped} onClick={onSkip}>
            {slot.skipped ? "Eat" : "Skip"}
          </button>
        ) : null}
      </div>
      {treatsCard ? (
        <p className="health-treats-figure">
          <strong>{formatKcal(Math.max(0, slot.remaining))}</strong>
          <span>of {formatKcal(slot.allowance)} kcal</span>
        </p>
      ) : null}
      {targeted && !slot.skipped && !treatsCard ? <MiniBar eaten={slot.eaten} allowance={slot.allowance} /> : null}
      {treatsCard && treats.length > 0 ? (
        <div className="health-chips">
          {treats.map((treat) => (
            <button key={treat.id} type="button" className="health-chip" onClick={() => onTreat(treat)}>
              {treat.name}
              <span>{formatKcal(treat.kcal)}</span>
            </button>
          ))}
        </div>
      ) : null}
      {slot.items.length > 0 ? (
        <ul className="health-entries">
          {slot.items.map((entry) => (
            <li key={entry.id}>
              <button type="button" onClick={() => onOpen(entry)}>
                <span>{entry.name}</span>
                <span>{formatKcal(entry.kcal)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {showWine ? (
        <button type="button" className="btn btn-quiet health-wine-btn" onClick={onWine}>
          Wine
        </button>
      ) : null}
    </section>
  );
}

function MiniBar({ eaten, allowance }: { eaten: number; allowance: number }) {
  if (allowance <= 0) return null;
  const pct = Math.min(100, (eaten / allowance) * 100);
  return (
    <div className="health-bar health-bar-thin" aria-hidden="true">
      <span style={{ width: `${pct}%` }} data-over={eaten > allowance ? "true" : "false"} />
    </div>
  );
}

function QuickAdd({ day }: { day: DayView }) {
  const health = useHealth();
  const active = day.slots.filter((slot) => !slot.skipped).map((slot) => slot.slot);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [slot, setSlot] = useState<Slot>(defaultSlot(londonNow().hour, active));

  const log = (both: boolean) => {
    const amount = Number(kcal);
    if (!name.trim() || !Number.isFinite(amount) || amount < 0) {
      health.reportError("Enter a name and the kcal.");
      return;
    }
    const entry = (id: string): FoodEntry => ({
      id,
      date: day.date,
      time: londonNow().time,
      slot,
      name: name.trim(),
      kcal: Math.round(amount),
      source: "app",
    });
    if (both) void health.logBoth(() => entry(newId("log")));
    else void health.saveEntry(entry(newId("log")));
    setName("");
    setKcal("");
  };

  return (
    <form
      className="health-quick"
      onSubmit={(event) => {
        event.preventDefault();
        log(false);
      }}
    >
      <div className="health-quick-row">
        <label className="field">
          <span>Food</span>
          <input aria-label="Food" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>kcal</span>
          <input aria-label="kcal" inputMode="numeric" value={kcal} onChange={(event) => setKcal(event.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary">
          Add
        </button>
        {slot === "dinner" ? (
          <button type="button" className="btn btn-quiet" onClick={() => log(true)}>
            Both
          </button>
        ) : null}
      </div>
      <div className="health-chips" role="group" aria-label="Meal">
        {SLOTS.map((id) => (
          <button key={id} type="button" className="filter-chip" aria-pressed={slot === id} onClick={() => setSlot(id)}>
            {SLOT_LABEL[id]}
          </button>
        ))}
      </div>
    </form>
  );
}

function EntrySheet({ entry, onClose }: { entry: FoodEntry; onClose: () => void }) {
  const health = useHealth();
  const [draft, setDraft] = useState(entry);
  const save = () => {
    if (!draft.name.trim() || draft.kcal < 0) {
      health.reportError("Enter a name and the kcal.");
      return;
    }
    void health.saveEntry({ ...draft, name: draft.name.trim(), kcal: Math.round(Number(draft.kcal) || 0) }).then(onClose);
  };
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="picker-sheet health-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Edit"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="sheet-grab" aria-hidden="true" />
        <label className="field">
          <span>Name</span>
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <div className="editor-row">
          <label className="field">
            <span>kcal</span>
            <input inputMode="numeric" value={draft.kcal} onChange={(event) => setDraft({ ...draft, kcal: Number(event.target.value) })} />
          </label>
          <label className="field">
            <span>Quantity</span>
            <input value={draft.quantity ?? ""} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} />
          </label>
        </div>
        <div className="editor-row">
          <label className="field">
            <span>Date</span>
            <input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
          </label>
          <label className="field">
            <span>Time</span>
            <input type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
          </label>
        </div>
        <div className="health-chips" role="group" aria-label="Meal">
          {SLOTS.map((id) => (
            <button key={id} type="button" className="filter-chip" aria-pressed={draft.slot === id} onClick={() => setDraft({ ...draft, slot: id })}>
              {SLOT_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="editor-row">
          <Macro label="Protein" value={draft.protein} onChange={(protein) => setDraft({ ...draft, protein })} />
          <Macro label="Carbs" value={draft.carbs} onChange={(carbs) => setDraft({ ...draft, carbs })} />
          <Macro label="Fat" value={draft.fat} onChange={(fat) => setDraft({ ...draft, fat })} />
        </div>
        <div className="health-sheet-actions">
          <button type="submit" className="btn btn-primary">
            Save
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              void health.deleteEntry(entry).then(onClose);
            }}
          >
            Delete
          </button>
        </div>
      </form>
    </div>
  );
}

function Macro({ label, value, onChange }: { label: string; value?: number; onChange: (value: number | undefined) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        inputMode="decimal"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
      />
    </label>
  );
}

function Week() {
  const health = useHealth();
  const rows = health.weekRows;
  const used = rows.reduce((sum, day) => sum + day.eaten, 0);
  const budget = health.energy ? health.energy.daily * 7 : 0;
  return (
    <div className="health-week" data-screen="health-week">
      {health.energy ? <WeekMeter used={used} budget={budget} /> : null}
      <ul className="health-week-list">
        {rows.map((day) => {
          const pct = day.allowance ? Math.min(100, (day.eaten / day.allowance) * 100) : 0;
          return (
            <li key={day.date} className={day.date === health.today ? "is-today" : ""}>
              <div>
                <p>
                  {formatDay(day.date)}
                  {day.higher ? <em>Higher</em> : null}
                </p>
                {day.allowance !== null ? (
                  <div className="health-bar health-bar-thin" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} data-over={day.eaten > day.allowance ? "true" : "false"} />
                  </div>
                ) : null}
                <p className="health-quiet">
                  {day.allowance !== null ? `${formatKcal(day.eaten)} / ${formatKcal(day.allowance)}` : `${formatKcal(day.eaten)} kcal`}
                </p>
              </div>
              {health.energy ? (
                <button type="button" className="filter-chip" aria-pressed={day.higher} onClick={() => void health.toggleHigher(day.date)}>
                  Higher
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Ideas({ onLogged }: { onLogged: () => void }) {
  const health = useHealth();
  useEffect(() => {
    void health.ensureNutrition(health.recipes);
  }, [health]);
  const day = health.todayView;
  return (
    <ul className="health-ideas">
      {health.ideas.map((idea) => (
        <li key={idea.recipeId}>
          <div>
            <p>{idea.name}</p>
            <p className="health-quiet">
              {formatServings(idea.servings)} · {formatKcal(idea.kcal)} kcal
              {idea.grams ? ` · ${idea.grams} g` : ""}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              void health
                .logBoth((person) => {
                  const glance = health.glances.find((item) => item.person === person);
                  const portion = ownPortion(idea.kcalPerServing, idea.gramsPerServing, glance?.remaining ?? null);
                  return {
                    id: newId("log"),
                    date: health.today,
                    time: londonNow().time,
                    slot: "dinner",
                    name: idea.name,
                    quantity: formatServings(portion.servings),
                    grams: portion.grams,
                    kcal: portion.kcal,
                    recipeId: idea.recipeId,
                    servings: portion.servings,
                    source: "app",
                  };
                })
                .then(onLogged);
            }}
          >
            Both
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const slot = day?.slots.find((item) => item.slot === "dinner" && !item.skipped)?.slot ?? day?.slots.find((item) => !item.skipped)?.slot ?? "dinner";
              void health
                .saveEntry({
                  id: newId("log"),
                  date: health.today,
                  time: londonNow().time,
                  slot,
                  name: idea.name,
                  quantity: formatServings(idea.servings),
                  grams: idea.grams,
                  kcal: idea.kcal,
                  recipeId: idea.recipeId,
                  servings: idea.servings,
                  source: "app",
                })
                .then(onLogged);
            }}
          >
            Log
          </button>
        </li>
      ))}
    </ul>
  );
}

function Body({ onSaved }: { onSaved: () => void }) {
  const health = useHealth();
  const person = health.person;
  const defaults = defaultPatterns(person);
  const [sex, setSex] = useState<Sex>(health.profile?.sex ?? (person === "grace" ? "female" : "male"));
  const [age, setAge] = useState(health.profile ? String(health.profile.age) : "");
  const [height, setHeight] = useState(health.profile ? String(health.profile.heightCm) : "");
  const [weight, setWeight] = useState(health.profile ? String(health.profile.weightKg) : "");
  const [activity, setActivity] = useState<Activity>(health.profile?.activity ?? "moderate");
  const [target, setTarget] = useState(health.profile ? String(health.profile.targetWeightKg) : "");
  const [loss, setLoss] = useState(health.profile?.lossKgPerWeek ?? 0.5);
  const [work, setWork] = useState<DayPattern>(health.profile?.work ?? defaults.work);
  const [rest, setRest] = useState<DayPattern>(health.profile?.rest ?? defaults.rest);
  const [weighDate, setWeighDate] = useState(health.today);
  const [weighKg, setWeighKg] = useState("");
  const [treatName, setTreatName] = useState("");
  const [treatKcal, setTreatKcal] = useState("");
  const [kgHit, setKgHit] = useState("");

  useEffect(() => {
    const lost = health.trend?.lostKg ?? 0;
    if (lost < 1) return;
    const key = `health-kg-${lost}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setKgHit(`${lost} kg`);
    const timer = window.setTimeout(() => setKgHit(""), 1600);
    return () => window.clearTimeout(timer);
  }, [health.trend?.lostKg]);

  const save = () => {
    const ageN = Number(age);
    const heightN = Number(height);
    const weightN = Number(weight);
    const targetN = Number(target);
    if (!ageN || !heightN || !weightN || !targetN) {
      health.reportError("Enter age, height, weight and target.");
      return;
    }
    void health
      .saveProfile({
        schema: 1,
        updatedAt: new Date().toISOString(),
        sex,
        age: ageN,
        heightCm: heightN,
        weightKg: weightN,
        activity,
        targetWeightKg: targetN,
        lossKgPerWeek: loss,
        work,
        rest,
        treats: health.treats,
      })
      .then(onSaved);
  };

  return (
    <form
      className="health-body"
      data-screen="health-body"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {health.energy ? (
        <div className="budget-figures">
          <div className="budget-figure">
            <strong>{formatKcal(health.energy.daily)}</strong>
            <span>a day</span>
          </div>
          <div className="budget-figure">
            <strong>{formatKcal(health.energy.daily * 7)}</strong>
            <span>a week</span>
          </div>
        </div>
      ) : null}
      <div className="health-seg" role="group" aria-label="Sex">
        {(
          [
            ["male", "Male"],
            ["female", "Female"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={sex === id} onClick={() => setSex(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="editor-row">
        <Field label="Age" value={age} onChange={setAge} />
        <Field label="Height" suffix="cm" value={height} onChange={setHeight} />
        <Field label="Weight" suffix="kg" value={weight} onChange={setWeight} />
      </div>
      <label className="field">
        <span>Activity</span>
        <select value={activity} onChange={(event) => setActivity(event.target.value as Activity)}>
          {ACTIVITIES.map((id) => (
            <option key={id} value={id}>
              {ACTIVITY_LABEL[id]}
            </option>
          ))}
        </select>
      </label>
      <div className="editor-row">
        <Field label="Target" suffix="kg" value={target} onChange={setTarget} />
        <div className="field">
          <span>Loss</span>
          <div className="health-stepper">
            <button type="button" onClick={() => setLoss((value) => Math.max(0.25, Math.round((value - 0.25) * 100) / 100))} aria-label="Slower">
              −
            </button>
            <span>{loss} kg</span>
            <button type="button" onClick={() => setLoss((value) => Math.min(1, Math.round((value + 0.25) * 100) / 100))} aria-label="Faster">
              +
            </button>
          </div>
        </div>
      </div>
      <PatternEditor label="Work days" pattern={work} onChange={setWork} />
      <PatternEditor label="Other days" pattern={rest} onChange={setRest} />
      <button type="submit" className="btn btn-primary">
        Save
      </button>

      <div className="health-weight-log">
        {kgHit ? <p className="health-moment">{kgHit}</p> : null}
        {health.trend && health.trend.points.length > 1 ? <Spark points={health.trend.points.map((point) => point.kg)} /> : null}
        {health.trend ? (
          <p className="health-quiet">
            {formatKg(health.trend.latest.kg)} kg
            {health.trend.deltaKg !== 0 ? ` · ${health.trend.deltaKg > 0 ? "+" : ""}${formatKg(health.trend.deltaKg)} kg` : ""}
          </p>
        ) : null}
        <div className="editor-row">
          <label className="field">
            <span>Date</span>
            <input type="date" value={weighDate} onChange={(event) => setWeighDate(event.target.value)} />
          </label>
          <label className="field">
            <span>kg</span>
            <input inputMode="decimal" value={weighKg} onChange={(event) => setWeighKg(event.target.value)} />
          </label>
        </div>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            const kg = Number(weighKg);
            if (!weighDate || !Number.isFinite(kg) || kg <= 0) {
              health.reportError("Enter a weight.");
              return;
            }
            void health.logWeight(weighDate, kg);
            setWeighKg("");
          }}
        >
          Log weight
        </button>
        <ul className="health-entries">
          {[...health.weights].sort((a, b) => b.date.localeCompare(a.date)).map((entry) => (
            <li key={entry.id}>
              <span>
                {formatDay(entry.date)} · {formatKg(entry.kg)} kg
              </span>
              <button type="button" onClick={() => void health.deleteWeight(entry.id)} aria-label={`Delete ${entry.date}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="health-treat-editor">
        <h3>Treats</h3>
        <div className="editor-row">
          <label className="field grow">
            <span>Name</span>
            <input value={treatName} onChange={(event) => setTreatName(event.target.value)} />
          </label>
          <Field label="kcal" value={treatKcal} onChange={setTreatKcal} />
        </div>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            const kcal = Number(treatKcal);
            if (!treatName.trim() || !Number.isFinite(kcal) || kcal < 0) {
              health.reportError("Enter a name and the kcal.");
              return;
            }
            void health.saveTreat(treatName, kcal);
            setTreatName("");
            setTreatKcal("");
          }}
        >
          Save treat
        </button>
        <ul className="health-entries">
          {health.treats.map((treat) => (
            <li key={treat.id}>
              <span>
                {treat.name} · {formatKcal(treat.kcal)} kcal
              </span>
              <button type="button" onClick={() => void health.deleteTreat(treat.id)} aria-label={`Delete ${treat.name}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}

function PatternEditor({ label, pattern, onChange }: { label: string; pattern: DayPattern; onChange: (pattern: DayPattern) => void }) {
  const toggle = (slot: Slot) => {
    const has = pattern.slots.includes(slot);
    if (has && pattern.slots.length === 1) return;
    const slots = has ? pattern.slots.filter((item) => item !== slot) : SLOTS.filter((item) => item === slot || pattern.slots.includes(item));
    onChange({ ...pattern, slots });
  };
  return (
    <fieldset className="health-pattern">
      <legend>{label}</legend>
      <div className="health-chips">
        {SLOTS.map((slot) => (
          <button key={slot} type="button" className="filter-chip" aria-pressed={pattern.slots.includes(slot)} onClick={() => toggle(slot)}>
            {SLOT_LABEL[slot]}
          </button>
        ))}
        <button type="button" className="filter-chip" aria-pressed={pattern.lightLunch} onClick={() => onChange({ ...pattern, lightLunch: !pattern.lightLunch })}>
          Light lunch
        </button>
      </div>
    </fieldset>
  );
}

function Field({ label, suffix, value, onChange }: { label: string; suffix?: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>
        {label}
        {suffix ? ` (${suffix})` : ""}
      </span>
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Spark({ points }: { points: number[] }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const width = 280;
  const height = 72;
  const d = points
    .map((kg, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = height - ((kg - min) / span) * (height - 12) - 6;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg className="health-spark" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function formatServings(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded === 1 ? "1 serving" : `${text} servings`;
}

export function logRecipePortion(recipe: Recipe, servings: number, kcal: number, grams: number | undefined, slot: Slot, date: string): FoodEntry {
  return {
    id: newId("log"),
    date,
    time: londonNow().time,
    slot,
    name: recipe.name,
    quantity: formatServings(servings),
    grams,
    kcal,
    recipeId: recipe.id,
    servings,
    source: "app",
  };
}
