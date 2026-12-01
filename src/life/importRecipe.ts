import { RECIPE_SCHEMA, type Recipe } from "./types";

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "recipe";
}

export function blankRecipe(name = ""): Recipe {
  const now = new Date().toISOString();
  return {
    schema: RECIPE_SCHEMA,
    id: slugify(name || "recipe"),
    name,
    servings: 2,
    prepMinutes: null,
    cookMinutes: null,
    categories: [],
    tags: [],
    rating: 0,
    favourite: false,
    notes: "",
    sourceUrl: "",
    ingredients: [],
    steps: [],
    makeAhead: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function uniqueId(name: string, taken: Set<string>): string {
  const base = slugify(name);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
