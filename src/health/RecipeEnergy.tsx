import { useEffect } from "react";
import type { Recipe } from "../life/types";
import { formatKcal } from "./dates";
import { formatServings, logRecipePortion } from "./HealthApp";
import { useHealth } from "./useHealth";

export function RecipeEnergy({ recipe }: { recipe: Recipe }) {
  const health = useHealth();
  const figures = health.figures(recipe);
  useEffect(() => {
    void health.ensureNutrition([recipe]);
  }, [health, recipe]);

  if (!figures || figures.kcalPerServing <= 0) return null;
  const remaining = health.todayView?.remaining ?? 0;
  const fit = remaining > 0 ? Math.floor((remaining / figures.kcalPerServing) * 10) / 10 : 0;
  const suggest = fit >= 1 ? 1 : fit >= 0.5 ? fit : 0;
  const upTo = fit > 1 ? Math.min(fit, 3) : 0;
  const grams = figures.gramsPerServing && suggest > 0 ? Math.round(figures.gramsPerServing * suggest) : undefined;
  const slot =
    health.todayView?.slots.find((item) => item.slot === "dinner" && !item.skipped)?.slot ??
    health.todayView?.slots.find((item) => !item.skipped)?.slot ??
    "dinner";

  return (
    <section className="health-portion" data-screen="health-portion">
      <p>
        <strong>{formatKcal(figures.kcalPerServing)}</strong> kcal a serving
        {figures.gramsPerServing ? <span> · {figures.gramsPerServing} g</span> : null}
      </p>
      {suggest > 0 ? (
        <p>
          {formatServings(suggest)}
          {grams ? ` · ${grams} g` : ""}
          {upTo > suggest ? ` · up to ${formatServings(upTo)}` : ""}
        </p>
      ) : null}
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          const servings = suggest > 0 ? suggest : 1;
          const kcal = Math.round(figures.kcalPerServing * servings);
          const portionGrams = figures.gramsPerServing ? Math.round(figures.gramsPerServing * servings) : undefined;
          void health.saveEntry(logRecipePortion(recipe, servings, kcal, portionGrams, slot, health.today));
        }}
      >
        Log this
      </button>
    </section>
  );
}
