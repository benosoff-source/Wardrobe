import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useLife } from "../life/Life";
import {
  draftFromPage,
  draftFromYouTube,
  importPaprika,
  readRecipePage,
  recipeFromText,
  uniqueId,
  youtubeVideoUrl,
} from "../life/importRecipe";
import { formatMeasure, guessAisle, isIngredientHeading, timersIn, tidyMeasure } from "../life/measure";
import { chefOptions, courseOptions, mainOptions, recipeChef, recipeCourses, recipeMains, sameChef } from "./filters";
import { shareRecipeCard, type ShareFormat, type ShareResult } from "./shareCard";
import { reminderLine, reminderText, shoppingShortcutUrl, shortcutsLikely } from "../life/reminders";
import { agendaFor, downloadIcs, eventsForParty, monthMatrix } from "../life/calendar";
import {
  addDays,
  buildSchedule,
  dayLabel,
  describeItem,
  isoDate,
  mondayOf,
  shopFromParty,
  shopFromPlan,
  weekDates,
} from "../life/plan";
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
  | { name: "edit"; id: string | null; draft?: Recipe; photo?: string }
  | { name: "cook"; id: string }
  | { name: "import" }
  | { name: "plan" }
  | { name: "calendar" }
  | { name: "shop" }
  | { name: "parties" }
  | { name: "party"; id: string };

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner"];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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

  useEffect(() => {
    if (!history.state?.recipesView) history.replaceState({ recipesView: "library" }, "");
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { recipesView?: string; id?: string } | null;
      if (state?.recipesView === "recipe" && state.id) setScreen({ name: "recipe", id: state.id });
      else if (state?.recipesView === "cook" && state.id) setScreen({ name: "cook", id: state.id });
      else if (state?.recipesView === "edit") setScreen({ name: "edit", id: state.id ?? null });
      else setScreen({ name: "library" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openRecipe = (id: string) => {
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
  const split = wide && (screen.name === "library" || screen.name === "recipe" || screen.name === "edit");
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
        <button type="button" aria-pressed={screen.name === "calendar"} onClick={() => setScreen({ name: "calendar" })}>
          Calendar
        </button>
        <button type="button" aria-pressed={screen.name === "shop"} onClick={() => setScreen({ name: "shop" })}>
          Shop
        </button>
        <button type="button" aria-pressed={screen.name === "parties" || screen.name === "party"} onClick={() => setScreen({ name: "parties" })}>
          Parties
        </button>
        <button type="button" aria-pressed={screen.name === "import"} onClick={() => setScreen({ name: "import" })}>
          Import
        </button>
      </div>
      <p className="sync-line">{life.detail}</p>
      {showLibrary || screen.name === "recipe" || screen.name === "edit" ? (
        <div className="recipes-split">
          <div className="recipes-master">{showLibrary ? <Library selectedId={selectedId} onOpen={openRecipe} onCreate={() => setScreen({ name: "edit", id: null })} /> : null}</div>
          <div className="recipes-detail">
            {split && screen.name === "library" ? <p className="lede recipes-placeholder">Choose a recipe.</p> : null}
            {screen.name === "recipe" && recipe ? (
              <RecipeView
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
                key={screen.draft?.id ?? screen.id ?? "new"}
                initial={screen.draft ?? recipe}
                review={Boolean(screen.draft)}
                seedPhoto={screen.photo}
                onCancel={() => setScreen(screen.draft ? { name: "import" } : recipe ? { name: "recipe", id: recipe.id } : { name: "library" })}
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
      {screen.name === "import" ? (
        <Importer
          onDone={(id) => {
            if (!id) {
              setScreen({ name: "library" });
              return;
            }
            history.pushState({ recipesView: "recipe", id }, "");
            setScreen({ name: "recipe", id });
          }}
          onDraft={(draft, photo) => setScreen({ name: "edit", id: null, draft, photo })}
        />
      ) : null}
      {screen.name === "plan" ? <Planner onOpen={openRecipe} /> : null}
      {screen.name === "calendar" ? <MonthCalendar onOpen={openRecipe} /> : null}
      {screen.name === "shop" ? <ShopList /> : null}
      {screen.name === "parties" ? <PartyList onOpen={(id) => setScreen({ name: "party", id })} /> : null}
      {screen.name === "party" ? <PartyDetail id={screen.id} onBack={() => setScreen({ name: "parties" })} /> : null}
    </div>
  );
}

function stars(rating: number): string {
  return "★".repeat(rating);
}

function Library({ selectedId, onOpen, onCreate }: { selectedId: string; onOpen: (id: string) => void; onCreate: () => void }) {
  const { recipes, images } = useLife();
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("");
  const [main, setMain] = useState("");
  const [chef, setChef] = useState("");
  const [favourites, setFavourites] = useState(false);
  const [openFilter, setOpenFilter] = useState<"" | "course" | "main" | "chef">("");
  const courses = courseOptions(recipes);
  const mains = mainOptions(recipes);
  const chefs = chefOptions(recipes);
  const shown = recipes.filter((recipe) => {
    if (favourites && !recipe.favourite) return false;
    if (course && !recipeCourses(recipe).includes(course)) return false;
    if (main && !recipeMains(recipe).includes(main)) return false;
    if (chef && !sameChef(recipeChef(recipe), chef)) return false;
    const haystack = `${recipe.name} ${recipe.tags.join(" ")} ${recipe.categories.join(" ")} ${recipeChef(recipe)} ${recipe.ingredients.map((item) => item.item).join(" ")}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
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
      <div className="library-head">
        <h2 className="step-title">Recipes</h2>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          New recipe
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
      {shown.length === 0 ? (
        <p className="lede">The kitchen is quiet. Add a recipe, or import the lot from Paprika.</p>
      ) : (
        <div className="recipe-grid">
          {shown.map((recipe) => {
            const photo = (recipe.imagePath && images[recipe.imagePath]) || recipe.imageUrl;
            return (
              <button key={recipe.id} type="button" className={recipe.id === selectedId ? "recipe-card is-open" : "recipe-card"} onClick={() => onOpen(recipe.id)}>
                {photo ? <img src={photo} alt="" /> : <span className="recipe-fallback">{recipe.name.slice(0, 1)}</span>}
                <span className="recipe-card-body">
                  <span className="tile-name">{recipe.name}</span>
                  {recipe.rating > 0 || recipe.favourite || recipe.categories[0] ? (
                    <span className="tile-note">
                      {recipe.favourite ? <span>Favourite</span> : null}
                      {recipe.rating > 0 ? <span className="star-rating">{stars(recipe.rating)}</span> : null}
                      {recipe.categories[0] ? <span>{recipe.categories[0]}</span> : null}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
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

function shareStatus(result: ShareResult): string {
  if (result === "shared") return "Shared.";
  if (result === "copied") return "Saved the card on this phone. The words are copied as well.";
  if (result === "downloaded") return "Saved the card on this phone.";
  return "";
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
  const [servings, setServings] = useState(recipe.servings || 1);
  const [ticked, setTicked] = useState<string[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [sharing, setSharing] = useState(false);
  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const photo = image || recipe.imageUrl;

  const share = async (format: ShareFormat) => {
    setSharing(true);
    setShareMessage("");
    try {
      const result = await shareRecipeCard({ recipe, servings, photo, format });
      setShareOpen(false);
      setShareMessage(shareStatus(result));
    } catch {
      setShareMessage("Could not make the card on this phone.");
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
      <div className="servings">
        <button type="button" onClick={() => setServings((value) => Math.max(1, value - 1))} aria-label="Fewer servings">
          −
        </button>
        <span>
          {servings} {servings === 1 ? "serving" : "servings"}
        </span>
        <button type="button" onClick={() => setServings((value) => value + 1)} aria-label="More servings">
          +
        </button>
      </div>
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
      {shareMessage ? (
        <p className="sync-line" role="status">
          {shareMessage}
        </p>
      ) : null}
      {shareOpen ? (
        <div className="sheet-backdrop" onClick={() => setShareOpen(false)}>
          <div className="picker-sheet" role="dialog" aria-modal="true" aria-label="Share recipe" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-grab" aria-hidden="true" />
            <p className="sheet-title">Share</p>
            <p className="lede">A card made on this phone, with the words as well. Nothing is uploaded.</p>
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
            </div>
          </div>
        </div>
      ) : null}
      <h3>Ingredients</h3>
      <RemindersButton
        lines={recipe.ingredients
          .filter((ingredient) => !isIngredientHeading(ingredient))
          .map((ingredient) => {
            const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
            return reminderLine(scaled.quantity, scaled.unit, ingredient.item);
          })}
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
          const scaled = tidyMeasure(ingredient.quantity, ingredient.unit, factor);
          const done = ticked.includes(ingredient.id);
          return (
            <li key={ingredient.id}>
              <label>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => setTicked((current) => (done ? current.filter((id) => id !== ingredient.id) : [...current, ingredient.id]))}
                />
                <span>
                  {formatMeasure(scaled.quantity, scaled.unit)} {ingredient.item}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <h3>Method</h3>
      <ol className="method">
        {recipe.steps.map((step) => (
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
  review,
  seedPhoto,
  onSave,
  onCancel,
}: {
  initial: Recipe | null;
  review?: boolean;
  seedPhoto?: string;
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
  const [photo, setPhoto] = useState<string | undefined>(seedPhoto);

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
      <h2 className="step-title">{review ? "Review recipe" : initial ? "Edit recipe" : "New recipe"}</h2>
      {review ? <p className="lede">Check this draft, then save it.</p> : null}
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
      <p className="lede">Used by the dinner-party schedule. Day offset is how many days before the party.</p>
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
  const step = recipe.steps[index];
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
        Step {index + 1} of {Math.max(recipe.steps.length, 1)}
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
          onClick={() => setIndex((value) => Math.min(recipe.steps.length - 1, value + 1))}
          disabled={index >= recipe.steps.length - 1}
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

function Importer({ onDone, onDraft }: { onDone: (id: string | null) => void; onDraft: (recipe: Recipe, photo?: string) => void }) {
  const life = useLife();
  const cameraInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [video, setVideo] = useState("");
  const [paste, setPaste] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [summary, setSummary] = useState("");

  const openDraft = (recipe: Recipe | null, photo?: string) => {
    if (!recipe?.name.trim()) {
      setNotice("Nothing in that text looked like a recipe.");
      return;
    }
    const id = uniqueId(recipe.name, new Set(life.recipes.map((item) => item.id)));
    onDraft({ ...recipe, id }, photo);
  };

  const fromUrl = async () => {
    setNotice("");
    setBusy("Reading the page…");
    try {
      const body = await readRecipePage(url.trim());
      const draft = draftFromPage(body, url.trim());
      if (!draft) {
        setNotice("That page had no recipe. Use Paste text instead.");
        return;
      }
      openDraft(draft);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read that page.");
    } finally {
      setBusy("");
    }
  };

  const fromVideo = async () => {
    setNotice("");
    if (!youtubeVideoUrl(video)) {
      setNotice("That does not look like a YouTube link.");
      return;
    }
    setBusy("Reading the video…");
    try {
      openDraft(await draftFromYouTube(video.trim()));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read that video.");
    } finally {
      setBusy("");
    }
  };

  const fromPhoto = async (file: File) => {
    setNotice("");
    setBusy("Reading the photo…");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read that photo."));
        reader.readAsDataURL(file);
      });
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      let text = "";
      try {
        text = (await worker.recognize(dataUrl)).data.text;
      } finally {
        await worker.terminate();
      }
      if (!text.trim()) {
        setNotice("No words were found in that photo.");
        return;
      }
      openDraft(recipeFromText(text), dataUrl);
    } catch {
      setNotice("Could not read that photo.");
    } finally {
      setBusy("");
    }
  };

  const fromPaste = () => {
    setNotice("");
    openDraft(recipeFromText(paste));
  };

  const fromPaprika = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = importPaprika(bytes, life.recipes);
    await life.importRecipes(
      result.imported,
      result.photos.map((photo) => ({ path: photo.id, dataUrl: photo.dataUrl })),
    );
    setSummary(
      `Imported ${result.imported.length}. Skipped ${result.skipped} already here by name and source. ${result.failed} couldn't be read. ${result.photos.length} photos kept.`,
    );
  };

  return (
    <section>
      <h2 className="step-title">Import</h2>
      <p className="lede">These four make a draft. Check it, then save.</p>
      <h3>From a page</h3>
      <label className="field">
        <span>Recipe URL</span>
        <input value={url} placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
      </label>
      <button type="button" className="btn btn-primary" onClick={() => void fromUrl()} disabled={!url.trim() || Boolean(busy)}>
        Read page
      </button>
      <h3>From a YouTube link</h3>
      <label className="field">
        <span>Video URL</span>
        <input value={video} placeholder="https://www.youtube.com/watch?v=" onChange={(event) => setVideo(event.target.value)} />
      </label>
      <button type="button" className="btn btn-primary" onClick={() => void fromVideo()} disabled={!video.trim() || Boolean(busy)}>
        Read video
      </button>
      <h3>From a photo</h3>
      <p className="lede">Take a photo or choose one. The words are read on this phone.</p>
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={() => cameraInput.current?.click()} disabled={Boolean(busy)}>
          Take a photo
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => photoInput.current?.click()} disabled={Boolean(busy)}>
          Choose a photo
        </button>
      </div>
      <input
        ref={cameraInput}
        className="visually-hidden"
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Take a photo of a recipe"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void fromPhoto(file);
          event.target.value = "";
        }}
      />
      <input
        ref={photoInput}
        className="visually-hidden"
        type="file"
        accept="image/*"
        aria-label="Choose a photo of a recipe"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void fromPhoto(file);
          event.target.value = "";
        }}
      />
      <h3>Paste text</h3>
      <label className="field">
        <span>Recipe text</span>
        <textarea value={paste} onChange={(event) => setPaste(event.target.value)} rows={8} placeholder="Ingredients, then the method" />
      </label>
      <button type="button" className="btn btn-primary" onClick={fromPaste} disabled={!paste.trim() || Boolean(busy)}>
        Make a draft
      </button>
      {busy ? (
        <p className="fallback-note" role="status">
          {busy}
        </p>
      ) : null}
      {notice ? (
        <p className="fallback-note" role="status">
          {notice}
        </p>
      ) : null}
      <h3>Paprika</h3>
      <p className="lede">Export a .paprikarecipes file. Photos come with it. Duplicates are name plus source.</p>
      <label className="field">
        <span>Paprika file</span>
        <input
          type="file"
          accept=".paprikarecipes,.zip,application/zip"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void fromPaprika(file);
          }}
        />
      </label>
      {summary ? (
        <p className="fallback-note" role="status">
          {summary}
        </p>
      ) : null}
      <button type="button" className="btn btn-quiet" onClick={() => onDone(null)}>
        Back to library
      </button>
    </section>
  );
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

function RemindersButton({ lines }: { lines: string[] }) {
  const [message, setMessage] = useState("");
  const [help, setHelp] = useState(false);
  const text = reminderText(lines);

  const send = async () => {
    if (!text) {
      setMessage("Nothing to add.");
      return;
    }
    if (!shortcutsLikely()) {
      const copied = await copyList(text);
      setMessage(copied ? "Copied. Shortcuts is not on this device, so paste the list into Reminders." : "Could not copy the list.");
      return;
    }
    window.location.href = shoppingShortcutUrl(text);
    setMessage("Opening Add to Shopping.");
  };

  return (
    <div className="reminders">
      <div className="action-bar">
        <button type="button" className="btn btn-quiet" onClick={() => void send()} disabled={!text}>
          Add to Reminders
        </button>
        <button type="button" className="text-link" onClick={() => setHelp((open) => !open)}>
          Set up once
        </button>
      </div>
      {message ? (
        <p className="sync-line" role="status">
          {message}
        </p>
      ) : null}
      {help ? <RemindersHelp /> : null}
    </div>
  );
}

function RemindersHelp() {
  return (
    <div className="filter-sheet reminders-help">
      <p>The app cannot write to Reminders. It opens a Shortcut named Add to Shopping. Make that Shortcut once. There is no share link.</p>
      <ol>
        <li>In Reminders, tap Add List and name it Shopping.</li>
        <li>In Shortcuts, tap + and name the shortcut Add to Shopping.</li>
        <li>Add Receive. Set the input to Text.</li>
        <li>Add Split Text. Split by New Lines.</li>
        <li>Add Repeat with Each.</li>
        <li>Inside the repeat, add Add New Reminder. Set the text to Repeat Item and the list to Shopping.</li>
        <li>Tap Done.</li>
      </ol>
    </div>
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
      <p className="lede">Same ingredient and unit are added together, then grouped by aisle.</p>
      <RemindersButton lines={life.shopping.items.map((item) => reminderLine(item.quantity, item.unit, item.item))} />
      {groups.length === 0 ? <p className="lede">Nothing on the list. Plan a few meals first.</p> : null}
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
  const [guests, setGuests] = useState("");
  const [menu, setMenu] = useState<string[]>([]);

  const create = () => {
    const id = uniqueId(name || "dinner", new Set(life.parties.map((party) => party.id)));
    const chosen = life.recipes.filter((recipe) => menu.includes(recipe.id));
    const party: Party = {
      schema: 1,
      id,
      name: name.trim() || "Dinner",
      date: date || mondayOf(),
      serveTime: time || "19:30",
      guests: guests.split(",").map((guest) => guest.trim()).filter(Boolean),
      menu: chosen.map((recipe) => ({ recipeId: recipe.id, servings: recipe.servings })),
      notes: "",
      tasks: buildSchedule(chosen, time || "19:30"),
      shopping: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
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
      <div className="editor-row">
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="field">
          <span>Serve</span>
          <input value={time} onChange={(event) => setTime(event.target.value)} />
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

function PartyDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const life = useLife();
  const party = life.parties.find((item) => item.id === id);
  const [notes, setNotes] = useState(party?.notes ?? "");
  if (!party) return <p className="lede">That party has gone missing.</p>;

  const save = (next: Party) => void life.saveParty(next);
  const offsets = [...new Set(party.tasks.map((task) => task.dayOffset))].sort((a, b) => a - b);

  return (
    <article>
      <button type="button" className="btn btn-quiet" onClick={onBack}>
        Parties
      </button>
      <h2 className="step-title">{party.name}</h2>
      <p className="lede">
        {party.date} · serve {party.serveTime}
        {party.guests.length ? ` · ${party.guests.join(", ")}` : ""}
      </p>
      <button type="button" className="btn btn-quiet" onClick={() => downloadIcs(`${party.id}.ics`, eventsForParty(party))}>
        Add all days
      </button>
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
                <li key={task.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={() =>
                        save({
                          ...party,
                          tasks: party.tasks.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)),
                        })
                      }
                    />
                    <span>
                      {task.time ? `${task.time} · ` : ""}
                      <input
                        className="inline-edit"
                        defaultValue={task.text}
                        aria-label="Task"
                        onBlur={(event) => {
                          if (event.target.value === task.text) return;
                          save({
                            ...party,
                            tasks: party.tasks.map((item) => (item.id === task.id ? { ...item, text: event.target.value } : item)),
                          });
                        }}
                      />
                    </span>
                  </label>
                </li>
              ))}
          </ul>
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
