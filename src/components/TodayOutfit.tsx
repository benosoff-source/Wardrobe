import {
  COATS,
  HATS,
  KNITS,
  MID_LAYERS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  type Item,
} from "../data/wardrobe";
import type { SavedLook } from "../life/looks";
import { lookVibe, outfitLine } from "../logic/outfit";
import { Figure, type FigureLook } from "./Figure";
import { Swatch } from "./Swatch";

function find<T extends Item>(list: T[], id: string | null): T | null {
  if (!id) return null;
  return list.find((item) => item.id === id) ?? null;
}

export function resolveLook(look: SavedLook): { line: string; items: Item[]; figure: FigureLook } {
  const legacyJacket = look.coatId === "coat-blouson";
  const movedMelange = !look.fleeceSkipped && look.fleeceId === "fleece-blue-melange";
  const wasLinen = !look.fleeceSkipped && look.fleeceId === "jacket-navy-linen";
  const trousers = find(TROUSERS, look.trouserId);
  const tee = find(TEES, look.teeId);
  const knitId = look.knitSkipped ? null : look.knitId || (movedMelange ? "knit-blue-melange-cardigan" : null);
  const knit = find(KNITS, knitId);
  const fleece = look.fleeceSkipped || movedMelange || wasLinen ? null : find(MID_LAYERS, legacyJacket ? "jacket-blouson" : look.fleeceId);
  const coat = find(COATS, wasLinen ? "coat-navy-mac" : look.coatSkipped || legacyJacket ? null : look.coatId);
  const hat = look.hatSkipped ? null : find(HATS, look.hatId);
  const shoe = find(SHOES, look.shoeId);
  const sock = find(SOCKS, look.sockId);
  const items = [trousers, tee, knit, fleece, coat, hat, shoe, sock].filter((item): item is Item => item != null);
  return {
    line: items.length ? outfitLine(items) : "Nothing chosen yet.",
    items,
    figure: { trousers, tee, knit, fleece, coat, hat, shoe, sock },
  };
}

export function TodayOutfit({
  look,
  when,
  onBack,
  onChange,
  onFresh,
}: {
  look: SavedLook;
  when: "today" | "tomorrow";
  onBack: () => void;
  onChange: () => void;
  onFresh: () => void;
}) {
  const resolved = resolveLook(look);
  return (
    <section className="today-outfit" data-screen="today">
      <div className="today-lead">
        <button type="button" className="btn btn-quiet today-back" onClick={onBack}>
          Back
        </button>
        {when === "today" ? <p className="eyebrow">This morning</p> : null}
        <h2 className="step-title">
          {when === "tomorrow" ? "Tomorrow's" : "Today's"} <em>outfit</em>
        </h2>
        <p className="lede">{look.name}</p>
        <p className="vibe">{lookVibe(look.group, resolved.figure.trousers ?? null, resolved.items)}</p>
      </div>
      <div className="today-figure">
        <Figure look={resolved.figure} caption={look.name} />
      </div>
      <div className="today-follow">
        <div className="finale-grid">
          {resolved.items.map((item) => (
            <div className="cell" key={item.id}>
              <Swatch item={item} labeled />
              <p>{item.name}</p>
            </div>
          ))}
        </div>
        <p className="finale-line">{resolved.line}</p>
        <div className="action-bar">
          <button type="button" className="btn btn-primary" onClick={onChange}>
            Change it
          </button>
          <button type="button" className="text-link today-fresh" onClick={onFresh}>
            Start fresh
          </button>
        </div>
      </div>
    </section>
  );
}
