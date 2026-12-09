import { useEffect, useMemo, useState, type ReactNode } from "react";
import { isCoat, isSock, isTrouser, type Item } from "../data/wardrobe";
import { useLife } from "../life/Life";
import { liveWardrobe } from "../logic/shop";
import { reconcileShop, resolveLook, shopSignature, type StoredSuggestion } from "../logic/shopList";
import type { ShopGroup, ShopKind, ShopLook } from "../logic/shop";
import { Figure } from "./Figure";
import { Swatch } from "./Swatch";

export type ShopDesign = "rows" | "cloth" | "outfit" | "index" | "one";

const DESIGNS: Array<{ id: ShopDesign; label: string }> = [
  { id: "rows", label: "Rows" },
  { id: "cloth", label: "Cloth" },
  { id: "outfit", label: "Outfit" },
  { id: "index", label: "Index" },
  { id: "one", label: "One" },
];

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

function designFromLocation(): ShopDesign {
  const query = new URLSearchParams(window.location.search).get("shop");
  if (query === "rows" || query === "cloth" || query === "outfit" || query === "index" || query === "one") return query;
  try {
    const saved = localStorage.getItem("shop-design");
    if (saved === "rows" || saved === "cloth" || saved === "outfit" || saved === "index" || saved === "one") return saved;
  } catch {
    /* The query string still chooses. */
  }
  return "rows";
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
  const [design, setDesign] = useState<ShopDesign>(designFromLocation);
  const [picked, setPicked] = useState<string | null>(null);
  const split = wide && design === "rows";
  const selectedId = picked ?? (split ? matches[0]?.id ?? versatile[0]?.id ?? null : null);
  const selected = open.find((item) => item.id === selectedId) ?? null;
  const showList = split || !picked;

  const choose = (next: ShopDesign) => {
    setDesign(next);
    setPicked(null);
    try {
      localStorage.setItem("shop-design", next);
    } catch {
      /* The choice still holds for this visit. */
    }
  };

  return (
    <div className={split ? `shop is-split is-${design}` : `shop is-${design}`} data-screen="shop" data-design={design}>
      {showList ? (
        <div className="shop-list">
          <p className="eyebrow">The gaps</p>
          <h2 className="step-title">What to buy</h2>
          <div className="shop-switch" role="group" aria-label="Shop layouts">
            {DESIGNS.map((item) => (
              <button key={item.id} type="button" aria-pressed={design === item.id} onClick={() => choose(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          {open.length === 0 && onTheWay.length === 0 ? <p className="lede">The wardrobe already covers these colours and patterns.</p> : null}
          {design === "rows" ? <Rows versatile={versatile} matches={matches} wide={wide} selectedId={selectedId} onOpen={setPicked} /> : null}
          {design === "cloth" ? <Cloth versatile={versatile} matches={matches} selectedId={selectedId} onOpen={setPicked} /> : null}
          {design === "outfit" ? <Outfits versatile={versatile} matches={matches} selectedId={selectedId} onOpen={setPicked} /> : null}
          {design === "index" ? <Index versatile={versatile} matches={matches} selectedId={selectedId} onOpen={setPicked} /> : null}
          {design === "one" ? <One versatile={versatile} matches={matches} onOpen={setPicked} /> : null}
          <OnTheWay items={onTheWay} />
        </div>
      ) : null}
      {selected && (split || picked) && design !== "one" ? <Detail card={selected} onBack={split ? null : () => setPicked(null)} /> : null}
      {picked && design === "one" && open.find((item) => item.id === picked) ? (
        <Detail card={open.find((item) => item.id === picked)!} onBack={() => setPicked(null)} />
      ) : null}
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

function Cloth({ versatile, matches, selectedId, onOpen }: { versatile: Card[]; matches: Card[]; selectedId: string | null; onOpen: (id: string) => void }) {
  return (
    <>
      <Group title={GROUP_TITLE.versatile} id="versatile">
        <div className="shop-grid">
          {versatile.map((item) => (
            <Tile key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} />
          ))}
        </div>
      </Group>
      <Group title={GROUP_TITLE.match} id="match">
        <div className="shop-grid">
          {matches.map((item) => (
            <Tile key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} look />
          ))}
        </div>
      </Group>
    </>
  );
}

function Tile({ item, selected, onOpen, look = false }: { item: Card; selected: boolean; onOpen: (id: string) => void; look?: boolean }) {
  return (
    <button type="button" className={selected ? "shop-tile is-open" : "shop-tile"} data-suggestion={item.id} data-group={item.group} aria-pressed={selected} onClick={() => onOpen(item.id)}>
      <Swatch item={item.piece} />
      <span className="tile-name">{item.title}</span>
      {look && item.look ? (
        <span className="shop-thumb">
          <Figure look={figureLook(item.look)} caption={item.title} />
        </span>
      ) : (
        <span className="shop-line">{item.line}</span>
      )}
    </button>
  );
}

function Outfits({ versatile, matches, selectedId, onOpen }: { versatile: Card[]; matches: Card[]; selectedId: string | null; onOpen: (id: string) => void }) {
  return (
    <>
      <Group title={GROUP_TITLE.versatile} id="versatile">
        {versatile.map((item) => (
          <Row key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} />
        ))}
      </Group>
      <Group title={GROUP_TITLE.match} id="match">
        <div className="shop-outfit-grid">
          {matches.map((item) => (
            <button key={item.id} type="button" className={item.id === selectedId ? "shop-outfit is-open" : "shop-outfit"} data-suggestion={item.id} data-group="match" aria-pressed={item.id === selectedId} onClick={() => onOpen(item.id)}>
              {item.look ? <Figure look={figureLook(item.look)} caption={item.title} /> : <Swatch item={item.piece} />}
              <span className="tile-name">{item.title}</span>
              <span className="shop-line">{item.line}</span>
            </button>
          ))}
        </div>
      </Group>
    </>
  );
}

function Index({ versatile, matches, selectedId, onOpen }: { versatile: Card[]; matches: Card[]; selectedId: string | null; onOpen: (id: string) => void }) {
  return (
    <div className="shop-index">
      <Group title={GROUP_TITLE.versatile} id="versatile">
        {versatile.map((item) => (
          <IndexRow key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} />
        ))}
      </Group>
      <Group title={GROUP_TITLE.match} id="match">
        {matches.map((item) => (
          <IndexRow key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} look />
        ))}
      </Group>
    </div>
  );
}

function IndexRow({ item, selected, onOpen, look = false }: { item: Card; selected: boolean; onOpen: (id: string) => void; look?: boolean }) {
  return (
    <button type="button" className={selected ? "shop-index-row is-open" : "shop-index-row"} data-suggestion={item.id} data-group={item.group} aria-pressed={selected} onClick={() => onOpen(item.id)}>
      <span className="tile-name">{item.title}</span>
      <span className="shop-line">{item.line}</span>
      {look && item.look ? (
        <span className="shop-thumb">
          <Figure look={figureLook(item.look)} caption={item.title} />
        </span>
      ) : null}
    </button>
  );
}

function One({ versatile, matches, onOpen }: { versatile: Card[]; matches: Card[]; onOpen: (id: string) => void }) {
  const items = [...versatile, ...matches];
  const [cursor, setCursor] = useState(0);
  const item = items[cursor] ?? null;
  if (!item) return null;
  return (
      <div className="shop-one" data-suggestion={item.id} data-group={item.group}>
      <p className="shop-kind">{GROUP_TITLE[item.group]}</p>
      <button type="button" className="shop-one-body" onClick={() => onOpen(item.id)}>
        {item.group === "match" && item.look ? <Figure look={figureLook(item.look)} caption={item.title} /> : <Swatch item={item.piece} />}
        <span>
          <span className="tile-name">{item.title}</span>
          <span className="shop-line">{item.line}</span>
        </span>
      </button>
      <div className="shop-pager">
        <button type="button" onClick={() => setCursor((value) => (value - 1 + items.length) % items.length)} disabled={items.length < 2}>
          Previous
        </button>
        <span>
          {cursor + 1} of {items.length}
        </span>
        <button type="button" onClick={() => setCursor((value) => (value + 1) % items.length)} disabled={items.length < 2}>
          Next
        </button>
      </div>
    </div>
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
