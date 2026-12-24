import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useLife } from "../life/Life";
import { uniqueId } from "../life/importRecipe";
import { formatMeasure, guessAisle, isIngredientHeading, scaleIngredient, timersIn } from "../life/measure";
import { bookChapter, chefOptions, courseOptions, mainOptions, recipeChef, recipeCourses, recipeMains, sameChef } from "./filters";
import { recipeMatchesSearch } from "./search";
import { sharePaprikaRecipe } from "./paprika";
import { DEFAULT_SCALE, MIN_SCALE, formatScale, recipeYieldLabel, stepScale } from "./scale";
import { distinctSteps, shareRecipeCard, type ShareFormat } from "./shareCard";
import { reminderLine, reminderText, shoppingShortcutUrl, shortcutsLikely } from "../life/reminders";
import { agendaFor, downloadIcs, eventsForParty, monthMatrix } from "../life/calendar";
import { CHRISTMAS_LUNCH_MENU, menuPath, openPdf, partyMenu } from "../life/menu";
import {
  addDays,
  buildSchedule,
  dayLabel,
  describeItem,
  isoDate,
  linkedRecipeId,
  mondayOf,
  shopFromParty,
  shopFromPlan,
  weekDates,
} from "../life/plan";
import { applyArrivalTime, applyServeTime, normaliseClock, withTaskAnchor } from "../life/partyTime";
import { RecipeEnergy } from "../health/RecipeEnergy";
import { CoursePairing, WinePairing } from "./WinePairing";
import { pairParty } from "./pairing";
import { useOpenWine } from "../life/openWine";
import { PlanStep } from "./PlanStep";
import { PrepList } from "./PrepList";
import {
  newId,
  type MealSlot,
  type Party,
  type Recipe,
  type ShopItem,
} from "../life/types";

type Screen =
  | { name: "library" }
  | { name: "recipe"; id: string }
  | { name: "edit"; id: string | null }
  | { name: "cook"; id: string }
  | { name: "plan" }
  | { name: "prep" }
  | { name: "calendar" }
  | { name: "shop" }
  | { name: "parties" }
  | { name: "party"; id: string };

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner"];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function scrollContainer(): HTMLElement | null {
  const frame = document.querySelector("main.frame");
  if (!(frame instanceof HTMLElement)) return null;
  const overflow = getComputedStyle(frame).overflowY;
  return overflow === "auto" || overflow === "scroll" ? frame : null;
}

function readScroll(): number {
  const frame = scrollContainer();
  return frame ? frame.scrollTop : window.scrollY;
}

function writeScroll(y: number) {
  const frame = scrollContainer();
  if (frame) frame.scrollTop = y;
  else window.scrollTo(0, y);
}

function useWideLayout(): boolean {
  const query = "(min-width: 1024px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setWide(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return wide;
}

