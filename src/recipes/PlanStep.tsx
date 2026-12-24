import { useLayoutEffect, useRef, useState } from "react";

export type PlanStepTask = {
  id: string;
  time: string;
  text: string;
  done: boolean;
  anchor?: "serve" | "arrival";
};

function Pencil() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M9.2 3.2 L12.8 6.8 L6.2 13.4 H2.6 V9.8 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M8.2 4.2 L11.8 7.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg className="plan-step-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M6 3.5 L11 8 L6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StepCopy({ time, text, arrival, chevron }: { time: string; text: string; arrival: boolean; chevron: boolean }) {
  return (
    <>
      {time ? <span className="plan-step-time">{time} ·</span> : null}
      {arrival ? <span className="plan-step-time">Arrival ·</span> : null}
      <span className="plan-step-copy">{text}</span>
      {chevron ? <Chevron /> : null}
    </>
  );
}

export function PlanStep({
  task,
  recipeId,
  onToggle,
  onText,
  onOpen,
  onTime,
  onAnchor,
  onCommit,
}: {
  task: PlanStepTask;
  recipeId: string | null;
  onToggle: () => void;
  onText: (text: string) => void;
  onOpen: (recipeId: string) => void;
  onTime?: (time: string) => void;
  onAnchor?: (anchor: "serve" | "arrival") => void;
  onCommit?: (next: { text: string; time: string; anchor: "serve" | "arrival" }) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.text);
  const [timeDraft, setTimeDraft] = useState(task.time);
  const [anchorDraft, setAnchorDraft] = useState<"serve" | "arrival">(task.anchor === "arrival" ? "arrival" : "serve");
  const field = useRef<HTMLTextAreaElement>(null);
  const skipSave = useRef(false);
  const linked = Boolean(recipeId);
  const arrival = task.anchor === "arrival";

  useLayoutEffect(() => {
    const el = field.current;
    if (!editing || !el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [editing, draft]);

  useLayoutEffect(() => {
    const el = field.current;
    if (!editing || !el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [editing]);

  const startEdit = () => {
    setDraft(task.text);
    setTimeDraft(task.time);
    setAnchorDraft(task.anchor === "arrival" ? "arrival" : "serve");
    setEditing(true);
  };

  const commit = (value: string) => {
    setEditing(false);
    if (skipSave.current) {
      skipSave.current = false;
      setDraft(task.text);
      setTimeDraft(task.time);
      setAnchorDraft(task.anchor === "arrival" ? "arrival" : "serve");
      return;
    }
    const currentAnchor = task.anchor === "arrival" ? "arrival" : "serve";
    if (onCommit) {
      if (value !== task.text || timeDraft !== task.time || anchorDraft !== currentAnchor) {
        onCommit({ text: value, time: timeDraft, anchor: anchorDraft });
      }
      return;
    }
    if (value !== task.text) onText(value);
    if (onTime && timeDraft !== task.time) onTime(timeDraft);
    if (onAnchor && anchorDraft !== currentAnchor) onAnchor(anchorDraft);
  };

  return (
    <li className={linked ? "plan-step is-linked" : "plan-step"}>
      <label className="plan-step-check">
        <input type="checkbox" checked={task.done} aria-label={`Done, ${task.text}`} onChange={onToggle} />
      </label>
      {editing ? (
        <div className="plan-step-edit-fields">
          <textarea
            ref={field}
            className="plan-step-input"
            value={draft}
            aria-label={`Edit ${task.text}`}
            rows={2}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && event.currentTarget.parentElement?.contains(next)) return;
              commit(draft);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              skipSave.current = true;
              setDraft(task.text);
              setEditing(false);
            }}
          />
          {onTime || onAnchor || onCommit ? (
            <div className="plan-step-edit-meta">
              {onTime || onCommit ? (
                <label className="field">
                  <span>Time</span>
                  <input
                    type="time"
                    value={timeDraft}
                    aria-label={`Time, ${task.text}`}
                    onChange={(event) => setTimeDraft(event.target.value)}
                    onBlur={(event) => {
                      const next = event.relatedTarget;
                      if (next instanceof Node && event.currentTarget.closest(".plan-step-edit-fields")?.contains(next)) return;
                      commit(draft);
                    }}
                  />
                </label>
              ) : null}
              {onAnchor || onCommit ? (
                <label className="field">
                  <select
                    value={anchorDraft}
                    aria-label={`Serving or arrival, ${task.text}`}
                    onChange={(event) => setAnchorDraft(event.target.value === "arrival" ? "arrival" : "serve")}
                    onBlur={(event) => {
                      const next = event.relatedTarget;
                      if (next instanceof Node && event.currentTarget.closest(".plan-step-edit-fields")?.contains(next)) return;
                      commit(draft);
                    }}
                  >
                    <option value="serve">Serving</option>
                    <option value="arrival">Arrival</option>
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : linked ? (
        <button type="button" className="plan-step-open" onClick={() => recipeId && onOpen(recipeId)}>
          <StepCopy time={task.time} text={task.text} arrival={arrival} chevron />
        </button>
      ) : (
        <span className="plan-step-static">
          <StepCopy time={task.time} text={task.text} arrival={arrival} chevron={false} />
        </span>
      )}
      {editing ? (
        <span className="plan-step-edit-gap" />
      ) : (
        <button
          type="button"
          className="plan-step-edit"
          aria-label={`Edit ${task.text}`}
          onClick={startEdit}
        >
          <Pencil />
        </button>
      )}
    </li>
  );
}
