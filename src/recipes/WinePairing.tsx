import { useEffect, useState } from "react";
import { useLife } from "../life/Life";
import { useOpenWine } from "../life/openWine";
import type { Recipe, WineSide } from "../life/types";
import { pairMeal, type ColourPairings, type PairingWine } from "./pairing";

export function WinePairing({ recipe, withRecipes = [] }: { recipe: Recipe; withRecipes?: Recipe[] }) {
  const life = useLife();
  const openWine = useOpenWine();
  const meal = pairMeal([recipe, ...withRecipes], life.cellar.wines);
  return <WinePairingList meal={meal} onOpen={openWine} />;
}

export function WinePairingList({ menu, meal, onOpen }: { menu?: boolean; meal: ColourPairings; onOpen: (id: string) => void }) {
  const [colour, setColour] = useState<WineSide>(meal.prefer);
  useEffect(() => setColour(meal.prefer), [meal.prefer]);
  const pairing = meal[colour];
  const wines = menu ? pairing.wines.slice(0, 1) : pairing.wines;
  if (!pairing.style && wines.length === 0 && meal.red.wines.length === 0 && meal.white.wines.length === 0 && !meal.red.style && !meal.white.style) {
    return null;
  }
  return (
    <section className={menu ? "course-wine" : "wine-pairing"} aria-label="Wine">
      {menu ? null : <h3>Wine</h3>}
      <div className="segment wine-switch" role="group" aria-label="Colour">
        <button type="button" aria-pressed={colour === "red"} onClick={() => setColour("red")}>
          Red
        </button>
        <button type="button" aria-pressed={colour === "white"} onClick={() => setColour("white")}>
          White
        </button>
      </div>
      {pairing.style ? <p className="pairing-style">{pairing.style}</p> : null}
      {wines.length > 0 ? <PairingRows wines={wines} onOpen={onOpen} /> : null}
    </section>
  );
}

export function CoursePairing({ meal, onOpen }: { meal: ColourPairings; onOpen: (id: string) => void }) {
  return <WinePairingList menu meal={meal} onOpen={onOpen} />;
}

function PairingRows({ wines, onOpen }: { wines: PairingWine[]; onOpen: (id: string) => void }) {
  return (
    <ul className="pairing-list">
      {wines.map((wine) => (
        <li key={wine.id}>
          <button type="button" className="pairing-hit" onClick={() => onOpen(wine.id)}>
            <span className="pairing-name">{wine.name}</span>
            {wine.tierLabel ? <span className="pairing-tier">{wine.tierLabel}</span> : null}
            {wine.note ? <span className="pairing-note">{wine.note}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
