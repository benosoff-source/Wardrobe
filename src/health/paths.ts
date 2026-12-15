import type { Profile } from "../life/types";

export function healthPerson(person: string): Profile {
  return person === "grace" ? "grace" : "ben";
}

export function healthPaths(person: string) {
  const who = healthPerson(person);
  const root = `health/${who}`;
  return {
    root,
    profile: `${root}/profile.json`,
    weights: `${root}/weights.json`,
    weeksDir: `${root}/weeks`,
    week: (monday: string) => `${root}/weeks/${monday}.json`,
    nutrition: "health/nutrition.json",
  };
}
