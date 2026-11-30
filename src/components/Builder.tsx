import { useCallback, useEffect, useRef, useState } from "react";
import {
  COATS,
  FLEECES,
  HATS,
  KNITS,
  SHOES,
  SOCKS,
  TEES,
  TROUSERS,
  isCoat,
  isSock,
  isTrouser,
  type Item,
  type PairGroup,
  type Sock,
  type Trouser,
} from "../data/wardrobe";
import {
  STEP_LABELS,
  coatChoices,
  fleeceChoices,
  hatChoices,
  knitChoices,
  outfitLine,
  popLine,
  shoeChoices,
  sockChoices,
  sockGroups,
  teeChoices,
  trousersFor,
} from "../logic/outfit";
import { FINALE_LINES, INTRO, LONG_COAT, PICK_LINES, SKIP_COAT, SKIP_FLEECE, SKIP_HAT, SKIP_KNIT, drawLine } from "../logic/quips";
import { Swatch } from "./Swatch";

type Step = 1 | 2 | 3 | 4 | 5;

function noteFor(item: Item, group: PairGroup): string | undefined {
  if (isTrouser(item)) return item.caption;
  const bits: string[] = [];
  if (isCoat(item)) bits.push(item.length === "long" ? "Long, below the hip" : "Waist length");
  if (isSock(item)) bits.push(item.thickness === "thin" ? "Thin" : item.thickness === "thick" ? "Thick" : "Regular");
  if (item.favourite) bits.push("Favourite");
  if (group === "work" && item.occasionalWork) bits.push("Occasionally at work");
  if (item.note) bits.push(item.note);
  if (item.arriving) bits.push(isSock(item) ? "Arriving soon" : "On the way");
  return bits.length ? bits.join(" · ") : undefined;
}