export function RecipesApp() {
  const life = useLife();
  const wide = useWideLayout();
  const [screen, setScreen] = useState<Screen>({ name: "library" });
  const pendingScroll = useRef<number | null>(null);

  useEffect(() => {
    if (!history.state?.recipesView) history.replaceState({ recipesView: "library" }, "");
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { recipesView?: string; id?: string; scroll?: number } | null;
      if (state?.recipesView === "recipe" && state.id) setScreen({ name: "recipe", id: state.id });
      else if (state?.recipesView === "cook" && state.id) setScreen({ name: "cook", id: state.id });
      else if (state?.recipesView === "edit") setScreen({ name: "edit", id: state.id ?? null });
      else if (state?.recipesView === "party" && state.id) {
        pendingScroll.current = typeof state.scroll === "number" ? state.scroll : null;
        setScreen({ name: "party", id: state.id });
      } else setScreen({ name: "library" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (screen.name === "party" && pendingScroll.current != null) {
      const y = pendingScroll.current;
      writeScroll(y);
      const frame = requestAnimationFrame(() => {
        writeScroll(y);
        pendingScroll.current = null;
      });
      return () => cancelAnimationFrame(frame);
    }
    if (screen.name === "recipe") {
      writeScroll(0);
      const frame = requestAnimationFrame(() => writeScroll(0));
      return () => cancelAnimationFrame(frame);
    }
  }, [screen]);

  const openRecipe = (id: string, fromPartyId?: string) => {
    if (fromPartyId) {
      const scroll = readScroll();
      const state = history.state as { recipesView?: string; id?: string } | null;
      const entry = { recipesView: "party", id: fromPartyId, scroll };
      // The party view itself is not on the stack until a step opens a recipe.
      if (state?.recipesView === "party" && state.id === fromPartyId) history.replaceState(entry, "");
      else history.pushState(entry, "");
    }
    history.pushState({ recipesView: "recipe", id }, "");
    setScreen({ name: "recipe", id });
  };

  const goBack = () => {
    if (history.state?.recipesView && history.state.recipesView !== "library") history.back();
    else setScreen({ name: "library" });
  };
  const recipe = screen.name === "recipe" || screen.name === "edit" || screen.name === "cook"
    ? life.recipes.find((item) => item.id === ("id" in screen ? screen.id : "")) ?? null
    : null;
  const split = wide && (screen.name === "recipe" || screen.name === "edit");
  const selectedId = split && "id" in screen && screen.id ? screen.id : "";
  const showLibrary = screen.name === "library" || split;

  return (
    <div className={split ? "recipes is-split" : "recipes"}>
      <div className="recipe-nav">
        <button type="button" aria-pressed={screen.name === "library"} onClick={() => setScreen({ name: "library" })}>
          Library
        </button>
        <button type="button" aria-pressed={screen.name === "plan"} onClick={() => setScreen({ name: "plan" })}>
          Plan
        </button>
        <button type="button" aria-pressed={screen.name === "prep"} onClick={() => setScreen({ name: "prep" })}>
          Prep
        </button>
        <button type="button" aria-pressed={screen.name === "calendar"} onClick={() => setScreen({ name: "calendar" })}>
          Calendar
        </button>
        <button type="button" aria-pressed={screen.name === "shop"} onClick={() => setScreen({ name: "shop" })}>
          Shop
        </button>
        <button type="button" aria-pressed={screen.name === "parties" || screen.name === "party"} onClick={() => setScreen({ name: "parties" })}>
          Parties
        </button>
      </div>
      {showLibrary || screen.name === "recipe" || screen.name === "edit" ? (
        <div className="recipes-split">
          <div className="recipes-master">{showLibrary ? <Library selectedId={selectedId} onOpen={openRecipe} onCreate={() => setScreen({ name: "edit", id: null })} /> : null}</div>
          <div className="recipes-detail">
            {screen.name === "recipe" && recipe ? (
              <RecipeView
                key={recipe.id}
                recipe={recipe}
                image={(recipe.imagePath && life.images[recipe.imagePath]) || recipe.imageUrl}
                onCook={() => {
                  history.pushState({ recipesView: "cook", id: recipe.id }, "");
                  setScreen({ name: "cook", id: recipe.id });
                }}
                onEdit={() => {
                  history.pushState({ recipesView: "edit", id: recipe.id }, "");
                  setScreen({ name: "edit", id: recipe.id });
                }}
                onBack={goBack}
              />
            ) : null}
            {screen.name === "edit" ? (
              <Editor
                key={screen.id ?? "new"}
                initial={recipe}
                onCancel={() => setScreen(recipe ? { name: "recipe", id: recipe.id } : { name: "library" })}
                onSave={async (next, photo) => {
                  await life.saveRecipe(next, photo);
                  if (history.state?.recipesView === "edit") history.replaceState({ recipesView: "recipe", id: next.id }, "");
                  else history.pushState({ recipesView: "recipe", id: next.id }, "");
                  setScreen({ name: "recipe", id: next.id });
                }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
      {screen.name === "cook" && recipe ? <Cook recipe={recipe} onClose={goBack} /> : null}
      {screen.name === "plan" ? <Planner onOpen={openRecipe} /> : null}
      {screen.name === "prep" ? <PrepList /> : null}
      {screen.name === "calendar" ? <MonthCalendar onOpen={openRecipe} /> : null}
      {screen.name === "shop" ? <ShopList /> : null}
      {screen.name === "parties" ? <PartyList onOpen={(id) => setScreen({ name: "party", id })} /> : null}
      {screen.name === "party" ? (
        <PartyDetail id={screen.id} onBack={() => setScreen({ name: "parties" })} onOpenRecipe={(recipeId) => openRecipe(recipeId, screen.id)} />
      ) : null}
    </div>
  );
}

function stars(rating: number): string {
  return "★".repeat(rating);
}

type LibraryLayout = "lines" | "chapters";

const CHAPTER_ORDER = ["Starter", "Main", "Side", "Dessert", "Baking", "Sauce"];
const CHAPTER_TITLE: Record<string, string> = {
  Starter: "Starters",
  Main: "Mains",
  Side: "Sides",
  Dessert: "Puddings",
  Baking: "Baking",
  Sauce: "Sauces",
};

function chapterTitle(name: string): string {
  return CHAPTER_TITLE[name] ?? name;
}

function recipePhoto(recipe: { imagePath?: string; imageUrl?: string }, images: Record<string, string>): string {
  return (recipe.imagePath && images[recipe.imagePath]) || recipe.imageUrl || "";
}

function groupChapters(recipes: Recipe[]) {
  const groups = new Map<string, Recipe[]>();
  for (const recipe of recipes) {
    const key = bookChapter(recipe).chapter;
    const list = groups.get(key) ?? [];
    list.push(recipe);
    groups.set(key, list);
  }
  const names = [...groups.keys()].sort((a, b) => {
    const ai = CHAPTER_ORDER.indexOf(a);
    const bi = CHAPTER_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  let page = 1;
  return names.map((name) => {
    const items = (groups.get(name) ?? []).map((recipe) => ({ recipe, page: page++ }));
    return { name, start: items[0]?.page ?? page, items };
  });
}

function RecipeChapters({
  recipes,
  images,
  chapter,
  selectedId,
  onOpen,
  onChapter,
}: {
  recipes: Recipe[];
  images: Record<string, string>;
  chapter: string | null;
  selectedId: string;
  onOpen: (id: string) => void;
  onChapter: (name: string | null) => void;
}) {
  const chapters = groupChapters(recipes);
  const open = chapters.find((item) => item.name === chapter) ?? null;
  if (!open) {
    return (
      <div className="recipe-contents">
        <h3>Contents</h3>
        {chapters.map((item) => (
          <button key={item.name} type="button" className="chapter-row" onClick={() => onChapter(item.name)}>
            <span>{chapterTitle(item.name)}</span>
            <span className="chapter-dots" aria-hidden="true" />
            <span className="chapter-page">{item.start}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="recipe-chapter">
      <button type="button" className="filter-chip" onClick={() => onChapter(null)}>
        Contents
      </button>
      <h3>{chapterTitle(open.name)}</h3>
      {open.items.map(({ recipe, page }) => {
        const photo = recipePhoto(recipe, images);
        return (
          <button key={recipe.id} type="button" className={recipe.id === selectedId ? "recipe-line is-open" : "recipe-line"} onClick={() => onOpen(recipe.id)}>
            <span className="chapter-page">{page}</span>
            {photo ? <img src={photo} alt="" /> : <span className="recipe-fallback">{recipe.name.slice(0, 1)}</span>}
            <span>{recipe.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function Library({ selectedId, onOpen, onCreate }: { selectedId: string; onOpen: (id: string) => void; onCreate: () => void }) {
  const { recipes, images } = useLife();
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("");
  const [main, setMain] = useState("");
  const [chef, setChef] = useState("");
  const [favourites, setFavourites] = useState(false);
  const [layout, setLayout] = useState<LibraryLayout>("lines");
  const [chapter, setChapter] = useState<string | null>(null);
  const [openFilter, setOpenFilter] = useState<"" | "course" | "main" | "chef">("");
  const courses = courseOptions(recipes);
  const mains = mainOptions(recipes);
  const chefs = chefOptions(recipes);
  const shown = recipes.filter((recipe) => {
    if (favourites && !recipe.favourite) return false;
    if (course && !recipeCourses(recipe).includes(course)) return false;
    if (main && !recipeMains(recipe).includes(main)) return false;
    if (chef && !sameChef(recipeChef(recipe), chef)) return false;
    return recipeMatchesSearch(recipe, query);
  });
  const active = [
    course ? { id: "course", label: course, clear: () => setCourse("") } : null,
    main ? { id: "main", label: main, clear: () => setMain("") } : null,
    chef ? { id: "chef", label: chef, clear: () => setChef("") } : null,
    favourites ? { id: "fav", label: "Favourites", clear: () => setFavourites(false) } : null,
  ].filter((item): item is { id: string; label: string; clear: () => void } => item != null);

  const choose = (kind: "course" | "main" | "chef", value: string) => {
    if (kind === "course") setCourse(value);
    if (kind === "main") setMain(value);
    if (kind === "chef") setChef(value);
    setOpenFilter("");
  };

  return (
    <section>
      <div className="library-head library-title">
        <h2 className="step-title">Recipes</h2>
        <div className="layout-toggle" role="group" aria-label="Library layout">
          <button type="button" aria-pressed={layout === "chapters"} onClick={() => { setLayout("chapters"); setChapter(null); }}>
            Book
          </button>
          <button type="button" aria-pressed={layout === "lines"} onClick={() => { setLayout("lines"); setChapter(null); }}>
            List
          </button>
        </div>
        <button type="button" className="filter-chip new-recipe" aria-label="New recipe" onClick={onCreate}>
          + New
        </button>
      </div>
      <label className="field">
        <span className="sr">Search recipes</span>
        <input value={query} placeholder="Search recipes" onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="filter-bar">
        <button type="button" className="filter-chip" aria-expanded={openFilter === "course"} onClick={() => setOpenFilter(openFilter === "course" ? "" : "course")}>
          Course
        </button>
        <button type="button" className="filter-chip" aria-expanded={openFilter === "main"} onClick={() => setOpenFilter(openFilter === "main" ? "" : "main")}>
          Main ingredient
        </button>
        <button type="button" className="filter-chip" aria-expanded={openFilter === "chef"} onClick={() => setOpenFilter(openFilter === "chef" ? "" : "chef")}>
          Chef
        </button>
        <button type="button" className="filter-chip" aria-pressed={favourites} onClick={() => setFavourites((value) => !value)}>
          Favourites
        </button>
      </div>
      {openFilter ? (
        <PickerSheet
          label={openFilter === "course" ? "Course" : openFilter === "main" ? "Main ingredient" : "Chef"}
          selected={openFilter === "course" ? course : openFilter === "main" ? main : chef}
          options={
            openFilter === "course"
              ? courses.map((option) => ({ value: option, label: option }))
              : openFilter === "main"
                ? mains.map((option) => ({ value: option, label: option }))
                : chefs.map((option) => ({ value: option.name, label: `${option.name} (${option.count})` }))
          }
          onChoose={(value) => choose(openFilter, value)}
          onClose={() => setOpenFilter("")}
        />
      ) : null}
      {active.length > 0 ? (
        <div className="filter-pills">
          {active.map((item) => (
            <button key={item.id} type="button" onClick={item.clear}>
              {item.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setCourse("");
              setMain("");
              setChef("");
              setFavourites(false);
            }}
          >
            Clear
          </button>
        </div>
      ) : null}
      {shown.length === 0 ? null : layout === "lines" ? (
        <div className="recipe-lines">
          {shown.map((recipe) => {
            const photo = recipePhoto(recipe, images);
            return (
              <button key={recipe.id} type="button" className={recipe.id === selectedId ? "recipe-line is-open" : "recipe-line"} onClick={() => onOpen(recipe.id)}>
                {photo ? <img src={photo} alt="" /> : <span className="recipe-fallback">{recipe.name.slice(0, 1)}</span>}
                <span>{recipe.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <RecipeChapters recipes={shown} images={images} chapter={chapter} selectedId={selectedId} onOpen={onOpen} onChapter={setChapter} />
      )}
    </section>
  );
}

function PickerSheet({
  label,
  options,
  selected,
  onChoose,
  onClose,
}: {
  label: string;
  options: Array<{ value: string; label: string }>;
  selected: string;
  onChoose: (value: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="picker-sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-grab" aria-hidden="true" />
        <p className="sheet-title">{label}</p>
        <div className="sheet-list">
          <button type="button" aria-pressed={selected === ""} onClick={() => onChoose("")}>
            Any
          </button>
          {options.map((option) => (
            <button key={option.value} type="button" aria-pressed={selected === option.value} onClick={() => onChoose(option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function RecipeView({
  recipe,
  image,
  onCook,
  onEdit,
  onBack,
}: {
  recipe: Recipe;
  image?: string;
  onCook: () => void;
  onEdit: () => void;
  onBack: () => void;
}) {
  const life = useLife();
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const [ticked, setTicked] = useState<string[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [mealOpen, setMealOpen] = useState(false);
  const [mealIds, setMealIds] = useState<string[]>([]);
  const factor = scale;
  const yieldLabel = recipeYieldLabel(recipe);
  const method = distinctSteps(recipe.steps);
  const photo = image || recipe.imageUrl;

  const share = async (format: ShareFormat) => {
    setSharing(true);
    try {
      await shareRecipeCard({ recipe, scale, photo, format });
      setShareOpen(false);
    } catch {
      life.reportError("Could not make the card on this phone.");
    } finally {
      setSharing(false);
    }
  };

  const sharePaprika = async () => {
    setSharing(true);
    try {
      await sharePaprikaRecipe({ recipe, scale, imageUrl: photo });
      setShareOpen(false);
    } catch {
      life.reportError("Could not make the Paprika file on this phone.");
    } finally {
      setSharing(false);
    }
  };

  return (
    <article className="recipe-view">
      <button type="button" className="back-btn" onClick={onBack}>
        Back
      </button>
      {photo ? <img className="recipe-hero" src={photo} alt="" /> : null}
      <h2 className="step-title">{recipe.name}</h2>
      {recipe.rating > 0 || recipe.categories.length > 0 || recipe.tags.length > 0 || recipeChef(recipe) ? (
        <p className="recipe-meta">
          {recipe.rating > 0 ? <span className="star-rating">{stars(recipe.rating)}</span> : null}
          {recipe.categories.length ? <span>{recipe.categories.join(", ")}</span> : null}
          {recipe.tags.length ? <span>{recipe.tags.join(", ")}</span> : null}
          {recipeChef(recipe) ? <span>{recipeChef(recipe)}</span> : null}
        </p>
      ) : null}
      {yieldLabel ? <p className="recipe-yield">{yieldLabel}</p> : null}
      <div className="recipe-scale">
        <button
          type="button"
          onClick={() => setScale((value) => stepScale(value, -1))}
          disabled={scale <= MIN_SCALE}
          aria-label="Smaller amount"
        >
          −
        </button>
        <span>{formatScale(scale)}</span>
        <button type="button" onClick={() => setScale((value) => stepScale(value, 1))} aria-label="Larger amount">
          +
        </button>
      </div>
      <RecipeEnergy recipe={recipe} />
      <div className="meal-with">
        <button type="button" className="btn btn-quiet" onClick={() => setMealOpen(true)}>
          Meal
        </button>
        {mealIds.map((id) => {
          const extra = life.recipes.find((item) => item.id === id);
          if (!extra) return null;
          return (
            <button key={id} type="button" className="meal-chip" onClick={() => setMealIds((current) => current.filter((item) => item !== id))}>
              {extra.name}
            </button>
          );
        })}
      </div>
      <WinePairing recipe={recipe} withRecipes={mealIds.map((id) => life.recipes.find((item) => item.id === id)).filter((item): item is Recipe => !!item)} />
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={onCook}>
          Cook
        </button>
        <button type="button" className="btn btn-quiet" onClick={onEdit}>
          Edit
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => void life.saveRecipe({ ...recipe, favourite: !recipe.favourite })}
        >
          {recipe.favourite ? "Unfavourite" : "Favourite"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setShareOpen(true)} disabled={sharing}>
          Share
        </button>
      </div>
      {mealOpen ? (
        <div className="sheet-backdrop" onClick={() => setMealOpen(false)}>
          <div className="picker-sheet" role="dialog" aria-modal="true" aria-label="Meal" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-grab" aria-hidden="true" />
            <p className="sheet-title">Meal</p>
            <div className="sheet-list">
              {life.recipes
                .filter((item) => item.id !== recipe.id)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={mealIds.includes(item.id)}
                    onClick={() =>
                      setMealIds((current) => (current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]))
                    }
                  >
                    {item.name}
                  </button>
                ))}
            </div>
          </div>
        </div>
      ) : null}
      {shareOpen ? (
        <div className="sheet-backdrop" onClick={() => setShareOpen(false)}>
          <div className="picker-sheet" role="dialog" aria-modal="true" aria-label="Share recipe" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-grab" aria-hidden="true" />
            <p className="sheet-title">Share</p>
            <div className="sheet-list">
              <button type="button" disabled={sharing} onClick={() => void share("a4")}>
                PDF, A4
              </button>
              <button type="button" disabled={sharing} onClick={() => void share("a5")}>
                PDF, A5
              </button>
              <button type="button" disabled={sharing} onClick={() => void share("png")}>
                Image
              </button>
              <button type="button" disabled={sharing} onClick={() => void sharePaprika()}>
                Paprika (.paprikarecipes)
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <h3>Ingredients</h3>
      <RemindersButton
        label="Add to shopping list"
        lines={recipe.ingredients
          .filter((ingredient) => !isIngredientHeading(ingredient))
          .map((ingredient) => {
            const scaled = scaleIngredient(ingredient, factor);
            return reminderLine(scaled.quantity, scaled.unit, scaled.item);
          })}
        onSent={() =>
          setAdded(recipe.ingredients.filter((ingredient) => !isIngredientHeading(ingredient)).map((ingredient) => ingredient.id))
        }
      />
      <ul className="tick-list">
        {recipe.ingredients.map((ingredient) => {
          if (isIngredientHeading(ingredient)) {
            return (
              <li key={ingredient.id} className="ingredient-heading">
                <span>{ingredient.item}</span>
              </li>
            );
          }
          const scaled = scaleIngredient(ingredient, factor);
          const done = ticked.includes(ingredient.id);
          const onList = added.includes(ingredient.id);
          const line = reminderLine(scaled.quantity, scaled.unit, scaled.item);
          return (
            <li key={ingredient.id} className="ingredient-row">
              <label>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => setTicked((current) => (done ? current.filter((id) => id !== ingredient.id) : [...current, ingredient.id]))}
                />
                <span>
                  {formatMeasure(scaled.quantity, scaled.unit)} {scaled.item}
                </span>
              </label>
              <button
                type="button"
                className={onList ? "ing-add is-added" : "ing-add"}
                aria-pressed={onList}
                aria-label={onList ? `${ingredient.item} added to shopping list` : `Add ${ingredient.item} to shopping list`}
                onClick={() =>
                  void sendShoppingLines([line], life.reportError).then((ok) => {
                    if (ok) setAdded((current) => (current.includes(ingredient.id) ? current : [...current, ingredient.id]));
                  })
                }
              >
                {onList ? <AddedMark /> : <AddMark />}
              </button>
            </li>
          );
        })}
      </ul>
      <h3>Method</h3>
      <ol className="method">
        {method.map((step) => (
          <li key={step.id}>{step.text}</li>
        ))}
      </ol>
      {recipe.notes ? <p className="lede">{recipe.notes}</p> : null}
      {recipe.sourceUrl ? (
        <p className="lede">
          <a href={recipe.sourceUrl}>Source</a>
        </p>
      ) : null}
    </article>
  );
}

function Editor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Recipe | null;
  onSave: (recipe: Recipe, photo?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { recipes } = useLife();
  const [name, setName] = useState(initial?.name ?? "");
  const [servings, setServings] = useState(String(initial?.servings ?? 2));
  const [categories, setCategories] = useState((initial?.categories ?? []).join(", "));
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [prep, setPrep] = useState(initial?.prepMinutes?.toString() ?? "");
  const [cook, setCook] = useState(initial?.cookMinutes?.toString() ?? "");
  const [ingredients, setIngredients] = useState(
    initial?.ingredients.length ? initial.ingredients : [{ id: newId("ing"), quantity: null, unit: "", item: "", aisle: "Other" }],
  );
  const [steps, setSteps] = useState(initial?.steps.length ? initial.steps : [{ id: newId("step"), text: "" }]);
  const [ahead, setAhead] = useState(initial?.makeAhead ?? []);
  const [photo, setPhoto] = useState<string | undefined>();

  const save = () => {
    const taken = new Set(recipes.map((recipe) => recipe.id));
    if (initial) taken.delete(initial.id);
    const id = initial?.id ?? uniqueId(name || "recipe", taken);
    const now = new Date().toISOString();
    const recipe: Recipe = {
      schema: 1,
      id,
      name: name.trim() || "Untitled",
      servings: Math.max(1, Number(servings) || 1),
      prepMinutes: prep ? Number(prep) : null,
      cookMinutes: cook ? Number(cook) : null,
      categories: splitList(categories),
      tags: splitList(tags),
      rating,
      favourite: initial?.favourite ?? false,
      notes,
      author: author.trim() || undefined,
      sourceUrl,
      ingredients: ingredients
        .filter((item) => item.item.trim())
        .map((item) => ({ ...item, aisle: item.aisle && item.aisle !== "Other" ? item.aisle : guessAisle(item.item) })),
      steps: steps.filter((step) => step.text.trim()),
      makeAhead: ahead.filter((item) => item.text.trim()),
      imagePath: initial?.imagePath,
      imageUrl: initial?.imageUrl,
      ...(initial?.winePairing ? { winePairing: initial.winePairing } : {}),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    };
    void onSave(recipe, photo);
  };

  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <h2 className="step-title">{initial ? "Edit recipe" : "New recipe"}</h2>
      {photo || initial?.imageUrl ? <img className="draft-photo" src={photo || initial?.imageUrl} alt="" /> : null}
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <div className="editor-row">
        <label className="field">
          <span>Servings</span>
          <input inputMode="decimal" value={servings} onChange={(event) => setServings(event.target.value)} />
        </label>
        <label className="field">
          <span>Prep minutes</span>
          <input inputMode="numeric" value={prep} onChange={(event) => setPrep(event.target.value)} />
        </label>
        <label className="field">
          <span>Cook minutes</span>
          <input inputMode="numeric" value={cook} onChange={(event) => setCook(event.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Categories</span>
        <input value={categories} placeholder="Dinner, pudding" onChange={(event) => setCategories(event.target.value)} />
      </label>
      <label className="field">
        <span>Tags</span>
        <input value={tags} placeholder="sunday, quick" onChange={(event) => setTags(event.target.value)} />
      </label>
      <div className="chip-row" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} type="button" className="filter-chip" aria-pressed={rating === value} onClick={() => setRating(value)}>
            {value} star{value === 1 ? "" : "s"}
          </button>
        ))}
      </div>
      <h3>Ingredients</h3>
      {ingredients.map((ingredient, index) => (
        <div className="editor-row" key={ingredient.id}>
          <label className="field">
            <span className="sr">Quantity</span>
            <input
              aria-label="Quantity"
              value={ingredient.quantity ?? ""}
              onChange={(event) => updateIngredient(setIngredients, index, { quantity: event.target.value === "" ? null : Number(event.target.value) })}
            />
          </label>
          <label className="field">
            <span className="sr">Unit</span>
            <input aria-label="Unit" value={ingredient.unit} placeholder="g" onChange={(event) => updateIngredient(setIngredients, index, { unit: event.target.value })} />
          </label>
          <label className="field grow">
            <span className="sr">Ingredient</span>
            <input aria-label="Ingredient" value={ingredient.item} placeholder="tomatoes" onChange={(event) => updateIngredient(setIngredients, index, { item: event.target.value })} />
          </label>
        </div>
      ))}
      <button type="button" className="btn btn-quiet" onClick={() => setIngredients((current) => [...current, { id: newId("ing"), quantity: null, unit: "", item: "", aisle: "Other" }])}>
        Add ingredient
      </button>
      <h3>Steps</h3>
      {steps.map((step, index) => (
        <label className="field" key={step.id}>
          <span>Step {index + 1}</span>
          <textarea value={step.text} onChange={(event) => setSteps((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, text: event.target.value } : item)))} />
        </label>
      ))}
      <button type="button" className="btn btn-quiet" onClick={() => setSteps((current) => [...current, { id: newId("step"), text: "" }])}>
        Add step
      </button>
      <h3>Make-ahead</h3>
      {ahead.map((hint, index) => (
        <div className="editor-row" key={hint.id}>
          <label className="field">
            <span className="sr">Days before</span>
            <input
              aria-label="Days before"
              inputMode="numeric"
              value={hint.dayOffset}
              onChange={(event) =>
                setAhead((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, dayOffset: Number(event.target.value) } : item)))
              }
            />
          </label>
          <label className="field grow">
            <span className="sr">Make-ahead note</span>
            <input
              aria-label="Make-ahead note"
              value={hint.text}
              onChange={(event) => setAhead((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, text: event.target.value } : item)))}
            />
          </label>
        </div>
      ))}
      <button type="button" className="btn btn-quiet" onClick={() => setAhead((current) => [...current, { id: newId("ahead"), dayOffset: -1, text: "" }])}>
        Add make-ahead
      </button>
      <label className="field">
        <span>Notes</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <label className="field">
        <span>Chef</span>
        <input value={author} placeholder="The cook or writer" onChange={(event) => setAuthor(event.target.value)} />
      </label>
      <label className="field">
        <span>Source URL</span>
        <input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} />
      </label>
      <label className="field">
        <span>Photo</span>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => setPhoto(String(reader.result));
            reader.readAsDataURL(file);
          }}
        />
      </label>
      <div className="action-bar">
        <button type="submit" className="btn btn-primary">
          Save recipe
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function updateIngredient(
  setIngredients: Dispatch<SetStateAction<Recipe["ingredients"]>>,
  index: number,
  patch: Partial<Recipe["ingredients"][number]>,
) {
  setIngredients((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
}

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function Cook({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [awake, setAwake] = useState<"on" | "off" | "unknown">("unknown");
  const steps = distinctSteps(recipe.steps);
  const step = steps[index];
  const timers = step ? timersIn(step.text) : [];

  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    let cancel = false;
    const request = async () => {
      const wakeLock = navigator.wakeLock;
      if (!wakeLock) {
        setAwake("off");
        return;
      }
      try {
        lock = await wakeLock.request("screen");
        if (!cancel) setAwake("on");
      } catch {
        if (!cancel) setAwake("off");
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancel = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);

  return (
    <div className="cook" role="dialog" aria-label="Cook mode">
      <p className="eyebrow">
        Step {index + 1} of {Math.max(steps.length, 1)}
        {awake === "on" ? " · Screen stays on" : awake === "off" ? " · This browser may dim the screen" : ""}
      </p>
      <h2>{step?.text ?? "No steps yet."}</h2>
      <div className="chip-row">
        {timers.map((timer) => (
          <Timer key={`${timer.label}-${timer.seconds}`} label={timer.label} seconds={timer.seconds} />
        ))}
      </div>
      <div className="action-bar">
        <button type="button" className="btn btn-quiet" onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}>
          Previous
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIndex((value) => Math.min(steps.length - 1, value + 1))}
          disabled={index >= steps.length - 1}
        >
          Next step
        </button>
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function Timer({ label, seconds }: { label: string; seconds: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left == null || left <= 0) return;
    const id = window.setTimeout(() => setLeft((value) => (value == null ? value : value - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [left]);
  const shown = left == null ? label : left <= 0 ? "Done" : formatClock(left);
  return (
    <button type="button" className="timer" onClick={() => setLeft(left == null ? seconds : seconds)}>
      {shown}
    </button>
  );
}

function formatClock(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function MonthCalendar({ onOpen }: { onOpen: (id: string) => void }) {
  const life = useLife();
  const today = isoDate(new Date());
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(today);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const weeks = monthMatrix(year, month);
  const agenda = agendaFor(selected, life.plan, life.recipes, life.parties);
  const title = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <section>
      <div className="library-head">
        <h2 className="step-title">{title}</h2>
        <div className="action-bar">
          <button type="button" className="btn btn-quiet" onClick={() => setCursor(new Date(year, month - 1, 1))}>
            Previous month
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setCursor(new Date(year, month + 1, 1))}>
            Next month
          </button>
        </div>
      </div>
      <div className="month-names">
        {DAY_NAMES.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="month">
        {weeks.flat().map((date) => {
          const day = agendaFor(date, life.plan, life.recipes, life.parties);
          const outside = Number(date.slice(5, 7)) - 1 !== month;
          const marks = [
            ...day.meals.map((meal) => meal.name),
            ...day.parties.filter((item) => item.offset === 0).map((item) => item.party.name),
            ...day.parties.filter((item) => item.offset !== 0).map((item) => `${item.party.name} prep`),
          ];
          return (
            <button
              key={date}
              type="button"
              className={selected === date ? "month-day is-selected" : outside ? "month-day is-outside" : "month-day"}
              aria-label={date}
              aria-pressed={selected === date}
              onClick={() => setSelected(date)}
            >
              <span className={date === today ? "month-num is-today" : "month-num"}>{Number(date.slice(8))}</span>
              {marks.slice(0, 2).map((mark) => (
                <span key={mark} className="month-mark">
                  {mark}
                </span>
              ))}
            </button>
          );
        })}
      </div>
      <article className="day-card">
        <h3>{selected}</h3>
        {agenda.meals.length === 0 && agenda.parties.length === 0 ? <p className="lede">Nothing planned.</p> : null}
        {agenda.meals.map((meal) => (
          <button key={meal.slot} type="button" className="party-row" onClick={() => onOpen(meal.recipeId)}>
            <span>{meal.label}</span>
            <span>{meal.name}</span>
          </button>
        ))}
        {agenda.parties.map((item) => (
          <section key={`${item.party.id}-${item.offset}`}>
            <div className="library-head">
              <h3>
                {item.offset === 0 ? item.party.name : `${item.party.name}: prep`}
              </h3>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() =>
                  downloadIcs(
                    `${item.party.id}-${item.offset}.ics`,
                    eventsForParty(item.party).filter((event) => event.date === selected),
                  )
                }
              >
                Add to calendar
              </button>
            </div>
            <ul className="tick-list">
              {item.tasks.length === 0 ? <li className="lede">The party itself.</li> : null}
              {item.tasks.map((task) => (
                <li key={task.id}>
                  {task.time ? `${task.time} · ` : ""}
                  {task.anchor === "arrival" ? "Arrival · " : ""}
                  {task.text}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </section>
  );
}

function Planner({ onOpen }: { onOpen: (id: string) => void }) {
  const life = useLife();
  const [week, setWeek] = useState(life.plan.weekOf || mondayOf());
  const [picking, setPicking] = useState<{ date: string; slot: MealSlot } | null>(null);
  const days = weekDates(week);
  const plan = life.plan.weekOf === week ? life.plan : { ...life.plan, weekOf: week };

  const assign = (date: string, slot: MealSlot, id: string | null) => {
    const days = { ...plan.days, [date]: { ...plan.days[date], [slot]: id } };
    void life.savePlan({ schema: 1, weekOf: week, days });
    setPicking(null);
  };

  return (
    <section>
      <div className="library-head">
        <h2 className="step-title">This week</h2>
        <div className="action-bar">
          <button type="button" className="btn btn-quiet" onClick={() => setWeek(addDays(week, -7))}>
            Previous week
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setWeek(addDays(week, 7))}>
            Next week
          </button>
        </div>
      </div>
      <div className="week">
        {days.map((date, index) => (
          <section key={date} className="week-day">
            <h3>
              {DAY_NAMES[index]} <span>{date.slice(5)}</span>
            </h3>
            {SLOTS.map((slot) => {
              const id = plan.days[date]?.[slot];
              const recipe = life.recipes.find((item) => item.id === id);
              return (
                <div key={slot} className="meal-slot">
                  <button type="button" onClick={() => setPicking({ date, slot })}>
                    <span className="rail-kicker">{slot}</span>
                    <span>{recipe?.name ?? "Choose"}</span>
                  </button>
                  {recipe ? (
                    <button type="button" className="text-link" onClick={() => onOpen(recipe.id)}>
                      Open
                    </button>
                  ) : null}
                </div>
              );
            })}
          </section>
        ))}
      </div>
      {picking ? (
        <div className="picker" role="dialog" aria-label="Choose a recipe">
          <h3>Choose</h3>
          <button type="button" className="btn btn-quiet" onClick={() => assign(picking.date, picking.slot, null)}>
            Clear
          </button>
          <ul className="tick-list">
            {life.recipes.map((recipe) => (
              <li key={recipe.id}>
                <button type="button" onClick={() => assign(picking.date, picking.slot, recipe.id)}>
                  {recipe.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function RemindersButton({ lines, label = "Add to Reminders", onSent }: { lines: string[]; label?: string; onSent?: () => void }) {
  const life = useLife();
  const text = reminderText(lines);

  const send = async () => {
    const ok = await sendShoppingLines(lines, life.reportError);
    if (ok) onSent?.();
  };

  return (
    <div className="reminders">
      <button type="button" className="btn btn-quiet" onClick={() => void send()} disabled={!text}>
        {label}
      </button>
    </div>
  );
}

async function sendShoppingLines(lines: string[], reportError: (message: string) => void): Promise<boolean> {
  const text = reminderText(lines);
  if (!text) return false;
  if (!shortcutsLikely()) {
    const copied = await copyList(text);
    if (!copied) {
      reportError("Could not copy the list.");
      return false;
    }
    return true;
  }
  window.location.href = shoppingShortcutUrl(text);
  return true;
}

function AddMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M8 3 V13 M3 8 H13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function AddedMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M3.2 8.3 L6.4 11.4 L12.8 4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

async function copyList(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function ShopList() {
  const life = useLife();
  const groups = useMemo(() => {
    const map = new Map<string, ShopItem[]>();
    for (const item of life.shopping.items) {
      const list = map.get(item.aisle) ?? [];
      list.push(item);
      map.set(item.aisle, list);
    }
    return [...map.entries()];
  }, [life.shopping.items]);

  const rebuild = () => {
    const items = shopFromPlan(life.plan, life.recipes, life.shopping.items);
    void life.saveShopping({ schema: 1, items, updatedAt: new Date().toISOString() });
  };

  const toggle = (id: string) => {
    const items = life.shopping.items.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item));
    void life.saveShopping({ ...life.shopping, items });
  };

  return (
    <section>
      <div className="library-head">
        <h2 className="step-title">Shopping</h2>
        <button type="button" className="btn btn-primary" onClick={rebuild}>
          From this week
        </button>
      </div>
      <RemindersButton lines={life.shopping.items.map((item) => reminderLine(item.quantity, item.unit, item.item))} />
      {groups.length === 0 ? <p className="lede">Nothing on the list.</p> : null}
      {groups.map(([aisle, items]) => (
        <section key={aisle}>
          <h3>{aisle}</h3>
          <ul className="tick-list">
            {items.map((item) => (
              <li key={item.id}>
                <label>
                  <input type="checkbox" checked={item.checked} onChange={() => toggle(item.id)} />
                  <span>
                    {describeItem(item)}
                    <small>{item.from.join(", ")}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

function PartyList({ onOpen }: { onOpen: (id: string) => void }) {
  const life = useLife();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:30");
  const [arrival, setArrival] = useState("");
  const [guests, setGuests] = useState("");
  const [menu, setMenu] = useState<string[]>([]);

  const create = () => {
    const id = uniqueId(name || "dinner", new Set(life.parties.map((party) => party.id)));
    const chosen = life.recipes.filter((recipe) => menu.includes(recipe.id));
    const serveTime = normaliseClock(time) || "19:30";
    const arrivalTime = normaliseClock(arrival);
    const party: Party = {
      schema: 1,
      id,
      name: name.trim() || "Dinner",
      date: date || mondayOf(),
      serveTime,
      guests: guests.split(",").map((guest) => guest.trim()).filter(Boolean),
      menu: chosen.map((recipe) => ({ recipeId: recipe.id, servings: recipe.servings })),
      notes: "",
      tasks: buildSchedule(chosen, serveTime),
      shopping: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (arrivalTime) party.arrivalTime = arrivalTime;
    party.shopping = shopFromParty(party, life.recipes);
    void life.saveParty(party);
    onOpen(id);
  };

  return (
    <section>
      <h2 className="step-title">Dinner parties</h2>
      {life.parties.map((party) => (
        <button key={party.id} type="button" className="party-row" onClick={() => onOpen(party.id)}>
          <span>{party.name}</span>
          <span className="tile-note">
            {party.date} · {party.guests.length} guests
          </span>
        </button>
      ))}
      <h3>New party</h3>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        <span>Date</span>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <div className="editor-row party-times">
        <label className="field">
          <span>Arrival</span>
          <input type="time" value={arrival} onChange={(event) => setArrival(event.target.value)} />
        </label>
        <label className="field">
          <span>Serving</span>
          <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Guests</span>
        <input value={guests} placeholder="Grace, Sam" onChange={(event) => setGuests(event.target.value)} />
      </label>
      <ul className="tick-list">
        {life.recipes.map((recipe) => (
          <li key={recipe.id}>
            <label>
              <input
                type="checkbox"
                checked={menu.includes(recipe.id)}
                onChange={() => setMenu((current) => (current.includes(recipe.id) ? current.filter((id) => id !== recipe.id) : [...current, recipe.id]))}
              />
              <span>{recipe.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary" onClick={create}>
        Build the schedule
      </button>
    </section>
  );
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function PartyMenu({ party, onSave }: { party: Party; onSave: (next: Party) => void }) {
  const life = useLife();
  const openWine = useOpenWine();
  const input = useRef<HTMLInputElement>(null);
  const path = menuPath(party);
  const groups = partyMenu(party, life.recipes);
  const courses = pairParty(party, life.recipes, life.cellar.wines);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!life.connected) {
      life.reportError("Connect life-data to save a menu.");
      return;
    }
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      life.reportError("The menu needs to be a PDF.");
      return;
    }
    try {
      const dataUrl = await readDataUrl(file);
      const nextPath = `parties/attachments/${party.id}.pdf`;
      const saved = await life.saveAttachment(nextPath, dataUrl);
      if (!saved) return;
      onSave({ ...party, menuFile: nextPath });
    } catch {
      life.reportError("Could not read that file.");
    }
  };

  const remove = () => {
    if (!life.connected) life.reportError("Connect life-data to save a menu.");
    if (path && path !== CHRISTMAS_LUNCH_MENU) void life.deleteAttachment(path);
    onSave({ ...party, menuFile: "" });
  };

  return (
    <section className="party-menu">
      <div className="library-head">
        <h3>Menu</h3>
        {path ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              const cached = life.images[path];
              if (cached) {
                openPdf(cached);
                return;
              }
              void life.openAttachment(path).then((data) => {
                if (data) openPdf(data);
              });
            }}
          >
            Open
          </button>
        ) : (
          <button type="button" className="btn btn-quiet" onClick={() => window.print()}>
            Print
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={() => input.current?.click()}>
          Upload
        </button>
        {path ? (
          <button type="button" className="btn btn-quiet" onClick={remove}>
            Remove
          </button>
        ) : null}
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void upload(file);
          }}
        />
      </div>
      {groups.map((group, index) => {
        const row = courses[index];
        if (path && group.course && !row?.pairing) return null;
        return (
          <div key={group.course || "dishes"}>
            {group.course ? <h3>{group.course}</h3> : null}
            {group.course ? (
              <>
                {path ? null : (
                  <ul className="menu-dishes">
                    {group.dishes.map((dish) => (
                      <li key={dish.id}>
                        <p>{dish.name}</p>
                        {dish.description ? <p>{dish.description}</p> : null}
                      </li>
                    ))}
                  </ul>
                )}
                {row?.pairing ? <CoursePairing meal={row.pairing} onOpen={openWine} /> : null}
              </>
            ) : (
              <ul className="menu-dishes">
                {group.dishes.map((dish, dishIndex) => (
                  <li key={dish.id}>
                    <p>{dish.name}</p>
                    {!path && dish.description ? <p>{dish.description}</p> : null}
                    {row?.byDish?.[dishIndex] ? <CoursePairing meal={row.byDish[dishIndex]} onOpen={openWine} /> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

function PartyDetail({ id, onBack, onOpenRecipe }: { id: string; onBack: () => void; onOpenRecipe: (recipeId: string) => void }) {
  const life = useLife();
  const party = life.parties.find((item) => item.id === id);
  const [notes, setNotes] = useState(party?.notes ?? "");
  if (!party) return <p className="lede">That party has gone missing.</p>;

  const save = (next: Party) => void life.saveParty(next);
  const offsets = [...new Set([...party.tasks.map((task) => task.dayOffset), 0])].sort((a, b) => a - b);

  return (
    <article>
      <button type="button" className="btn btn-quiet" onClick={onBack}>
        Parties
      </button>
      <h2 className="step-title">{party.name}</h2>
      <p className="lede">
        {party.date}
        {party.guests.length ? ` · ${party.guests.join(", ")}` : ""}
      </p>
      <div className="editor-row party-times">
        <label className="field">
          <span>Arrival</span>
          <input
            type="time"
            value={party.arrivalTime ?? ""}
            onChange={(event) => save(applyArrivalTime(party, event.target.value))}
          />
        </label>
        <label className="field">
          <span>Serving</span>
          <input
            type="time"
            value={normaliseClock(party.serveTime) || party.serveTime}
            onChange={(event) => save(applyServeTime(party, event.target.value))}
          />
        </label>
      </div>
      <button type="button" className="btn btn-quiet" onClick={() => downloadIcs(`${party.id}.ics`, eventsForParty(party))}>
        Add all days
      </button>
      <PartyMenu party={party} onSave={save} />
      {offsets.map((offset) => (
        <section key={offset}>
          <div className="library-head">
            <h3>
              {dayLabel(offset)} <span className="tile-note">{addDays(party.date, offset)}</span>
            </h3>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() =>
                downloadIcs(
                  `${party.id}-${offset}.ics`,
                  eventsForParty(party).filter((event) => event.date === addDays(party.date, offset)),
                )
              }
            >
              Add to calendar
            </button>
          </div>
          <ul className="tick-list">
            {party.tasks
              .filter((task) => task.dayOffset === offset)
              .map((task) => (
                <PlanStep
                  key={task.id}
                  task={task}
                  recipeId={linkedRecipeId(task, life.recipes)}
                  onOpen={onOpenRecipe}
                  onToggle={() =>
                    save({
                      ...party,
                      tasks: party.tasks.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)),
                    })
                  }
                  onText={(text) =>
                    save({
                      ...party,
                      tasks: party.tasks.map((item) => (item.id === task.id ? { ...item, text } : item)),
                    })
                  }
                  onCommit={(next) =>
                    save({
                      ...party,
                      tasks: party.tasks.map((item) =>
                        item.id === task.id
                          ? withTaskAnchor({ ...item, text: next.text, time: normaliseClock(next.time) }, next.anchor)
                          : item,
                      ),
                    })
                  }
                />
              ))}
          </ul>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              save({
                ...party,
                tasks: [
                  ...party.tasks,
                  { id: newId("task"), dayOffset: offset, time: "", text: "", recipeId: "", done: false },
                ],
              })
            }
          >
            Add step
          </button>
        </section>
      ))}
      <h3>Shopping</h3>
      <ul className="tick-list">
        {party.shopping.map((item) => (
          <li key={item.id}>
            <label>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() =>
                  save({
                    ...party,
                    shopping: party.shopping.map((entry) => (entry.id === item.id ? { ...entry, checked: !entry.checked } : entry)),
                  })
                }
              />
              <span>{describeItem(item)}</span>
            </label>
          </li>
        ))}
      </ul>
      <label className="field">
        <span>Notes</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => save({ ...party, notes })}
        />
      </label>
    </article>
  );
}
