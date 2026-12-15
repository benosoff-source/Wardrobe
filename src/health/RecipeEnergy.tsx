import { useEffect } from "react";
import { newId, type Recipe } from "../life/types";
import { formatKcal, londonNow } from "./dates";
import { formatServings, logRecipePortion } from "./HealthApp";
import { ownPortion } from "./people";
import { useHealth } from "./useHealth";

export function RecipeEnergy({ recipe }: { recipe: Recipe }) {
  const health = useHealth();
  const figures = health.figures(recipe);
  useEffect(() => {
    void health.ensureNutrition([recipe]);
  }, [health, recipe]);

  if (!figures || figures.kcalPerServing <= 0) return null;
  const viewed = health.glances.find((item) => item.person === health.person);
  const mine = ownPortion(figures.kcalPerServing, figures.gramsPerServing, viewed?.remaining ?? null);
  const slot =
    health.todayView.slots.find((item) => item.slot === "dinner" && !item.skipped)?.slot ??
    health.todayView.slots.find((item) => !item.skipped)?.slot ??
    "dinner";

  return (
    <section className="health-portion" data-screen="health-portion">
      <p>
        <strong>{formatKcal(figures.kcalPerServing)}</strong> kcal a serving
        {figures.gramsPerServing ? <span> · {figures.gramsPerServing} g</span> : null}
      </p>
      <ul className="health-portions">
        {health.glances.map((item) => {
          const portion = ownPortion(figures.kcalPerServing, figures.gramsPerServing, item.remaining);
          return (
            <li key={item.person}>
              {item.label} {formatServings(portion.servings)} · {formatKcal(portion.kcal)} kcal
              {portion.grams ? ` · ${portion.grams} g` : ""}
            </li>
          );
        })}
      </ul>
      <div className="health-sheet-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void health.saveEntry(logRecipePortion(recipe, mine.servings, mine.kcal, mine.grams, slot, health.today))}
        >
          Log
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() =>
            void health.logBoth((person) => {
              const glance = health.glances.find((item) => item.person === person);
              const portion = ownPortion(figures.kcalPerServing, figures.gramsPerServing, glance?.remaining ?? null);
              return {
                id: newId("log"),
                date: health.today,
                time: londonNow().time,
                slot: "dinner",
                name: recipe.name,
                quantity: formatServings(portion.servings),
                grams: portion.grams,
                kcal: portion.kcal,
                recipeId: recipe.id,
                servings: portion.servings,
                source: "app",
              };
            })
          }
        >
          Both
        </button>
      </div>
    </section>
  );
}
