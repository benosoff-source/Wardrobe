import { recipeCourses } from "../recipes/filters";
import type { Party, Recipe } from "./types";

/** Already in life-data. The Christmas lunch plan uses this until someone uploads another. */
export const CHRISTMAS_LUNCH_MENU = "parties/attachments/christmas-lunch-2026-menus.pdf";

const COURSE_ORDER = ["Starter", "Main", "Side", "Dessert", "Baking", "Sauce"];

export type MenuDish = { id: string; name: string; description: string };
export type MenuGroup = { course: string; dishes: MenuDish[] };

export function isChristmasLunch2026(party: { name: string; date: string }): boolean {
  const name = party.name.toLowerCase().replace(/\s+/g, " ").trim();
  return name.includes("christmas") && name.includes("lunch") && (name.includes("2026") || party.date.startsWith("2026-12-25"));
}

/** The PDF to show, or "" when the plan should use the generated menu. */
export function menuPath(party: Party): string {
  if (party.menuFile !== undefined) return party.menuFile;
  return isChristmasLunch2026(party) ? CHRISTMAS_LUNCH_MENU : "";
}

export function withMenuFile(party: Party): Party {
  if (party.menuFile !== undefined) return party;
  const path = menuPath(party);
  return path ? { ...party, menuFile: path } : party;
}

/** First sentence of the notes, without a source line. */
export function menuBlurb(recipe: Recipe): string {
  const notes = recipe.notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^source\s*:/i.test(line))
    .join(" ");
  if (!notes) return "";
  const sentence = notes.split(/(?<=[.!?])\s/)[0] ?? notes;
  if (sentence.length <= 140) return sentence;
  return `${sentence.slice(0, 137).trimEnd()}…`;
}

function courseOf(recipe: Recipe | undefined): string {
  if (!recipe) return "";
  const courses = recipeCourses(recipe);
  return COURSE_ORDER.find((course) => courses.includes(course)) ?? courses[0] ?? "";
}

/** Dishes from the plan, grouped when the recipes name a course. */
export function partyMenu(party: Party, recipes: Recipe[]): MenuGroup[] {
  const dishes = party.menu.map((item) => {
    const recipe = recipes.find((entry) => entry.id === item.recipeId);
    return {
      id: item.recipeId,
      name: recipe?.name || "Dish",
      description: recipe ? menuBlurb(recipe) : "",
      course: courseOf(recipe),
    };
  });
  const named = dishes.filter((dish) => dish.course);
  const listed = (dish: { id: string; name: string; description: string }) => ({
    id: dish.id,
    name: dish.name,
    description: dish.description,
  });
  if (named.length === 0) return [{ course: "", dishes: dishes.map(listed) }];
  const present = new Set(named.map((dish) => dish.course));
  const order = [...COURSE_ORDER.filter((course) => present.has(course)), ...[...present].filter((course) => !COURSE_ORDER.includes(course))];
  const groups = order.map((course) => ({
    course,
    dishes: dishes.filter((dish) => dish.course === course).map(listed),
  }));
  const rest = dishes.filter((dish) => !dish.course).map(listed);
  if (rest.length) groups.push({ course: "", dishes: rest });
  return groups;
}

export function openPdf(dataUrl: string): void {
  const comma = dataUrl.indexOf(",");
  const base64 = comma === -1 ? dataUrl : dataUrl.slice(comma + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const opened = window.open(url, "_blank", "noopener");
  if (opened) return;
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  link.click();
}
