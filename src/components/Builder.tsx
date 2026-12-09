import { useCallback, useEffect, useRef, useState } from "react";
import {
  COATS,
  MID_LAYERS,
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
  displayName,
  lookVibe,
  outfitLine,
  popLine,
  skippedLine,
  reconcile,
  sockChoices,
  suggestedCoats,
  suggestedFleeces,
  suggestedHats,
  suggestedKnits,
  suggestedShoes,
  suggestedSocks,
  suggestedTees,
  trouserChoices,
  trousersFor,
  type OutfitSelection,
  type Worn,
} from "../logic/outfit";
import { itemVibe } from "../logic/vibe";
import {
  FINALE_LINES,
  INTRO,
  JUMPER_FIRST,
  LONG_COAT,
  PICK_LINES,
  SKIP_COAT,
  SKIP_FLEECE,
  SKIP_HAT,
  SKIP_KNIT,
  STILL_NEEDED,
  drawLine,
} from "../logic/quips";
import { Figure, type FigureLook } from "./Figure";
import { SaveOutfitBar, SavedOutfitLibrary, SavesProvider } from "./Looks";
import { useLife } from "../life/Life";
import type { SavedLook } from "../life/looks";
import { Swatch } from "./Swatch";
import { resolveLook } from "./TodayOutfit";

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
  context,
}: {
  item: Item;
  selected: boolean;
  group: PairGroup;
  onSelect: () => void;
  context?: { trousers?: { id: string } | null; shoe?: { id: string } | null; coat?: { id: string } | null };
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
          <Check />
        </span>
      ) : null}
      <span className="tile-body">
        <span className="vibe">{itemVibe(item, group, context)}</span>
        <span className="tile-name">{item.name}</span>
        {note ? <span className="tile-note">{note}</span> : null}
      </span>
    </button>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M3.2 8.3 L6.4 11.4 L12.8 4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NoneToday({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={selected ? "none-today is-selected" : "none-today"} aria-pressed={selected} onClick={onSelect}>
      <span className={selected ? "none-box is-ticked" : "none-box"} aria-hidden="true">
        {selected ? <Check /> : null}
      </span>
      <span className="none-copy">
        <span className="none-kicker">Optional</span>
        <span className="none-label">None today</span>
      </span>
      {selected ? (
        <span className="tick" aria-hidden="true">
          <Check />
        </span>
      ) : null}
    </button>
  );
}

function pieceName(item: Item): string {
  return displayName(item);
}

function find<T extends Item>(list: T[], id: string | null): T | null {
  if (!id) return null;
  return list.find((item) => item.id === id) ?? null;
}

const EVERY_ITEM: Item[] = [...TROUSERS, ...TEES, ...KNITS, ...MID_LAYERS, ...COATS, ...HATS, ...SHOES, ...SOCKS];

function findAny(id: string | null): Item | null {
  return find(EVERY_ITEM, id);
}

