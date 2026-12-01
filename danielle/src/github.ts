import { emptyWardrobe, type ClothItem } from "./types";

const API = "https://api.github.com";

export class SpaceError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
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

async function fail(response: Response, fallback: string): Promise<never> {
  if (response.status === 401) throw new SpaceError(401, "GitHub did not accept that key.");
  if (response.status === 403) throw new SpaceError(403, "That key cannot change this space.");
  if (response.status === 404) throw new SpaceError(404, "That space was not found. Use the name like your-name/my-clothes.");
  throw new SpaceError(response.status, fallback);
}

type Remote = { text: string; sha: string };

async function readFile(token: string, repo: string, path: string): Promise<Remote | null> {
  const response = await fetch(`${API}/repos/${repo}/contents/${path}`, { headers: headers(token) });
  if (response.status === 404) return null;
  if (!response.ok) await fail(response, "Could not read your space.");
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
  if (!response.ok) await fail(response, "Could not save to your space.");
}

export async function connectSpace(token: string, repoInput: string): Promise<string> {
  const repo = cleanRepo(repoInput);
  if (!validRepo(repo)) throw new SpaceError(400, "Type your space as your-name/my-clothes.");
  const who = await fetch(`${API}/user`, { headers: headers(token) });
  if (!who.ok) await fail(who, "Could not reach GitHub.");
  const space = await fetch(`${API}/repos/${repo}`, { headers: headers(token) });
  if (!space.ok) await fail(space, "Could not open that space.");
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
