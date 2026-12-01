import { faultFromSignIn, faultText, type KeyFault } from "./key";
import { emptyWardrobe, type ClothItem } from "./types";

const API = "https://api.github.com";

export class SpaceError extends Error {
  status: number;
  code: KeyFault | "other";
  constructor(status: number, message: string, code: KeyFault | "other" = "other") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const README = `# My clothes

This private space keeps your clothes for the clothes app.
The key stays on your phone. It is not saved in this space.
`;

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

export function cleanRepo(value: string): string {
  return value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
}

export function validRepo(value: string): boolean {
  return /^[\w.-]+\/[\w.-]+$/.test(value);
}

async function errorText(response: Response): Promise<{ message: string; expiration: string | null }> {
  const expiration = response.headers.get("github-authentication-token-expiration");
  try {
    const body = (await response.json()) as { message?: string };
    return { message: body.message ?? "", expiration };
  } catch {
    return { message: "", expiration };
  }
}

function signInError(status: number, message: string, expiration: string | null): SpaceError {
  const fault = faultFromSignIn(status, message, expiration) ?? "typo";
  return new SpaceError(status, faultText(fault, "my-clothes"), fault);
}

type Remote = { text: string; sha: string };

async function readFile(token: string, repo: string, path: string): Promise<Remote | null> {
  const response = await fetch(`${API}/repos/${repo}/contents/${path}`, { headers: headers(token) });
  if (response.status === 404) return null;
  if (!response.ok) {
    const info = await errorText(response);
    if (response.status === 401) throw signInError(401, info.message, info.expiration);
    if (response.status === 403) throw new SpaceError(403, faultText("write", "my-clothes"), "write");
    throw new SpaceError(response.status, "Could not read your space.");
  }
  const body = (await response.json()) as { content?: string; sha?: string };
  if (!body.content || !body.sha) return null;
  const binary = atob(body.content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return { text: new TextDecoder().decode(bytes), sha: body.sha };
}

async function writeFile(token: string, repo: string, path: string, text: string, sha: string | null, message: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const response = await fetch(`${API}/repos/${repo}/contents/${path}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: btoa(binary), sha: sha ?? undefined }),
  });
  if (!response.ok) {
    const info = await errorText(response);
    if (response.status === 401) throw signInError(401, info.message, info.expiration);
    if (response.status === 403 || response.status === 404) throw new SpaceError(response.status, faultText("write", "my-clothes"), "write");
    throw new SpaceError(response.status, "Could not save to your space.");
  }
}

async function ownedSpaces(token: string): Promise<string[] | null> {
  const response = await fetch(`${API}/user/repos?per_page=100&affiliation=owner&visibility=all`, { headers: headers(token) });
  if (!response.ok) return null;
  const body = (await response.json()) as Array<{ full_name?: string }>;
  if (!Array.isArray(body)) return null;
  return body.map((repo) => repo.full_name?.toLowerCase() ?? "").filter(Boolean);
}

export async function connectSpace(token: string, repoInput: string): Promise<string> {
  const repo = cleanRepo(repoInput);
  const spaceName = repo.split("/")[1] || "my-clothes";
  if (!validRepo(repo)) throw new SpaceError(400, faultText("name", spaceName), "name");
  const who = await fetch(`${API}/user`, { headers: headers(token) });
  if (!who.ok) {
    const info = await errorText(who);
    if (who.status === 401) throw signInError(401, info.message, info.expiration);
    throw new SpaceError(who.status, "Could not reach GitHub.");
  }
  const user = (await who.json()) as { login?: string };
  const owner = repo.split("/")[0] ?? "";
  if (user.login && owner.toLowerCase() !== user.login.toLowerCase()) {
    throw new SpaceError(400, `Your space should start with ${user.login}.`, "name");
  }
  const space = await fetch(`${API}/repos/${repo}`, { headers: headers(token) });
  if (space.status === 404) {
    const owned = await ownedSpaces(token);
    if (owned && owned.length === 0) throw new SpaceError(404, faultText("missing", spaceName), "missing");
    throw new SpaceError(404, faultText("repo", spaceName), "repo");
  }
  if (!space.ok) {
    const info = await errorText(space);
    if (space.status === 401) throw signInError(401, info.message, info.expiration);
    if (space.status === 403) throw new SpaceError(403, faultText("write", spaceName), "write");
    throw new SpaceError(space.status, "Could not open that space.");
  }
  const details = (await space.json()) as { permissions?: { push?: boolean } };
  if (details.permissions && details.permissions.push === false) {
    throw new SpaceError(403, faultText("write", spaceName), "write");
  }
  if (!(await readFile(token, repo, "README.md"))) {
    await writeFile(token, repo, "README.md", README, null, "Start the clothes space");
  }
  if (!(await readFile(token, repo, "wardrobe.json"))) {
    await writeFile(token, repo, "wardrobe.json", `${JSON.stringify(emptyWardrobe(), null, 2)}\n`, null, "Start an empty wardrobe");
  }
  return repo;
}

function parseWardrobe(text: string): ClothItem[] {
  try {
    const body = JSON.parse(text) as { items?: ClothItem[] };
    if (!Array.isArray(body.items)) return [];
    return body.items.filter((item) => item && item.id && item.name && item.color && item.type);
  } catch {
    return [];
  }
}

export async function loadWardrobe(token: string, repo: string): Promise<{ items: ClothItem[]; sha: string | null }> {
  const file = await readFile(token, repo, "wardrobe.json");
  if (!file) return { items: [], sha: null };
  return { items: parseWardrobe(file.text), sha: file.sha };
}

export async function saveWardrobe(token: string, repo: string, items: ClothItem[], sha: string | null): Promise<string | null> {
  const text = `${JSON.stringify({ items }, null, 2)}\n`;
  const current = sha ? { sha } : await readFile(token, repo, "wardrobe.json");
  await writeFile(token, repo, "wardrobe.json", text, current?.sha ?? null, "Save clothes");
  const saved = await readFile(token, repo, "wardrobe.json");
  return saved?.sha ?? null;
}