export function Builder({ incoming, freshKey = 0 }: { incoming?: SavedLook | null; freshKey?: number }) {
  const life = useLife();
  const stageRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const seenIncoming = useRef<string | null>(null);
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
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [highWater, setHighWater] = useState<Step>(1);
  const [quip, setQuip] = useState<string>(INTRO[1][0]);
  const lastQuip = useRef<string>(INTRO[1][0]);
  const carried = useRef<string | null>(null);
  const visit = useRef({ noTrousers: true, missing: true });

  const trousers = find(TROUSERS, trouserId);
  const tee = find(TEES, teeId);
  const knit = find(KNITS, knitId);
  const fleece = find(MID_LAYERS, fleeceId);
  const coat = find(COATS, coatId);
  const hat = find(HATS, hatId);
  const shoe = find(SHOES, shoeId);
  const sock = find(SOCKS, sockId);
  const outfitEmpty = !trouserId && !teeId && !knitId && !fleeceId && !coatId && !hatId && !shoeId && !sockId;
  const started = findAny(anchorId);

  const notePick = (nextId: string, previousId: string | null): Item | null => {
    let id = anchorId;
    if (id && previousId && id === previousId) id = nextId;
    else if (!id && outfitEmpty) id = nextId;
    if (id !== anchorId) setAnchorId(id);
    return findAny(id);
  };

  const noteClear = (previousId: string | null): Item | null => {
    if (previousId && anchorId === previousId) {
      setAnchorId(null);
      return null;
    }
    return started;
  };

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
  const gaps: Array<{ label: string; step: Step; where: string }> = [];
  if (!trousers) gaps.push({ label: "Trousers", step: 1, where: "Required" });
  if (!tee) gaps.push({ label: "Top", step: 2, where: "Required" });
  if (!shoe) gaps.push({ label: "Shoes", step: 4, where: "Required" });
  if (!sock) gaps.push({ label: "Socks", step: 4, where: "Required" });

  useEffect(() => {
    setHighWater((current) => (step > current ? step : current));
  }, [step]);

  visit.current = { noTrousers: !trousers, missing: gaps.length > 0 };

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
      const line = drawLine(visit.current.missing ? STILL_NEEDED : FINALE_LINES, lastQuip.current);
      lastQuip.current = line;
      setQuip(line);
      return;
    }
    if (step === 2 && visit.current.noTrousers) {
      const line = drawLine(JUMPER_FIRST, lastQuip.current);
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
    touched.current = true;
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
      setAnchorId(null);
      setStep(1);
      return;
    }
    if (
      sock &&
      shoe &&
      !sockChoices({ trousers, tee, knit, fleece, coat, hat, shoe, group: next }).some((item) => item.id === sock.id)
    ) {
      setSockId(null);
      if (anchorId && sock && anchorId === sock.id) setAnchorId(null);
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

  const selection = (): OutfitSelection => ({
    trousers,
    tee,
    knit,
    knitSkipped,
    fleece,
    fleeceSkipped,
    coat,
    coatSkipped,
    hat,
    hatSkipped,
    shoe,
    sock,
    group,
  });

  const writeSelection = (next: OutfitSelection) => {
    setTrouserId(next.trousers?.id ?? null);
    setTeeId(next.tee?.id ?? null);
    setKnitId(next.knit?.id ?? null);
    setKnitSkipped(next.knitSkipped);
    setFleeceId(next.fleece?.id ?? null);
    setFleeceSkipped(next.fleeceSkipped);
    setCoatId(next.coat?.id ?? null);
    setCoatSkipped(next.coatSkipped);
    setHatId(next.hat?.id ?? null);
    setHatSkipped(next.hatSkipped);
    setShoeId(next.shoe?.id ?? null);
    setSockId(next.sock?.id ?? null);
  };

  const stepReady = (next: OutfitSelection, which: Step) => {
    if (which === 1) return !!next.trousers;
    if (which === 2) return !!next.tee && (next.knit != null || next.knitSkipped);
    if (which === 3) {
      return (
        (next.fleece != null || next.fleeceSkipped) &&
        (next.coat != null || next.coatSkipped) &&
        (next.hat != null || next.hatSkipped)
      );
    }
    if (which === 4) return !!next.shoe && !!next.sock;
    return !!next.shoe && !!next.sock;
  };

  const applyLook = (look: SavedLook) => {
    touched.current = true;
    setAnchorId(null);
    setGroup(look.group);
    setTrouserId(look.trouserId);
    setTeeId(look.teeId);
    setKnitSkipped(look.knitSkipped);
    const legacyJacket = look.coatId === "coat-blouson";
    const movedMelange = !look.fleeceSkipped && look.fleeceId === "fleece-blue-melange";
    const wasLinen = !look.fleeceSkipped && look.fleeceId === "jacket-navy-linen";
    setKnitId(look.knitSkipped ? null : look.knitId || (movedMelange ? "knit-blue-melange-cardigan" : null));
    setFleeceId(look.fleeceSkipped || movedMelange || wasLinen ? null : legacyJacket ? "jacket-blouson" : look.fleeceId);
    setFleeceSkipped(wasLinen ? true : look.fleeceSkipped);
    setCoatId(wasLinen ? "coat-navy-mac" : look.coatSkipped || legacyJacket ? null : look.coatId);
    setCoatSkipped(wasLinen ? false : look.coatSkipped);
    setHatId(look.hatSkipped ? null : look.hatId);
    setHatSkipped(look.hatSkipped);
    setShoeId(look.shoeId);
    setSockId(look.sockId);
    const ready = look.trouserId && look.teeId && look.shoeId && look.sockId;
    setStep(ready ? 5 : 1);
  };

  useEffect(() => {
    if (!incoming) return;
    const token = `${incoming.id}:${incoming.updatedAt}`;
    if (seenIncoming.current === token) return;
    seenIncoming.current = token;
    applyLook(incoming);
  }, [incoming]);

  useEffect(() => {
    if (freshKey === 0) return;
    touched.current = true;
    setStep(1);
    setTrouserId(null);
    setTeeId(null);
    setKnitId(null);
    setKnitSkipped(false);
    setFleeceId(null);
    setFleeceSkipped(false);
    setCoatId(null);
    setCoatSkipped(false);
    setHatId(null);
    setHatSkipped(false);
    setShoeId(null);
    setSockId(null);
    setAnchorId(null);
    setHighWater(1);
  }, [freshKey]);

  const pickTrousers = (item: Trouser) => {
    if (!item || item.id === trouserId) return;
    touched.current = true;
    const first = !trouserId;
    const pinned = notePick(item.id, trouserId);
    const next = reconcile({ ...selection(), trousers: item }, pinned, item);
    writeSelection(next);
    if (first && highWater <= step) remark(PICK_LINES, 2);
    else remark(PICK_LINES);
  };

  const pickTee = (item: Item) => {
    touched.current = true;
    if (item.id === tee?.id) return;
    const wasReady = !!tee && knitDecided;
    const pinned = notePick(item.id, tee?.id ?? null);
    const next = reconcile({ ...selection(), tee: item }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 2) && highWater <= step) remark(PICK_LINES, 3);
    else remark(PICK_LINES);
  };

  const pickKnit = (item: Item) => {
    touched.current = true;
    if (item.id === knit?.id) return;
    const wasReady = !!tee && knitDecided;
    const pinned = notePick(item.id, knit?.id ?? null);
    const next = reconcile({ ...selection(), knit: item, knitSkipped: false }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 2) && highWater <= step) remark(PICK_LINES, 3);
    else remark(PICK_LINES);
  };

  const skipKnit = () => {
    touched.current = true;
    const wasReady = !!tee && knitDecided;
    const pinned = noteClear(knit?.id ?? null);
    const next = reconcile({ ...selection(), knit: null, knitSkipped: true }, pinned);
    writeSelection(next);
    if (!wasReady && stepReady(next, 2) && highWater <= step) remark(SKIP_KNIT, 3);
    else remark(SKIP_KNIT);
  };

  const pickFleece = (item: Item) => {
    touched.current = true;
    if (item.id === fleece?.id) return;
    const wasReady = outerDecided;
    const pinned = notePick(item.id, fleece?.id ?? null);
    const next = reconcile({ ...selection(), fleece: item, fleeceSkipped: false }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(PICK_LINES, 4);
    else remark(PICK_LINES);
  };

  const skipFleece = () => {
    touched.current = true;
    const wasReady = outerDecided;
    const pinned = noteClear(fleece?.id ?? null);
    const next = reconcile({ ...selection(), fleece: null, fleeceSkipped: true }, pinned);
    writeSelection(next);
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(SKIP_FLEECE, 4);
    else remark(SKIP_FLEECE);
  };

  const pickCoat = (item: Item) => {
    touched.current = true;
    if (item.id === coat?.id) return;
    const wasReady = outerDecided;
    const pinned = notePick(item.id, coat?.id ?? null);
    const next = reconcile({ ...selection(), coat: COATS.find((piece) => piece.id === item.id) ?? null, coatSkipped: false }, pinned, item);
    writeSelection(next);
    const pool = item.id === "coat-reiss" ? LONG_COAT : PICK_LINES;
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(pool, 4);
    else remark(pool);
  };

  const skipCoat = () => {
    touched.current = true;
    const wasReady = outerDecided;
    const pinned = noteClear(coat?.id ?? null);
    const next = reconcile({ ...selection(), coat: null, coatSkipped: true }, pinned);
    writeSelection(next);
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(SKIP_COAT, 4);
    else remark(SKIP_COAT);
  };

  const pickHat = (item: Item) => {
    touched.current = true;
    if (item.id === hat?.id) return;
    const wasReady = outerDecided;
    const pinned = notePick(item.id, hat?.id ?? null);
    const next = reconcile({ ...selection(), hat: item, hatSkipped: false }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(PICK_LINES, 4);
    else remark(PICK_LINES);
  };

  const skipHat = () => {
    touched.current = true;
    const wasReady = outerDecided;
    const pinned = noteClear(hat?.id ?? null);
    const next = reconcile({ ...selection(), hat: null, hatSkipped: true }, pinned);
    writeSelection(next);
    if (!wasReady && stepReady(next, 3) && highWater <= step) remark(SKIP_HAT, 4);
    else remark(SKIP_HAT);
  };

  const pickShoe = (item: Item) => {
    touched.current = true;
    if (item.id === shoe?.id) return;
    const wasReady = !!shoe && !!sock;
    const pinned = notePick(item.id, shoe?.id ?? null);
    const next = reconcile({ ...selection(), shoe: item }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 4) && highWater <= step) remark(PICK_LINES, 5);
    else remark(PICK_LINES);
  };

  const pickSock = (item: Sock) => {
    touched.current = true;
    if (item.id === sock?.id) return;
    const wasReady = !!shoe && !!sock;
    const pinned = notePick(item.id, sock?.id ?? null);
    const next = reconcile({ ...selection(), sock: item }, pinned, item);
    writeSelection(next);
    if (!wasReady && stepReady(next, 4) && highWater <= step) remark(PICK_LINES, 5);
    else remark(PICK_LINES);
  };

  const reset = () => {
    touched.current = true;
    setStep(1);
    setTrouserId(null);
    setTeeId(null);
    setKnitId(null);
    setFleeceId(null);
    setCoatId(null);
    setHatId(null);
    setShoeId(null);
    setSockId(null);
    setAnchorId(null);
    setKnitSkipped(false);
    setFleeceSkipped(false);
    setCoatSkipped(false);
    setHatSkipped(false);
    setHighWater(1);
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
    { label: "Fleece or jacket", item: fleece, skipped: fleeceSkipped, step: 3 },
    { label: "Coat", item: coat, skipped: coatSkipped, step: 3 },
    { label: "Hat", item: hat, skipped: hatSkipped, step: 3 },
    { label: "Shoes", item: shoe, skipped: false, step: 4 },
    { label: "Socks", item: sock, skipped: false, step: 4 },
  ];

  const worn: Worn = { trousers, tee, knit, fleece, coat, hat, shoe, sock, group };
  const trouserOptions = trouserChoices(group, worn, started);
  const tees = suggestedTees(worn, started);
  const knits = suggestedKnits(worn, started);
  const fleeces = suggestedFleeces(worn, started);
  const coats = suggestedCoats(worn, started);
  const hats = suggestedHats(worn, started);
  const shoes = suggestedShoes(worn, started);
  const socks = suggestedSocks(worn, started);
  const hasGrey = knits.some((item) => item.id === "knit-grey");

  const forward: Step | null = step < 5 ? ((step + 1) as Step) : null;
  const returnTo: Step | null = highWater > step ? highWater : null;
  const sameHop = forward != null && returnTo === forward;

  const finalePieces = [trousers, tee, knit, fleece, coat, hat, shoe, sock].filter((item): item is Item => item != null);
  const finale = step === 5 && gaps.length === 0 && trousers && tee && shoe && sock ? finalePieces : null;
  const leftOff = skippedLine([
    knitSkipped ? "No knit" : "",
    fleeceSkipped ? "No fleece or jacket" : "",
    coatSkipped ? "No coat" : "",
    hatSkipped ? "No hat" : "",
  ]);

  const figureLook: FigureLook = {
    trousers,
    tee,
    knit: knitSkipped ? null : knit,
    fleece: fleeceSkipped ? null : fleece,
    coat: coatSkipped ? null : coat,
    hat: hatSkipped ? null : hat,
    shoe,
    sock,
  };

  const describeLook = (look: SavedLook) => resolveLook(look);

  const draftLook = (): SavedLook => ({
    id: "",
    name: "",
    kind: "kept",
    date: null,
    profile: life.profile,
    group,
    trouserId,
    teeId,
    knitId,
    knitSkipped,
    fleeceId,
    fleeceSkipped,
    coatId,
    coatSkipped,
    hatId,
    hatSkipped,
    shoeId,
    sockId,
    createdAt: "",
    updatedAt: "",
  });

  const storeLooks = (next: SavedLook[]) => {
    const others = life.looks.filter((look) => look.profile !== life.profile);
    void life.saveLooks([...others, ...next]);
  };

  return (
    <SavesProvider
      looks={life.looks}
      diary={life.diary}
      profile={life.profile}
      current={draftLook()}
      describe={describeLook}
      onSave={(look) => {
        const rest = life.looks.filter((item) => item.profile !== life.profile || item.id !== look.id);
        storeLooks([...rest.filter((item) => item.profile === life.profile), look]);
      }}
      onLoad={applyLook}
      onDelete={(id) => storeLooks(life.looks.filter((item) => item.profile === life.profile && item.id !== id))}
    >
    <div className="builder">
      <div className="figure-pane">
        {chosen.length > 0 ? <Figure look={figureLook} caption="The outfit, worn" /> : <p className="figure-empty">Pick a piece.</p>}
      </div>
      <div className="builder-pane">
      <SavedOutfitLibrary />
      <div className="stepper" aria-label="Steps">
        {STEP_LABELS.map((label, index) => {
          const n = index + 1;
          const now = step === n;
          const done =
            !now &&
            (n === 1 ? !!trousers : n === 2 ? !!tee && knitDecided : n === 3 ? outerDecided : !!shoe && !!sock);
          return (
            <button
              key={label}
              type="button"
              className={now ? "step is-now" : done ? "step is-done" : "step"}
              aria-current={now ? "step" : undefined}
              onClick={() => setStep(n as Step)}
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
          {chosen.length > 0 ? <div className="stage-figure"><Figure look={figureLook} /></div> : null}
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
                    : "Edwin fitted and wide jeans, Uniqlo, Vuori joggers. The green cords come off duty too."}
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
                  {trouserOptions.map((item) => (
                    <Tile key={item.id} item={item} selected={trouserId === item.id} group={group} onSelect={() => pickTrousers(item)} />
                  ))}
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <h2 className="step-title">Top and knit</h2>
                <p className="quip">{quip}</p>
                <div className="pair">
                  <section>
                    <h3>Top</h3>
                    <p className="lede">
                      {group === "work"
                        ? "Darker first. White or cream only occasionally."
                        : trousers
                          ? `With the ${trousers.name.toLowerCase()}.`
                          : "The tee can wait. The jumper can go first."}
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
                        : trousers
                          ? "Optional. Pick a tee to refine these, or choose the knit first."
                          : "Start here if the jumper is the piece you want."}
                      {hasGrey
                        ? " The grey wool jumper is a favourite."
                        : trousers?.noGreyJumper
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

            {step === 3 ? (
              <>
                <h2 className="step-title">Fleece or jacket, coat and hat</h2>
                <p className="quip">{quip}</p>
                <p className="lede">All optional. One fleece or one jacket, over a knit and under a coat.</p>
                <section>
                  <h3>Fleece or jacket</h3>
                  <NoneToday selected={fleeceSkipped && !fleece} onSelect={skipFleece} />
                  <div className="tiles">
                    {fleeces.map((item) => (
                      <Tile
                        key={item.id}
                        item={item}
                        selected={fleeceId === item.id}
                        group={group}
                        context={{ trousers, shoe, coat }}
                        onSelect={() => pickFleece(item)}
                      />
                    ))}
                  </div>
                </section>
                <div className="pair outer-pair">
                  <section>
                    <h3>Coat</h3>
                    <p className="lede">The Reiss is long, below the hip. The Barbour and the sheepskin stop at the waist.</p>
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

            {step === 4 ? (
              <>
                <h2 className="step-title">Shoes and socks</h2>
                <p className="quip">{quip}</p>
                <div className="pair">
                  <section>
                    <h3>Shoes</h3>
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

            {step === 5 && gaps.length > 0 ? (
              <article className="finale">
                <p className="eyebrow">Before you go out</p>
                <h2>
                  Still <em>to choose</em>
                </h2>
                <p className="quip">{quip}</p>
                <p className="lede">These are required. Everything else can stay at home.</p>
                <div className="gap-list">
                  {gaps.map((gap) => (
                    <button key={gap.label} type="button" className="gap" onClick={() => setStep(gap.step)}>
                      <span className="gap-kicker">{gap.where}</span>
                      <span className="gap-label">{gap.label}</span>
                    </button>
                  ))}
                </div>
              </article>
            ) : null}

            {finale ? (
              <article className="finale">
                <p className="eyebrow">Ready to wear</p>
                <h2>
                  Your <em>outfit</em>
                </h2>
                <p className="vibe">{lookVibe(group, trousers, finalePieces)}</p>
                <p className="quip">{quip}</p>
                <Figure look={figureLook} caption="The outfit, worn" />
                <div className="finale-grid">
                  {finalePieces.map((item, index) => (
                    <div className="cell" key={item.id} style={{ animationDelay: `${40 + index * 45}ms` }}>
                      <Swatch item={item} labeled />
                      <p>{pieceName(item)}</p>
                    </div>
                  ))}
                </div>
                <p className="finale-line">{outfitLine(finalePieces)}</p>
                {leftOff ? <p className="finale-pop">{leftOff}</p> : null}
                <p className="finale-pop">{trousers ? popLine(trousers, finale) : ""}</p>
              </article>
            ) : null}
          </div>

          {step > 1 || forward || chosen.length > 0 ? (
            <div className="action-bar">
              {step > 1 ? (
                <button type="button" className="btn btn-quiet" onClick={back}>
                  Back
                </button>
              ) : null}
              {returnTo && (sameHop || returnTo !== forward) ? (
                <button type="button" className="btn btn-primary" onClick={() => setStep(returnTo)}>
                  Back to where I was
                </button>
              ) : null}
              {forward && !sameHop ? (
                <button type="button" className={returnTo ? "btn btn-quiet" : "btn btn-primary"} onClick={() => setStep(forward)}>
                  Next
                </button>
              ) : null}
              {chosen.length > 0 ? (
                <button type="button" className={step === 5 ? "btn btn-primary" : "btn btn-quiet"} onClick={reset}>
                  {step === 5 ? "Start again" : "Reset"}
                </button>
              ) : null}
            </div>
          ) : null}
          {chosen.length > 0 ? <SaveOutfitBar /> : null}
        </div>

        <aside className="rail" aria-label="Outfit so far">
          <div className="rail-card">
            <p className="eyebrow">So far</p>
            {chosen.length > 0 ? <Figure look={figureLook} /> : null}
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
                    slot.skipped ? (
                      <button type="button" className="rail-row is-skipped" onClick={() => setStep(slot.step)}>
                        <span className="rail-ghost is-ticked" aria-hidden="true">
                          <Check />
                        </span>
                        <span>
                          <span className="rail-kicker">{slot.label}</span>
                          <span className="rail-name">None today</span>
                        </span>
                      </button>
                    ) : (
                    <button
                      type="button"
                      className={
                        step === 5 && (slot.label === "Trousers" || slot.label === "Top" || slot.label === "Shoes" || slot.label === "Socks")
                          ? "rail-row is-empty is-needed"
                          : "rail-row is-empty"
                      }
                      onClick={() => setStep(slot.step)}
                    >
                      <span className="rail-ghost" />
                      <span>
                        <span className="rail-kicker">{slot.label}</span>
                        <span className={step === 5 && (slot.label === "Trousers" || slot.label === "Top" || slot.label === "Shoes" || slot.label === "Socks") ? "rail-name" : "rail-name mute"}>
                          {step === 5 && (slot.label === "Trousers" || slot.label === "Top" || slot.label === "Shoes" || slot.label === "Socks")
                            ? "Still to choose"
                            : "Not yet"}
                        </span>
                      </span>
                    </button>
                    )
                  )}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
      </div>
    </div>
    </SavesProvider>
  );
}
