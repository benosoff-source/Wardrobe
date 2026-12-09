import { useEffect, useMemo, useState, type ReactNode } from "react";
import { isCoat, isSock, isTrouser, type Item } from "../data/wardrobe";
import { useLife } from "../life/Life";
import { liveWardrobe } from "../logic/shop";
import { reconcileShop, resolveLook, shopSignature, type StoredSuggestion } from "../logic/shopList";
import type { ShopGroup, ShopKind, ShopLook } from "../logic/shop";
import { Figure } from "./Figure";
import { Swatch } from "./Swatch";

const GROUP_TITLE: Record<ShopGroup, string> = {
  versatile: "With a lot of what you own",
  match: "Really well with these",
};

type Card = {
  id: string;
  title: string;
  kind: ShopKind;
  group: ShopGroup;
  why: string;
  line: string;
  piece: Item;
  look: ShopLook | null;
  onTheWay: boolean;
  coveredBy: string | null;
  status: "open" | "covered";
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

function toCard(item: StoredSuggestion, source: ReturnType<typeof liveWardrobe>): Card {
  return {
    id: item.id,
    title: item.title,
    kind: item.kind,
    group: item.group,
    why: item.why,
    line: item.line,
    piece: item.piece,
    look: resolveLook(item, source),
    onTheWay: item.onTheWay,
    coveredBy: item.coveredBy,
    status: item.status,
  };
}

export function Shop() {
  const life = useLife();
  const source = useMemo(() => liveWardrobe(), []);
  const [now] = useState(() => new Date().toISOString());
  const reconciled = useMemo(() => reconcileShop(life.shop.suggestions, source, now), [life.shop.suggestions, source, now]);
  useEffect(() => {
    if (shopSignature(life.shop.suggestions) === shopSignature(reconciled)) return;
    void life.saveShop({ schema: 1, updatedAt: new Date().toISOString(), suggestions: reconciled });
  }, [life, reconciled]);

  const cards = reconciled.map((item) => toCard(item, source));
  const open = cards.filter((item) => item.status === "open");
  const versatile = open.filter((item) => item.group === "versatile");
  const matches = open.filter((item) => item.group === "match");
  const onTheWay = cards.filter((item) => item.status === "covered" && item.onTheWay);
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const split = wide;
  const selectedId = picked ?? (split ? matches[0]?.id ?? versatile[0]?.id ?? null : null);
  const selected = open.find((item) => item.id === selectedId) ?? null;
  const showList = split || !picked;

  return (
    <div className={split ? "shop is-split is-rows" : "shop is-rows"} data-screen="shop" data-design="rows">
      {showList ? (
        <div className="shop-list">
          <p className="eyebrow">The gaps</p>
          <h2 className="step-title">What to buy</h2>
          {open.length === 0 && onTheWay.length === 0 ? <p className="lede">The wardrobe already covers these colours and patterns.</p> : null}
          <Rows versatile={versatile} matches={matches} wide={wide} selectedId={selectedId} onOpen={setPicked} />
          <OnTheWay items={onTheWay} />
        </div>
      ) : null}
      {selected && (split || picked) ? <Detail card={selected} onBack={split ? null : () => setPicked(null)} /> : null}
    </div>
  );
}

function Rows({
  versatile,
  matches,
  wide,
  selectedId,
  onOpen,
}: {
  versatile: Card[];
  matches: Card[];
  wide: boolean;
  selectedId: string | null;
  onOpen: (id: string) => void;
}) {
  return (
    <>
      <Group title={GROUP_TITLE.versatile} id="versatile">
        {versatile.map((item) => (
          <Row key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} />
        ))}
      </Group>
      <Group title={GROUP_TITLE.match} id="match">
        {matches.map((item) => (
          <Row key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} figure={!wide} />
        ))}
      </Group>
    </>
  );
}

function Row({ item, selected, onOpen, figure = false }: { item: Card; selected: boolean; onOpen: (id: string) => void; figure?: boolean }) {
  return (
    <button type="button" className={selected ? "shop-row is-open" : "shop-row"} data-suggestion={item.id} data-group={item.group} aria-pressed={selected} onClick={() => onOpen(item.id)}>
      <Swatch item={item.piece} shape="square" />
      <span className="shop-row-copy">
        <span className="tile-name">{item.title}</span>
        <span className="shop-line">{item.line}</span>
      </span>
      {figure && item.look ? (
        <span className="shop-thumb">
          <Figure look={figureLook(item.look)} caption={item.title} />
        </span>
      ) : null}
    </button>
  );
}

function Group({ title, id, children }: { title: string; id: ShopGroup; children: ReactNode }) {
  return (
    <section className="shop-group" data-group={id}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function OnTheWay({ items }: { items: Card[] }) {
  if (items.length === 0) return null;
  return (
    <section className="shop-group" data-group="on-the-way">
      <h3>On the way</h3>
      {items.map((item) => (
        <div key={item.id} className="shop-row is-quiet" data-suggestion={item.id}>
          <Swatch item={item.piece} shape="square" />
          <span className="shop-row-copy">
            <span className="tile-name">{item.title}</span>
            {item.coveredBy ? <span className="shop-line">{item.coveredBy}</span> : null}
          </span>
          <span className="shop-tag">On the way</span>
        </div>
      ))}
    </section>
  );
}

function Detail({ card, onBack }: { card: Card; onBack: (() => void) | null }) {
  const items = card.look ? worn(card.look) : [card.piece];
  return (
    <section className="shop-detail" data-detail={card.id} aria-label={card.title}>
      {onBack ? (
        <button type="button" className="btn btn-quiet today-back" onClick={onBack}>
          Back
        </button>
      ) : null}
      <p className="eyebrow">{GROUP_TITLE[card.group]}</p>
      <h2 className="step-title">{card.title}</h2>
      <p className="lede">{card.why}</p>
      {card.group === "match" && card.look ? (
        <div className="shop-figure">
          <Figure look={figureLook(card.look)} caption={card.title} />
        </div>
      ) : null}
      <ul className="shop-pieces">
        {items.map((item) => (
          <li key={item.id} className={item.id === card.piece.id ? "is-new" : undefined}>
            <Swatch item={item} shape="square" />
            <span>{item.name}</span>
            {item.id === card.piece.id ? <span className="shop-tag">To buy</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function worn(look: ShopLook): Item[] {
  return [look.trousers, look.tee, look.knit, look.fleece, look.coat, look.hat, look.shoe, look.sock].filter((item): item is Item => item != null);
}

function figureLook(look: ShopLook) {
  return {
    trousers: isTrouser(look.trousers) ? look.trousers : null,
    tee: look.tee,
    knit: look.knit,
    fleece: look.fleece,
    coat: look.coat && isCoat(look.coat) ? look.coat : null,
    hat: look.hat,
    shoe: look.shoe,
    sock: look.sock && isSock(look.sock) ? look.sock : null,
  };
}
