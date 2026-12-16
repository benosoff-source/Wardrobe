import { useLife } from "../life/Life";
import { useOpenWine } from "../life/openWine";
import type { Recipe } from "../life/types";
import { pairRecipe, type Pairing, type PairingWine } from "./pairing";

export function WinePairing({ recipe }: { recipe: Recipe }) {
  const life = useLife();
  const openWine = useOpenWine();
  return <WinePairingList pairing={pairRecipe(recipe, life.cellar.wines)} onOpen={openWine} />;
}

export function WinePairingList({ pairing, onOpen }: { pairing: Pairing; onOpen: (id: string) => void }) {
  if (!pairing.style && pairing.wines.length === 0) return null;
  return (
    <section className="wine-pairing" aria-label="Wine">
      <h3>Wine</h3>
      {pairing.style ? <p className="pairing-style">{pairing.style}</p> : null}
      {pairing.wines.length > 0 ? <PairingRows wines={pairing.wines} onOpen={onOpen} /> : null}
    </section>
  );
}

export function CoursePairing({ pairing, onOpen }: { pairing: Pairing; onOpen: (id: string) => void }) {
  const wine = pairing.wines[0];
  if (!wine && pairing.style) return <p className="pairing-style menu-wine">{pairing.style}</p>;
  if (!wine) return null;
  return <PairingRows wines={[wine]} onOpen={onOpen} />;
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
