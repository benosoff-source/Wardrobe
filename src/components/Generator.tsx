import { useMemo, useState } from "react";
import type { Item } from "../data/wardrobe";
import { useLife } from "../life/Life";
import type { SavedLook } from "../life/looks";
import { displayName } from "../logic/outfit";
import {
  CATEGORY_LABELS,
  OUTFIT_CATEGORIES,
  generateOutfit,
  type GeneratedOutfit,
  type OutfitCategory,
} from "../logic/generate";
import { Figure, type FigureLook } from "./Figure";
import { SaveOutfitBar, SavesProvider } from "./Looks";
import { Swatch } from "./Swatch";
import { resolveLook } from "./TodayOutfit";

const FAILED = "Couldn't make an outfit for this category.";

function piecesOf(outfit: GeneratedOutfit): Array<{ label: string; item: Item }> {
  const pieces: Array<{ label: string; item: Item }> = [
    { label: "Trousers", item: outfit.trousers },
    { label: "Top", item: outfit.tee },
  ];
  if (outfit.knit) pieces.push({ label: "Knit", item: outfit.knit });
  if (outfit.fleece) pieces.push({ label: outfit.fleece.jacket ? "Jacket" : "Fleece", item: outfit.fleece });
  if (outfit.coat) pieces.push({ label: "Coat", item: outfit.coat });
  if (outfit.hat) pieces.push({ label: "Hat", item: outfit.hat });
  pieces.push({ label: "Shoes", item: outfit.shoe }, { label: "Socks", item: outfit.sock });
  return pieces;
}

function figureOf(outfit: GeneratedOutfit): FigureLook {
  return {
    trousers: outfit.trousers,
    tee: outfit.tee,
    knit: outfit.knit,
    fleece: outfit.fleece,
    coat: outfit.coat,
    hat: outfit.hat,
    shoe: outfit.shoe,
    sock: outfit.sock,
  };
}

function draftOf(outfit: GeneratedOutfit, profile: SavedLook["profile"]): SavedLook {
  return {
    id: "",
    name: CATEGORY_LABELS[outfit.category],
    kind: "kept",
    date: null,
    profile,
    group: outfit.group,
    trouserId: outfit.trousers.id,
    teeId: outfit.tee.id,
    knitId: outfit.knit?.id ?? null,
    knitSkipped: outfit.knit == null,
    fleeceId: outfit.fleece?.id ?? null,
    fleeceSkipped: outfit.fleece == null,
    coatId: outfit.coat?.id ?? null,
    coatSkipped: outfit.coat == null,
    hatId: outfit.hat?.id ?? null,
    hatSkipped: outfit.hat == null,
    shoeId: outfit.shoe.id,
    sockId: outfit.sock.id,
    createdAt: "",
    updatedAt: "",
  };
}

let tweakNonce = 0;

function tweakLook(outfit: GeneratedOutfit, profile: SavedLook["profile"]): SavedLook {
  tweakNonce += 1;
  const now = new Date().toISOString();
  return {
    ...draftOf(outfit, profile),
    id: `generated-${outfit.signature}-${tweakNonce}`,
    createdAt: now,
    updatedAt: now,
  };
}

export function Generator({ onTweak }: { onTweak: (look: SavedLook) => void }) {
  const life = useLife();
  const [category, setCategory] = useState<OutfitCategory>("smart");
  const [salt, setSalt] = useState(0);
  const [avoid, setAvoid] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState(false);

  const result = useMemo(() => {
    try {
      return { outfit: generateOutfit(category, { salt, avoid }), message: null as string | null };
    } catch {
      return { outfit: null, message: FAILED };
    }
  }, [avoid, category, salt]);

  const pick = (next: OutfitCategory) => {
    setCategory(next);
    setSalt(0);
    setAvoid([]);
    setDismissed(false);
  };

  const another = () => {
    if (!result.outfit) return;
    setAvoid([result.outfit.signature]);
    setSalt((value) => value + 1);
    setDismissed(false);
  };

  const outfit = result.outfit;
  const showError = result.message != null && !dismissed;

  const store = (look: SavedLook) => {
    const rest = life.looks.filter((item) => item.profile !== life.profile || item.id !== look.id);
    const mine = rest.filter((item) => item.profile === life.profile);
    const others = life.looks.filter((item) => item.profile !== life.profile);
    void life.saveLooks([...others, ...mine, look]);
  };

  return (
    <section className="generate">
      <div className="segment generate-cats" role="group" aria-label="Category">
        {OUTFIT_CATEGORIES.map((value) => (
          <button key={value} type="button" aria-pressed={category === value} onClick={() => pick(value)}>
            {CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>
      {outfit ? (
        <SavesProvider
          looks={life.looks}
          diary={life.diary}
          profile={life.profile}
          current={draftOf(outfit, life.profile)}
          describe={resolveLook}
          initialName={CATEGORY_LABELS[outfit.category]}
          onSave={store}
          onLoad={() => undefined}
          onDelete={() => undefined}
        >
          <article className="finale generate-card" aria-live="polite">
            <h2 className="step-title">{CATEGORY_LABELS[outfit.category]}</h2>
            <div className="generate-body">
              <div className="generate-figure">
                <Figure look={figureOf(outfit)} caption={`${CATEGORY_LABELS[outfit.category]} outfit`} />
              </div>
              <div className="finale-grid">
                {piecesOf(outfit).map((piece) => (
                  <div className="cell" key={piece.item.id}>
                    <Swatch item={piece.item} labeled />
                    <p className="slot">{piece.label}</p>
                    <p>{displayName(piece.item)}</p>
                  </div>
                ))}
              </div>
            </div>
          </article>
          <div className="action-bar">
            <button type="button" className="btn generate-again" onClick={another}>
              Another outfit
            </button>
            <button type="button" className="btn generate-tweak" onClick={() => onTweak(tweakLook(outfit, life.profile))}>
              Tweak in Build
            </button>
          </div>
          <SaveOutfitBar />
        </SavesProvider>
      ) : null}
      {showError ? (
        <div className="error-toast" role="alert">
          <p>{result.message}</p>
          <button type="button" onClick={() => setDismissed(true)}>
            Dismiss
          </button>
        </div>
      ) : null}
    </section>
  );
}
