import { useLayoutEffect, useRef, useState } from "react";

export type PlanStepTask = {
  id: string;
  time: string;
  text: string;
  done: boolean;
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

function StepCopy({ time, text, chevron }: { time: string; text: string; chevron: boolean }) {
  return (
    <>
      {time ? <span className="plan-step-time">{time} ·</span> : null}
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
}: {
  task: PlanStepTask;
  recipeId: string | null;
  onToggle: () => void;
  onText: (text: string) => void;
  onOpen: (recipeId: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.text);
  const field = useRef<HTMLTextAreaElement>(null);
  const skipSave = useRef(false);
  const linked = Boolean(recipeId);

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

  const commit = (value: string) => {
    setEditing(false);
    if (skipSave.current) {
      skipSave.current = false;
      setDraft(task.text);
      return;
    }
    if (value !== task.text) onText(value);
  };

  return (
    <li className={linked ? "plan-step is-linked" : "plan-step"}>
      <label className="plan-step-check">
        <input type="checkbox" checked={task.done} aria-label={`Done, ${task.text}`} onChange={onToggle} />
      </label>
      {editing ? (
        <textarea
          ref={field}
          className="plan-step-input"
          value={draft}
          aria-label={`Edit ${task.text}`}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            skipSave.current = true;
            setDraft(task.text);
            setEditing(false);
          }}
        />
      ) : linked ? (
        <button type="button" className="plan-step-open" onClick={() => recipeId && onOpen(recipeId)}>
          <StepCopy time={task.time} text={task.text} chevron />
        </button>
      ) : (
        <span className="plan-step-static">
          <StepCopy time={task.time} text={task.text} chevron={false} />
        </span>
      )}
      {editing ? (
        <span className="plan-step-edit-gap" />
      ) : (
        <button
          type="button"
          className="plan-step-edit"
          aria-label={`Edit ${task.text}`}
          onClick={() => {
            setDraft(task.text);
            setEditing(true);
          }}
        >
          <Pencil />
        </button>
      )}
    </li>
  );
}
