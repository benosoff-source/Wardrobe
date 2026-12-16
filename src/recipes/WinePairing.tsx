import { useLife } from "../life/Life";
import { useOpenWine } from "../life/openWine";
import type { Recipe } from "../life/types";
import { pairRecipe, type Pairing } from "./pairing";

export function WinePairing({ recipe }: { recipe: Recipe }) {
  const life = useLife();
  const openWine = useOpenWine();
  return <WinePairingList pairing={pairRecipe(recipe, life.cellar.wines)} onOpen={openWine} />;
}

export function WinePairingList({ pairing, onOpen }: { pairing: Pairing; onOpen: (id: string) => void }) {
  return (
    <section className="wine-pairing" aria-label="Wine pairing">
      <h3>Wine pairing</h3>
      {pairing.style ? <p className="pairing-style">{pairing.style}</p> : null}
      {pairing.note ? <p className="pairing-note">{pairing.note}</p> : null}
      {pairing.wines.length > 0 ? (
        <ul className="pairing-list">
          {pairing.wines.map((wine) => (
            <li key={wine.id}>
              <button type="button" className="pairing-hit" onClick={() => onOpen(wine.id)}>
                <strong>{wine.name}</strong>
                {wine.meta ? <span>{wine.meta}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function CoursePairing({ pairing, onOpen }: { pairing: Pairing; onOpen: (id: string) => void }) {
  const wine = pairing.wines[0];
  if (!wine && pairing.style) return <p className="menu-wine">{pairing.style}</p>;
  if (!wine) return null;
  return (
    <button type="button" className="menu-wine" onClick={() => onOpen(wine.id)}>
      {wine.name}
    </button>
  );
}