function Tile({
  item,
  selected,
  group,
  onSelect,
}: {
  item: Item;
  selected: boolean;
  group: PairGroup;
  onSelect: () => void;
}) {
  const note = noteFor(item, group);
  return (
    <button
      type="button"
      className={selected ? "tile is-selected" : "tile"}
      aria-pressed={selected}
      data-item={item.id}
      onClick={onSelect}
    >
      <Swatch item={item} labeled />
      {selected ? (
        <span className="tick" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path d="M3.2 8.3 L6.4 11.4 L12.8 4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      ) : null}
      <span className="tile-body">
        <span className="tile-name">{item.name}</span>
        {note ? <span className="tile-note">{note}</span> : null}
      </span>
    </button>
  );
}

function NoneToday({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={selected ? "none-today is-selected" : "none-today"} aria-pressed={selected} onClick={onSelect}>
      <span className="none-stitch" aria-hidden="true" />
      <span className="none-copy">
        <span className="none-kicker">Optional</span>
        <span className="none-label">None today</span>
      </span>
    </button>
  );
}

function pieceName(item: Item): string {
  if (isCoat(item)) return `${item.name} · ${item.length === "long" ? "Long" : "Waist"}`;
  return item.name;
}

function find<T extends Item>(list: T[], id: string | null): T | null {
  if (!id) return null;
  return list.find((item) => item.id === id) ?? null;
}

export function Builder() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [group, setGroup] = useState<PairGroup>("work");
  const [step, setStep] = useState<Step>(1);
  const [trouserId, setTrouserId] = useState<string | null>(null);
  const [teeId, setTeeId] = useState<string | null>(null);
  const [knitId, setKnitId] = useState<string | null>(null);
  const [fleeceId, setFleeceId] = useState<string | null>(null);
  const [coatId, setCoatId] = useState<string | null>(null);
  const [hatId, setHatId] = useState<string | null>(null);
  const [shoeId, setShoeId] = useState<string | null>(null);
  const [sockId, setSockId] = useState<string | null>(null);
  const [knitSkipped, setKnitSkipped] = useState(false);
  const [fleeceSkipped, setFleeceSkipped] = useState(false);
  const [coatSkipped, setCoatSkipped] = useState(false);
  const [hatSkipped, setHatSkipped] = useState(false);
  const [quip, setQuip] = useState<string>(INTRO[1][0]);
  const lastQuip = useRef<string>(INTRO[1][0]);
  const carried = useRef<string | null>(null);

  const trousers = find(TROUSERS, trouserId);
  const tee = find(TEES, teeId);
  const knit = find(KNITS, knitId);
  const fleece = find(FLEECES, fleeceId);
  const coat = find(COATS, coatId);
  const hat = find(HATS, hatId);
  const shoe = find(SHOES, shoeId);
  const sock = find(SOCKS, sockId);

  const back = useCallback(() => {
    setStep((current) => (current > 1 ? ((current - 1) as Step) : current));
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let tracking = false;
    let x0 = 0;
    let y0 = 0;
    const start = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      const rect = el.getBoundingClientRect();
      if (touch.clientX - rect.left > 28) return;
      tracking = true;
      x0 = touch.clientX;
      y0 = touch.clientY;
    };
    const end = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - x0;
      const dy = touch.clientY - y0;
      if (dx > 72 && Math.abs(dy) < 56) back();
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchend", end, { passive: true });
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchend", end);
    };
  }, [back]);

  const knitDecided = !!knit || knitSkipped;
  const fleeceDecided = !!fleece || fleeceSkipped;
  const coatDecided = !!coat || coatSkipped;
  const hatDecided = !!hat || hatSkipped;
  const outerDecided = fleeceDecided && coatDecided && hatDecided;

  useEffect(() => {
    if (step > 1 && !trousers) setStep(1);
    else if (step > 2 && !tee) setStep(2);
    else if (step > 2 && !knitDecided) setStep(2);
    else if (step > 3 && !outerDecided) setStep(3);
    else if (step > 4 && (!shoe || !sock)) setStep(4);
  }, [step, trousers, tee, knitDecided, outerDecided, shoe, sock]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    if (carried.current) {
      lastQuip.current = carried.current;
      setQuip(carried.current);
      carried.current = null;
      return;
    }
    if (step === 5) {
      const line = drawLine(FINALE_LINES, lastQuip.current);
      lastQuip.current = line;
      setQuip(line);
      return;
    }
    const pool = INTRO[step as 1 | 2 | 3 | 4];
    const line = drawLine(pool, lastQuip.current);
    lastQuip.current = line;
    setQuip(line);
  }, [step]);

  const onGroup = (next: PairGroup) => {
    setGroup(next);
    if (!trousers) return;
    if (!trousersFor(next).some((item) => item.id === trousers.id)) {
      setTrouserId(null);
      setTeeId(null);
      setKnitId(null);
      setFleeceId(null);
      setCoatId(null);
      setHatId(null);
      setShoeId(null);
      setSockId(null);
      setKnitSkipped(false);
      setFleeceSkipped(false);
      setCoatSkipped(false);
      setHatSkipped(false);
      setStep(1);
      return;
    }
    if (
      sock &&
      shoe &&
      !sockChoices({ trousers, tee, knit, fleece, hat, shoe, group: next }).some((item) => item.id === sock.id)
    ) {
      setSockId(null);
      if (step === 5) setStep(4);
    }
  };

  const remark = (pool: readonly string[], advance?: Step) => {
    const line = drawLine(pool, lastQuip.current);
    lastQuip.current = line;
    if (advance) {
      carried.current = line;
      setStep(advance);
    } else {
      setQuip(line);
    }
  };

  const pickTrousers = (item: Trouser) => {
    if (item.id !== trouserId) {
      setTrouserId(item.id);
      setTeeId(null);
      setKnitId(null);
      setFleeceId(null);
      setCoatId(null);
      setHatId(null);
      setShoeId(null);
      setSockId(null);
      setKnitSkipped(false);
      setFleeceSkipped(false);
      setCoatSkipped(false);
      setHatSkipped(false);
    }
    remark(PICK_LINES, 2);
  };

  const dropFleeceIfBlocked = (nextTee: Item | null, nextKnit: Item | null) => {
    if (!trousers || !fleece) return false;
    const still = fleeceChoices(trousers, nextTee, nextKnit, group).some((piece) => piece.id === fleece.id);
    if (still) return false;
    setFleeceId(null);
    setFleeceSkipped(false);
    return true;
  };

  const pickTee = (item: Item) => {
    if (!trousers) return;
    const tops = knitChoices(trousers, item, group);
    const knitStill = knit != null && tops.some((piece) => piece.id === knit.id);
    const knitForRules = knitStill ? knit : null;
    const fleeceDropped = dropFleeceIfBlocked(item, knitForRules);
    if (knit && !knitStill) {
      setKnitId(null);
      setKnitSkipped(false);
      setHatId(null);
      setHatSkipped(false);
      setSockId(null);
    } else if (hat && !hatChoices(trousers, item, knitForRules, fleeceDropped ? null : fleece).some((piece) => piece.id === hat.id)) {
      setHatId(null);
      setHatSkipped(false);
      setSockId(null);
    } else if (
      sock &&
      shoe &&
      !sockChoices({
        trousers,
        tee: item,
        knit: knitForRules,
        fleece: fleeceDropped ? null : fleece,
        hat,
        shoe,
        group,
      }).some((piece) => piece.id === sock.id)
    ) {
      setSockId(null);
    }
    const ready = knitStill || knitSkipped;
    setTeeId(item.id);
    remark(PICK_LINES, !tee && ready ? 3 : undefined);
  };

  const pickKnit = (item: Item) => {
    if (!trousers) return;
    const fleeceDropped = dropFleeceIfBlocked(tee, item);
    if (hat && !hatChoices(trousers, tee, item, fleeceDropped ? null : fleece).some((piece) => piece.id === hat.id)) {
      setHatId(null);
      setHatSkipped(false);
      setSockId(null);
    } else if (
      sock &&
      shoe &&
      !sockChoices({ trousers, tee, knit: item, fleece: fleeceDropped ? null : fleece, hat, shoe, group }).some(
        (piece) => piece.id === sock.id,
      )
    ) {
      setSockId(null);
    }
    const completing = !!tee && !knitDecided;
    setKnitId(item.id);
    setKnitSkipped(false);
    remark(PICK_LINES, completing ? 3 : undefined);
  };

  const skipKnit = () => {
    if (!trousers) return;
    const fleeceDropped = dropFleeceIfBlocked(tee, null);
    if (hat && !hatChoices(trousers, tee, null, fleeceDropped ? null : fleece).some((piece) => piece.id === hat.id)) {
      setHatId(null);
      setHatSkipped(false);
      setSockId(null);
    } else if (
      sock &&
      shoe &&
      !sockChoices({ trousers, tee, knit: null, fleece: fleeceDropped ? null : fleece, hat, shoe, group }).some(
        (piece) => piece.id === sock.id,
      )
    ) {
      setSockId(null);
    }
    setKnitId(null);
    setKnitSkipped(true);
    remark(SKIP_KNIT, tee ? 3 : undefined);
  };

  const pickFleece = (item: Item) => {
    if (!trousers) return;
    if (hat && !hatChoices(trousers, tee, knit, item).some((piece) => piece.id === hat.id)) {
      setHatId(null);
      setHatSkipped(false);
      setSockId(null);
    } else if (sock && shoe && !sockChoices({ trousers, tee, knit, fleece: item, hat, shoe, group }).some((piece) => piece.id === sock.id)) {
      setSockId(null);
    }
    const completing = !fleeceDecided && coatDecided && hatDecided;
    setFleeceId(item.id);
    setFleeceSkipped(false);
    remark(PICK_LINES, completing ? 4 : undefined);
  };

  const skipFleece = () => {
    setFleeceId(null);
    setFleeceSkipped(true);
    remark(SKIP_FLEECE, coatDecided && hatDecided ? 4 : undefined);
  };

  const pickCoat = (item: Item) => {
    const completing = !coatDecided && fleeceDecided && hatDecided;
    setCoatId(item.id);
    setCoatSkipped(false);
    remark(item.id === "coat-reiss" ? LONG_COAT : PICK_LINES, completing ? 4 : undefined);
  };

  const skipCoat = () => {
    setCoatId(null);
    setCoatSkipped(true);
    remark(SKIP_COAT, fleeceDecided && hatDecided ? 4 : undefined);
  };

  const pickHat = (item: Item) => {
    if (!trousers) return;
    if (sock && shoe && !sockChoices({ trousers, tee, knit, fleece, hat: item, shoe, group }).some((piece) => piece.id === sock.id)) {
      setSockId(null);
    }
    const completing = !hatDecided && coatDecided && fleeceDecided;
    setHatId(item.id);
    setHatSkipped(false);
    remark(PICK_LINES, completing ? 4 : undefined);
  };

  const skipHat = () => {
    if (!trousers) return;
    if (sock && shoe && !sockChoices({ trousers, tee, knit, fleece, hat: null, shoe, group }).some((piece) => piece.id === sock.id)) {
      setSockId(null);
    }
    setHatId(null);
    setHatSkipped(true);
    remark(SKIP_HAT, coatDecided && fleeceDecided ? 4 : undefined);
  };

  const pickShoe = (item: Item) => {
    if (!trousers) return;
    const allowed = sockChoices({ trousers, tee, knit, fleece, hat, shoe: item, group });
    const sockOk = sock != null && allowed.some((piece) => piece.id === sock.id);
    if (!sockOk) setSockId(null);
    const completing = !shoe && sockOk;
    setShoeId(item.id);
    remark(PICK_LINES, completing ? 5 : undefined);
  };

  const pickSock = (item: Sock) => {
    const completing = !sock && !!shoe;
    setSockId(item.id);
    remark(PICK_LINES, completing ? 5 : undefined);
  };

  const reset = () => {
    setStep(1);
    setTrouserId(null);
    setTeeId(null);
    setKnitId(null);
    setFleeceId(null);
    setCoatId(null);
    setHatId(null);
    setShoeId(null);
    setSockId(null);
    setKnitSkipped(false);
    setFleeceSkipped(false);
    setCoatSkipped(false);
    setHatSkipped(false);
  };

  const canGo = (n: number) => {
    if (n === 1) return true;
    if (n === 2) return !!trousers;
    if (n === 3) return !!trousers && !!tee && knitDecided;
    if (n === 4) return !!trousers && !!tee && knitDecided && outerDecided;
    return !!trousers && !!tee && knitDecided && outerDecided && !!shoe && !!sock;
  };

  const chosen: Array<{ item: Item; step: Step }> = [];
  if (trousers) chosen.push({ item: trousers, step: 1 });
  if (tee) chosen.push({ item: tee, step: 2 });
  if (knit) chosen.push({ item: knit, step: 2 });
  if (fleece) chosen.push({ item: fleece, step: 3 });
  if (coat) chosen.push({ item: coat, step: 3 });
  if (hat) chosen.push({ item: hat, step: 3 });
  if (shoe) chosen.push({ item: shoe, step: 4 });
  if (sock) chosen.push({ item: sock, step: 4 });

  const slots: Array<{ label: string; item: Item | null; skipped: boolean; step: Step }> = [
    { label: "Trousers", item: trousers, skipped: false, step: 1 },
    { label: "Top", item: tee, skipped: false, step: 2 },
    { label: "Knit", item: knit, skipped: knitSkipped, step: 2 },
    { label: "Fleece", item: fleece, skipped: fleeceSkipped, step: 3 },
    { label: "Coat", item: coat, skipped: coatSkipped, step: 3 },
    { label: "Hat", item: hat, skipped: hatSkipped, step: 3 },
    { label: "Shoes", item: shoe, skipped: false, step: 4 },
    { label: "Socks", item: sock, skipped: false, step: 4 },
  ];

  const tees = trousers ? teeChoices(trousers, knit, group) : [];
  const knits = trousers ? knitChoices(trousers, tee, group) : [];
  const fleeces = trousers ? fleeceChoices(trousers, tee, knit, group) : [];
  const coats = trousers ? coatChoices(trousers, { knit, fleece, shoe, group }) : [];
  const hats = trousers ? hatChoices(trousers, tee, knit, fleece) : [];
  const shoes = trousers ? shoeChoices(trousers, group) : [];
  const socks = trousers ? sockGroups({ trousers, tee, knit, fleece, hat, shoe, group }) : { suggested: [], more: [] };
  const hasGrey = knits.some((item) => item.id === "knit-grey");

  const worn = [trousers, tee, knit, fleece, coat, hat, shoe, sock].filter((item): item is Item => item != null);
  const finale = step === 5 && trousers && tee && shoe && sock ? worn : null;
  const leftOff = [
    knitSkipped ? "No knit" : null,
    fleeceSkipped ? "no fleece" : null,
    coatSkipped ? "no coat" : null,
    hatSkipped ? "no hat" : null,
  ].filter((line): line is string => line != null);

  return (
    <div className="builder">
      <div className="stepper" aria-label="Steps">
        {STEP_LABELS.map((label, index) => {
          const n = index + 1;
          const done = step > n;
          const now = step === n;
          const enabled = canGo(n);
          return (
            <button
              key={label}
              type="button"
              className={done ? "step is-done" : now ? "step is-now" : "step"}
              aria-current={now ? "step" : undefined}
              disabled={!enabled}
              onClick={() => {
                if (enabled) setStep(n as Step);
              }}
            >
              <span className="step-track">
                <span className="step-index">{done ? "✓" : n}</span>
                {n < 4 ? <i /> : null}
              </span>
              <span className="step-label">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="layout">
        <div className="stage" ref={stageRef}>
          {chosen.length > 0 ? (
            <div className="chips">
              {chosen.map((entry) => (
                <button key={entry.item.id} type="button" className="chip" onClick={() => setStep(entry.step)}>
                  <Swatch item={entry.item} shape="square" />
                  <span>{pieceName(entry.item)}</span>
                </button>
              ))}
            </div>
          ) : null}

          <div key={step} className="step-panel">
            {step === 1 ? (
              <>
                <h2 className="step-title">Trousers</h2>
                <p className="quip">{quip}</p>
                <p className="lede">
                  {group === "work"
                    ? "Service Works at work. Herringbone and grey stay here. Darker layers; white or cream only occasionally."
                    : "Edwin jeans, Uniqlo, Vuori joggers. The green cords come off duty too."}
                </p>
                <div className="segment" role="group" aria-label="Where you're wearing them">
                  {(
                    [
                      ["work", "Work"],
                      ["off-duty", "Off duty"],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={group === value} onClick={() => onGroup(value)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="tiles">
                  {trousersFor(group).map((item) => (
                    <Tile key={item.id} item={item} selected={trouserId === item.id} group={group} onSelect={() => pickTrousers(item)} />
                  ))}
                </div>
              </>
            ) : null}

            {step === 2 && trousers ? (
              <>
                <h2 className="step-title">Top and knit</h2>
                <p className="quip">{quip}</p>
                <div className="pair">
                  <section>
                    <h3>Top</h3>
                    <p className="lede">
                      {group === "work"
                        ? "Darker first. White or cream only occasionally."
                        : `With the ${trousers.name.toLowerCase()}.`}
                    </p>
                    <div className="tiles">
                      {tees.map((item) => (
                        <Tile key={item.id} item={item} selected={teeId === item.id} group={group} onSelect={() => pickTee(item)} />
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>Knit</h3>
                    <p className="lede">
                      {tee
                        ? `On a ${tee.colorName.toLowerCase()} tee. Or none.`
                        : "Optional. Pick a tee to refine these, or choose the knit first."}
                      {hasGrey
                        ? " The grey wool jumper is a favourite."
                        : trousers.noGreyJumper
                          ? " The grey wool jumper stays out: grey on grey goes flat."
                          : ""}
                    </p>
                    <NoneToday selected={knitSkipped && !knit} onSelect={skipKnit} />
                    <div className="tiles">
                      {knits.map((item) => (
                        <Tile key={item.id} item={item} selected={knitId === item.id} group={group} onSelect={() => pickKnit(item)} />
                      ))}
                    </div>
                  </section>
                </div>
              </>
            ) : null}

            {step === 3 && trousers ? (
              <>
                <h2 className="step-title">Fleece, coat and hat</h2>
                <p className="quip">{quip}</p>
                <p className="lede">All optional. A fleece goes over a jumper, with a coat or instead of one.</p>
                <section>
                  <h3>Fleece</h3>
                  <NoneToday selected={fleeceSkipped && !fleece} onSelect={skipFleece} />
                  <div className="tiles">
                    {fleeces.map((item) => (
                      <Tile key={item.id} item={item} selected={fleeceId === item.id} group={group} onSelect={() => pickFleece(item)} />
                    ))}
                  </div>
                </section>
                <div className="pair outer-pair">
                  <section>
                    <h3>Coat</h3>
                    <p className="lede">The Reiss is long, below the hip. The others stop at the waist.</p>
                    <NoneToday selected={coatSkipped && !coat} onSelect={skipCoat} />
                    <div className="tiles">
                      {coats.map((item) => (
                        <Tile key={item.id} item={item} selected={coatId === item.id} group={group} onSelect={() => pickCoat(item)} />
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>Hat</h3>
                    <NoneToday selected={hatSkipped && !hat} onSelect={skipHat} />
                    <div className="tiles">
                      {hats.map((item) => (
                        <Tile key={item.id} item={item} selected={hatId === item.id} group={group} onSelect={() => pickHat(item)} />
                      ))}
                    </div>
                  </section>
                </div>
              </>
            ) : null}

            {step === 4 && trousers ? (
              <>
                <h2 className="step-title">Shoes and socks</h2>
                <p className="quip">{quip}</p>
                <div className="pair">
                  <section>
                    <h3>Shoes</h3>
                    <p className="lede">
                      {trousers.lounge
                        ? "Vivos, or the white Galaxys once they land."
                        : "The loafers and the Galaxys can go in once they land."}
                    </p>
                    <div className="tiles">
                      {shoes.map((item) => (
                        <Tile key={item.id} item={item} selected={shoeId === item.id} group={group} onSelect={() => pickShoe(item)} />
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>Socks</h3>
                    <p className="lede">
                      {shoe?.id === "shoes-brisbane"
                        ? "A fine rib that tones with the trousers. Mocha or Americano if it’s dark."
                        : shoe?.id === "shoes-galaxy"
                          ? "Milk or Vanilla, or another thick rib."
                          : group === "work"
                            ? "Darker socks. The triangle pairs are quiet enough beside a pop."
                            : "Neutrals first. A bright sock only if nothing else is the pop."}
                    </p>
                    <div className="tiles">
                      {socks.suggested.map((item) => (
                        <Tile key={item.id} item={item} selected={sockId === item.id} group={group} onSelect={() => pickSock(item)} />
                      ))}
                    </div>
                    {socks.more.length > 0 ? (
                      <>
                        <h3 className="subhead">Also in the drawer</h3>
                        <div className="tiles">
                          {socks.more.map((item) => (
                            <Tile key={item.id} item={item} selected={sockId === item.id} group={group} onSelect={() => pickSock(item)} />
                          ))}
                        </div>
                      </>
                    ) : null}
                  </section>
                </div>
              </>
            ) : null}

            {finale ? (
              <article className="finale">
                <p className="eyebrow">Ready to wear</p>
                <h2>
                  Your <em>outfit</em>
                </h2>
                <p className="quip">{quip}</p>
                <div className="finale-grid">
                  {finale.map((item, index) => (
                    <div className="cell" key={item.id} style={{ animationDelay: `${40 + index * 45}ms` }}>
                      <Swatch item={item} labeled />
                      <p>{pieceName(item)}</p>
                    </div>
                  ))}
                </div>
                <p className="finale-line">{outfitLine(finale)}</p>
                {leftOff.length > 0 ? <p className="finale-pop">{leftOff.join(", ")}.</p> : null}
                <p className="finale-pop">{trousers ? popLine(trousers, finale) : ""}</p>
              </article>
            ) : null}
          </div>

          {step > 1 || chosen.length > 0 ? (
            <div className="action-bar">
              {step > 1 ? (
                <button type="button" className="btn btn-quiet" onClick={back}>
                  Back
                </button>
              ) : null}
              {chosen.length > 0 ? (
                <button type="button" className={step === 5 ? "btn btn-primary" : "btn btn-quiet"} onClick={reset}>
                  {step === 5 ? "Start again" : "Reset"}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <aside className="rail" aria-label="Outfit so far">
          <div className="rail-card">
            <p className="eyebrow">So far</p>
            <ol>
              {slots.map((slot) => (
                <li key={slot.label}>
                  {slot.item ? (
                    <button type="button" className="rail-row" onClick={() => setStep(slot.step)}>
                      <Swatch item={slot.item} shape="square" />
                      <span>
                        <span className="rail-kicker">{slot.label}</span>
                        <span className="rail-name">{pieceName(slot.item)}</span>
                      </span>
                    </button>
                  ) : (
                    <div className={slot.skipped ? "rail-row is-skipped" : "rail-row is-empty"}>
                      <span className="rail-ghost" />
                      <span>
                        <span className="rail-kicker">{slot.label}</span>
                        <span className="rail-name mute">{slot.skipped ? "None today" : "Not yet"}</span>
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
