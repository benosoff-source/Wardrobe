import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLife } from "../life/Life";
import { formatMeasure, isIngredientHeading } from "../life/measure";
import {
  defaultServeTime,
  formatPrepWhen,
  itemsForDay,
  mergePrepOrder,
  movePrepItem,
  normalizeClock,
  sameOrder,
  scheduleDay,
  timeList,
  type PrepDay,
  type TimedPrep,
} from "../life/prep";
import { addDays, isoDate } from "../life/plan";
import { applyArrivalTime } from "../life/partyTime";
import type { Recipe } from "../life/types";
import { recipeYieldLabel } from "./scale";

function dayLabel(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function scrollParent(): HTMLElement | null {
  const frame = document.querySelector("main.frame");
  if (frame instanceof HTMLElement) {
    const overflow = getComputedStyle(frame).overflowY;
    if (overflow === "auto" || overflow === "scroll") return frame;
  }
  return document.scrollingElement instanceof HTMLElement ? document.scrollingElement : null;
}

export function PrepList() {
  const life = useLife();
  const [date, setDate] = useState(() => isoDate(new Date()));
  const [open, setOpen] = useState<TimedPrep | null>(null);
  const day = life.prep.days[date] ?? { serveTime: "", order: [], done: [] };
  const serveTime = day.serveTime || defaultServeTime(date, life.plan, life.parties);
  const items = useMemo(
    () => itemsForDay(date, life.plan, life.parties, life.recipes, serveTime),
    [date, life.plan, life.parties, life.recipes, serveTime],
  );
  const showServe = items.some((item) => item.anchor === "serve");
  const partiesToday = life.parties.filter((party) => party.date === date);
  const arrivalTime = partiesToday.map((party) => party.arrivalTime ?? "").find(Boolean) ?? "";
  const automatic = useMemo(() => scheduleDay(items), [items]);
  const autoKeys = useMemo(() => automatic.map((item) => item.key), [automatic]);
  const order = useMemo(() => mergePrepOrder(day.order, autoKeys), [day.order, autoKeys]);
  const manual = day.order.length > 0 && !sameOrder(order, autoKeys);
  const shown = useMemo(() => {
    if (!manual) return automatic;
    const byKey = new Map(items.map((item) => [item.key, item]));
    return timeList(order.flatMap((key) => {
      const item = byKey.get(key);
      return item ? [item] : [];
    }));
  }, [automatic, items, manual, order]);
  const done = useMemo(() => new Set(day.done), [day.done]);
  const openRecipe = open ? life.recipes.find((recipe) => recipe.id === open.recipeId) ?? null : null;

  const saveDay = (patch: Partial<PrepDay>) => {
    const current = life.prep.days[date] ?? { serveTime: "", order: [], done: [] };
    void life.savePrep({
      ...life.prep,
      days: { ...life.prep.days, [date]: { ...current, ...patch } },
    });
  };

  return (
    <section data-screen="prep">
        <div className="library-head prep-head">
        <div>
          <h2 className="step-title">Prep</h2>
          <p className="prep-day">{dayLabel(date)}</p>
        </div>
        <div className="action-bar">
          <button type="button" className="btn btn-quiet" onClick={() => setDate(addDays(date, -1))}>
            Previous day
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setDate(addDays(date, 1))}>
            Next day
          </button>
        </div>
      </div>
      {partiesToday.length > 0 || showServe ? (
        <div className="editor-row party-times">
          {partiesToday.length > 0 ? (
            <label className="field prep-serve">
              <span>Arrival</span>
              <input
                type="time"
                value={arrivalTime}
                onChange={(event) => {
                  const next = event.target.value;
                  for (const party of partiesToday) void life.saveParty(applyArrivalTime(party, next));
                }}
              />
            </label>
          ) : null}
          {showServe ? (
            <label className="field prep-serve">
              <span>Serving</span>
              <input
                type="time"
                value={serveTime}
                onChange={(event) => saveDay({ serveTime: normalizeClock(event.target.value) })}
              />
            </label>
          ) : null}
        </div>
      ) : null}
      <PrepRows
        date={date}
        items={shown}
        done={done}
        onToggle={(key) => {
          const next = new Set(day.done);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          saveDay({ done: [...next] });
        }}
        onOpen={setOpen}
        onReorder={(from, to) => saveDay({ order: movePrepItem(shown.map((item) => item.key), from, to) })}
      />
      {open ? (
        <PrepSheet
          recipe={openRecipe}
          stepId={open.stepId}
          label={open.label}
          detail={open.text}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </section>
  );
}

function prepKicker(item: TimedPrep, date: string): string {
  const when = formatPrepWhen(item.start, date);
  const arrival = item.arrival ? " · Arrival" : "";
  const dish = item.recipeName && !item.text.startsWith(item.recipeName) ? ` · ${item.recipeName}` : "";
  return item.occasion ? `${when}${arrival} · ${item.occasion}${dish}` : `${when}${arrival}${dish}`;
}

function PrepCopy({ item, date, ticked }: { item: TimedPrep; date: string; ticked: boolean }) {
  return (
    <>
      <span className="prep-kicker">{prepKicker(item, date)}</span>
      <span className={ticked ? "plan-step-copy prep-text is-done" : "plan-step-copy prep-text"}>{item.label}</span>
    </>
  );
}

function PrepRows({
  date,
  items,
  done,
  onToggle,
  onOpen,
  onReorder,
}: {
  date: string;
  items: TimedPrep[];
  done: Set<string>;
  onToggle: (key: string) => void;
  onOpen: (item: TimedPrep) => void;
  onReorder: (from: number, to: number) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; height: number } | null>(null);

  useEffect(() => {
    const root = list.current;
    if (!root) return;
    let active: {
      pointerId: number;
      from: number;
      to: number;
      originY: number;
      scrollTop: number;
      height: number;
      tops: number[];
      heights: number[];
    } | null = null;

    const scrollerTop = () => {
      const scroller = scrollParent();
      return scroller ? scroller.scrollTop : window.scrollY;
    };

    const onDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const handle = target.closest<HTMLElement>("[data-prep-handle]");
      if (!handle || !root.contains(handle)) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const row = handle.closest<HTMLElement>("[data-prep-index]");
      if (!row) return;
      event.preventDefault();
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        /* The pointer can already be gone. */
      }
      const rows = [...root.querySelectorAll<HTMLElement>("[data-prep-index]")];
      const from = Number(row.dataset.prepIndex);
      const height = row.getBoundingClientRect().height;
      active = {
        pointerId: event.pointerId,
        from,
        to: from,
        originY: event.clientY,
        scrollTop: scrollerTop(),
        height,
        tops: rows.map((el) => el.getBoundingClientRect().top),
        heights: rows.map((el) => el.getBoundingClientRect().height),
      };
      setDrag({ from, to: from, dy: 0, height });
    };

    const onMove = (event: PointerEvent) => {
      if (!active || event.pointerId !== active.pointerId) return;
      event.preventDefault();
      const delta = scrollerTop() - active.scrollTop;
      let to = 0;
      for (let index = 0; index < active.tops.length; index += 1) {
        const mid = active.tops[index] - delta + active.heights[index] / 2;
        if (event.clientY > mid) to = index;
      }
      active.to = to;
      setDrag({ from: active.from, to, dy: event.clientY - active.originY + delta, height: active.height });
      const scroller = scrollParent();
      if (event.clientY < 96) {
        if (scroller) scroller.scrollTop -= 16;
        else window.scrollBy(0, -16);
      } else if (event.clientY > window.innerHeight - 96) {
        if (scroller) scroller.scrollTop += 16;
        else window.scrollBy(0, 16);
      }
    };

    const finish = (event: PointerEvent) => {
      if (!active || event.pointerId !== active.pointerId) return;
      const { from, to } = active;
      active = null;
      setDrag(null);
      if (from !== to) onReorderRef.current(from, to);
    };

    root.addEventListener("pointerdown", onDown, { capture: true, passive: false });
    root.addEventListener("pointermove", onMove, { capture: true, passive: false });
    root.addEventListener("pointerup", finish, true);
    root.addEventListener("pointercancel", finish, true);
    return () => {
      root.removeEventListener("pointerdown", onDown, true);
      root.removeEventListener("pointermove", onMove, true);
      root.removeEventListener("pointerup", finish, true);
      root.removeEventListener("pointercancel", finish, true);
    };
  }, []);

  return (
    <ul className={drag ? "tick-list prep-list is-dragging" : "tick-list prep-list"} ref={list}>
      {items.map((item, index) => {
        const ticked = done.has(item.key);
        let shift = 0;
        if (drag && index !== drag.from) {
          if (drag.to > drag.from && index > drag.from && index <= drag.to) shift = -drag.height;
          else if (drag.to < drag.from && index < drag.from && index >= drag.to) shift = drag.height;
        }
        const lifted = drag?.from === index;
        const transform = lifted ? `translateY(${drag.dy}px)` : shift ? `translateY(${shift}px)` : undefined;
        return (
          <li
            key={item.key}
            data-prep-index={index}
            className={["prep-step", ticked ? "is-done" : "", lifted ? "is-lifted" : ""].filter(Boolean).join(" ")}
            style={transform ? { transform } : undefined}
          >
            <button type="button" className="prep-handle" data-prep-handle="" aria-label={`Reorder ${item.label}`}>
              <Grip />
            </button>
            <label className="plan-step-check">
              <input
                type="checkbox"
                checked={ticked}
                aria-label={`Done, ${item.occasion}: ${item.label}`}
                onChange={() => onToggle(item.key)}
              />
            </label>
            <button type="button" className="plan-step-open" onClick={() => onOpen(item)}>
              <PrepCopy item={item} date={date} ticked={ticked} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Grip() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path d="M3 4.5 H13 M3 8 H13 M3 11.5 H13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PrepSheet({
  recipe,
  stepId,
  label,
  detail,
  onClose,
}: {
  recipe: Recipe | null;
  stepId: string;
  label: string;
  detail: string;
  onClose: () => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  const step = useRef<HTMLLIElement>(null);
  const focusIndex = recipe ? recipe.steps.findIndex((item) => item.id === stepId) : -1;
  const stepText = focusIndex >= 0 ? recipe?.steps[focusIndex]?.text ?? "" : "";
  const showDetail = detail.trim() !== stepText.trim();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useLayoutEffect(() => {
    const list = body.current;
    const el = step.current;
    if (!list || !el) return;
    const place = () => {
      const listRect = list.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      list.scrollTop += elRect.top - listRect.top - list.clientHeight / 2 + elRect.height / 2;
    };
    place();
    const frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [recipe?.id, stepId]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="picker-sheet prep-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={recipe?.name ?? label}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-grab" aria-hidden="true" />
        <button type="button" className="back-btn" onClick={onClose}>
          Close
        </button>
        <h2 className="sheet-title">{recipe?.name ?? label}</h2>
        <div className="prep-sheet-body" ref={body}>
          {showDetail ? <p className="prep-detail">{detail}</p> : null}
          {recipe && recipeYieldLabel(recipe) ? <p className="prep-servings">{recipeYieldLabel(recipe)}</p> : null}
          {recipe ? <h3>Ingredients</h3> : null}
          {recipe ? (
          <ul className="tick-list">
            {recipe.ingredients.map((ingredient) =>
              isIngredientHeading(ingredient) ? (
                <li key={ingredient.id} className="ingredient-heading">
                  <span>{ingredient.item}</span>
                </li>
              ) : (
                <li key={ingredient.id}>
                  <span>
                    {formatMeasure(ingredient.quantity, ingredient.unit)} {ingredient.item}
                  </span>
                </li>
              ),
            )}
          </ul>
          ) : null}
          {recipe ? <h3>Method</h3> : null}
          {recipe ? (
          <ol className="method">
            {recipe.steps.map((item, index) => (
              <li
                key={item.id}
                ref={index === focusIndex ? step : undefined}
                className={index === focusIndex ? "is-current" : undefined}
                aria-current={index === focusIndex ? "step" : undefined}
              >
                {item.text}
              </li>
            ))}
          </ol>
          ) : null}
          {recipe?.notes ? <p>{recipe.notes}</p> : null}
          {recipe?.sourceUrl ? (
            <p>
              <a href={recipe.sourceUrl}>Source</a>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
