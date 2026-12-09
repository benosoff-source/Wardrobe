import { useEffect, useMemo, useState } from "react";
import { isCoat, isSock, isTrouser, type Item } from "../data/wardrobe";
import { shoppingInsights, type ShopKind, type ShopLook, type ShopSuggestion } from "../logic/shop";
import { Figure } from "./Figure";
import { Swatch } from "./Swatch";

const KIND: Record<ShopKind, string> = {
  colour: "Colour",
  pattern: "Pattern",
  garment: "Cut",
};

function useWide(query = "(min-width: 740px)") {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setWide(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return wide;
}

function worn(look: ShopLook): Item[] {
  return [look.trousers, look.tee, look.knit, look.fleece, look.coat, look.hat, look.shoe, look.sock].filter((item): item is Item => item != null);
}

export function Shop() {
  const suggestions = useMemo(() => shoppingInsights(), []);
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const selectedId = picked ?? (wide ? suggestions[0]?.id ?? null : null);
  const selected = suggestions.find((item) => item.id === selectedId) ?? null;
  const showList = wide || !selected;

  return (
    <div className={wide ? "shop is-split" : "shop"} data-screen="shop">
      {showList ? (
        <div className="shop-list">
          <p className="eyebrow">The gaps</p>
          <h2 className="step-title">What to buy</h2>
          {suggestions.length === 0 ? (
            <p className="lede">The wardrobe already covers these colours and patterns.</p>
          ) : (
            <div className="shop-cards">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion.id}
                  type="button"
                  className={suggestion.id === selectedId ? "shop-card is-open" : "shop-card"}
                  aria-pressed={suggestion.id === selectedId}
                  data-suggestion={suggestion.id}
                  onClick={() => setPicked(suggestion.id)}
                >
                  <Swatch item={suggestion.piece} shape="square" />
                  <span className="shop-card-body">
                    <span className="shop-kind">{KIND[suggestion.kind]}</span>
                    <span className="tile-name">{suggestion.title}</span>
                    <span className="shop-why">{suggestion.why}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
      {selected ? <Detail suggestion={selected} onBack={wide ? null : () => setPicked(null)} /> : null}
    </div>
  );
}

function Detail({ suggestion, onBack }: { suggestion: ShopSuggestion; onBack: (() => void) | null }) {
  const items = worn(suggestion.look);
  return (
    <section className="shop-detail" data-detail={suggestion.id} aria-label={suggestion.title}>
      {onBack ? (
        <button type="button" className="btn btn-quiet today-back" onClick={onBack}>
          Back
        </button>
      ) : null}
      <p className="eyebrow">{KIND[suggestion.kind]}</p>
      <h2 className="step-title">{suggestion.title}</h2>
      <p className="lede">{suggestion.why}</p>
      <div className="shop-figure">
        <Figure
          look={{
            trousers: isTrouser(suggestion.look.trousers) ? suggestion.look.trousers : null,
            tee: suggestion.look.tee,
            knit: suggestion.look.knit,
            fleece: suggestion.look.fleece,
            coat: suggestion.look.coat && isCoat(suggestion.look.coat) ? suggestion.look.coat : null,
            hat: suggestion.look.hat,
            shoe: suggestion.look.shoe,
            sock: suggestion.look.sock && isSock(suggestion.look.sock) ? suggestion.look.sock : null,
          }}
          caption={suggestion.title}
        />
      </div>
      <ul className="shop-pieces">
        {items.map((item) => (
          <li key={item.id} className={item.id === suggestion.piece.id ? "is-new" : undefined}>
            <Swatch item={item} shape="square" />
            <span>{item.name}</span>
            {item.id === suggestion.piece.id ? <span className="shop-tag">To buy</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
