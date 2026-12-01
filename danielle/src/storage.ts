const PREFIX = "danielle.";

export type Mode = "github" | "local";

export type Space = {
  mode: Mode;
  token: string | null;
  repo: string | null;
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value == null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, value);
  } catch {
    throw new Error("This phone could not save that.");
  }
}

export function loadSpace(): Space | null {
  const mode = read("mode");
  if (mode !== "github" && mode !== "local") return null;
  return { mode, token: read("token"), repo: read("repo") };
}

export function saveLocalSpace() {
  write("mode", "local");
  write("token", null);
  write("repo", null);
}

export function saveGitHubSpace(token: string, repo: string) {
  write("mode", "github");
  write("token", token);
  write("repo", repo);
}

export function forgetKey() {
  write("token", null);
  write("repo", null);
  write("mode", "local");
}

export function themeKey(): string {
  return PREFIX + "theme";
}
