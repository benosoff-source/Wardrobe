import { useRef, useState } from "react";
import { useLife } from "../life/Life";
import type { Person } from "../logic/person";
import { figureKey, type FigureLook } from "./figureLook";
import { IllustratedFigure, type FigureView } from "./illustratedFigure";

export type { FigureLook };

const FIGURE_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

export function figureView(turn: number): FigureView {
  const full = Math.PI * 2;
  const angle = ((turn % full) + full) % full;
  if (angle < Math.PI / 4 || angle >= (7 * Math.PI) / 4) return "front";
  if (angle < (3 * Math.PI) / 4) return "side";
  if (angle < (5 * Math.PI) / 4) return "back";
  return "side";
}

export function Figure({
  look,
  caption,
  turn: held,
  person: chosen,
}: {
  look: FigureLook;
  caption?: string;
  turn?: number;
  person?: Person;
}) {
  const stored = useLife().person;
  const person = chosen ?? stored;
  const [turn, setTurn] = useState(0);
  const angle = held ?? turn;
  const drag = useRef<{ x: number; y: number; turn: number; active: boolean } | null>(null);
  const view = figureView(angle);
  const flip = view === "side" && ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) > Math.PI;

  const down = (event: React.PointerEvent<HTMLElement>) => {
    if (held != null) return;
    drag.current = { x: event.clientX, y: event.clientY, turn, active: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: React.PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || held != null) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.active) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      current.active = true;
    }
    event.preventDefault();
    setTurn(current.turn - dx * 0.012);
  };
  const up = () => {
    drag.current = null;
  };

  return (
    <figure
      className="figure"
      data-view={view}
      data-shoulders={person.body}
      data-skin={person.skin}
      data-hair={person.hair}
      data-beard={person.beard}
      data-glasses={person.glasses}
      data-face={person.face}
      data-tee={look.tee?.id ?? ""}
      data-knit={look.knit?.id ?? ""}
      data-mid={look.fleece?.id ?? ""}
      data-coat={look.coat?.id ?? ""}
      data-trim={look.knit && look.tee ? look.tee.id : ""}
      data-shoe={look.shoe?.id === "shoes-vivos" ? "vivo" : (look.shoe?.id ?? "")}
      style={FIGURE_STYLE}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <IllustratedFigure key={figureKey(look, person)} look={look} person={person} view={view} mirror={flip} caption={caption} />
    </figure>
  );
}
