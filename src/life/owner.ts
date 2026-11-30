import type { Profile } from "./types";

/**
 * Whose wardrobe this running copy is.
 * This build is Ben's. A later Grace instance can set VITE_OWNER=grace
 * at build time, or open with ?owner=grace, and keep her own clothes
 * while the shared life-data files stay the same.
 */
export function wardrobeOwner(): Profile {
  const fromEnv = import.meta.env.VITE_OWNER;
  if (fromEnv === "grace" || fromEnv === "ben") return fromEnv;
  if (typeof window !== "undefined") {
    const query = new URLSearchParams(window.location.search).get("owner");
    if (query === "grace" || query === "ben") return query;
  }
  return "ben";
}
