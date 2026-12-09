import { useEffect, useState } from "react";

export type LookId = "press" | "yard" | "ledger" | "signal" | "hours";

export const LOOKS: Array<{ id: LookId; label: string }> = [
  { id: "press", label: "Press" },
  { id: "yard", label: "Yard" },
  { id: "ledger", label: "Ledger" },
  { id: "signal", label: "Signal" },
  { id: "hours", label: "Hours" },
];

function isLook(value: string | null): value is LookId {
  return value === "press" || value === "yard" || value === "ledger" || value === "signal" || value === "hours";
}

export function useLook(): [LookId | null, (next: LookId | null) => void] {
  const [look, setLookState] = useState<LookId | null>(() => {
    const query = new URLSearchParams(window.location.search).get("look");
    if (isLook(query)) return query;
    try {
      const saved = sessionStorage.getItem("app-look");
      if (isLook(saved)) return saved;
    } catch {
      /* The address bar still chooses. */
    }
    return null;
  });

  useEffect(() => {
    if (look) document.documentElement.dataset.look = look;
    else delete document.documentElement.dataset.look;
    try {
      if (look) sessionStorage.setItem("app-look", look);
      else sessionStorage.removeItem("app-look");
    } catch {
      /* The choice still holds for this visit. */
    }
  }, [look]);

  const setLook = (next: LookId | null) => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("look", next);
    else url.searchParams.delete("look");
    window.history.replaceState(null, "", url);
    setLookState(next);
  };

  return [look, setLook];
}
