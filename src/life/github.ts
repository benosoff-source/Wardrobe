import { mergeDoc } from "./merge";

const API = "https://api.github.com";
export const LIFE_REPO = "benosoff-source/life-data";

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type RemoteFile = { text: string; sha: string };
export type RemoteEntry = { path: string; type: "file" | "dir"; sha: string };

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function encodePath(path: string): string {
  return path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

async function readError(response: Response): Promise<GitHubError> {
  let detail = `GitHub responded ${response.status}.`;
  try {
    const body = (await response.json()) as { message?: string };
    if (body.message && !/token|authorization/i.test(body.message)) detail = body.message;
  } catch {
    /* The status is enough. */
  }
  if (response.status === 401) detail = "GitHub refused that token.";
  if (response.status === 403) detail = "That token cannot read or write life-data.";
  if (response.status === 404) detail = "life-data has no file there yet.";
  return new GitHubError(response.status, detail);
}

export async function ghList(token: string, path: string): Promise<RemoteEntry[]> {
  const response = await fetch(`${API}/repos/${LIFE_REPO}/contents/${encodePath(path)}`, { headers: headers(token) });
  if (response.status === 404) return [];
  if (!response.ok) throw await readError(response);
  const body = (await response.json()) as Array<{ path: string; type: string; sha: string }> | { path: string };
  if (!Array.isArray(body)) return [];
  return body.map((entry) => ({
    path: entry.path,
    type: entry.type === "dir" ? "dir" : "file",
    sha: entry.sha,
  }));
}

async function ghContent(token: string, path: string): Promise<{ base64: string; sha: string } | null> {
  const response = await fetch(`${API}/repos/${LIFE_REPO}/contents/${encodePath(path)}`, { headers: headers(token) });
  if (response.status === 404) return null;
  if (!response.ok) throw await readError(response);
  const body = (await response.json()) as { content?: string; sha?: string };
  if (!body.content || !body.sha) return null;
  return { base64: body.content.replace(/\n/g, ""), sha: body.sha };
}

export async function ghGet(token: string, path: string): Promise<RemoteFile | null> {
  const file = await ghContent(token, path);
  if (!file) return null;
  return { text: decodeBase64(file.base64), sha: file.sha };
}

function mimeFor(path: string): string {
  if (path.endsWith(".pdf")) return "application/pdf";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

/** Image bytes as a data URL. Falls back to the git blob when the file is over the contents-API limit. */
export async function ghGetDataUrl(token: string, path: string, mime = mimeFor(path)): Promise<RemoteFile | null> {
  const response = await fetch(`${API}/repos/${LIFE_REPO}/contents/${encodePath(path)}`, { headers: headers(token) });
  if (response.status === 404) return null;
  if (!response.ok) throw await readError(response);
  const body = (await response.json()) as { content?: string; sha?: string };
  const inline = body.content?.replace(/\n/g, "");
  if (body.sha && inline) return { text: `data:${mime};base64,${inline}`, sha: body.sha };
  if (!body.sha) return null;
  const blob = await fetch(`${API}/repos/${LIFE_REPO}/git/blobs/${body.sha}`, { headers: headers(token) });
  if (!blob.ok) return null;
  const blobBody = (await blob.json()) as { content?: string };
  const content = blobBody.content?.replace(/\n/g, "");
  if (!content) return null;
  return { text: `data:${mime};base64,${content}`, sha: body.sha };
}

export async function ghDelete(token: string, path: string, sha: string, message: string): Promise<void> {
  const response = await fetch(`${API}/repos/${LIFE_REPO}/contents/${encodePath(path)}`, {
    method: "DELETE",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ message, sha }),
  });
  if (response.status === 404) return;
  if (!response.ok) throw await readError(response);
}

export async function ghPut(
  token: string,
  path: string,
  content: string,
  sha: string | null,
  message: string,
  alreadyBase64 = false,
): Promise<string> {
  const response = await fetch(`${API}/repos/${LIFE_REPO}/contents/${encodePath(path)}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      content: alreadyBase64 ? content : encodeBase64(content),
      sha: sha ?? undefined,
    }),
  });
  if (response.status === 409) throw new GitHubError(409, "Someone else saved this first.");
  if (!response.ok) throw await readError(response);
  const body = (await response.json()) as { content?: { sha?: string } };
  return body.content?.sha ?? sha ?? "";
}

/** Write JSON. On a SHA clash, fetch the remote copy, merge, and try once more. */
export async function ghWriteJson(
  token: string,
  path: string,
  local: unknown,
  sha: string | null,
  message: string,
): Promise<{ sha: string; json: unknown }> {
  const text = `${JSON.stringify(local, null, 2)}\n`;
  try {
    const next = await ghPut(token, path, text, sha, message);
    return { sha: next, json: local };
  } catch (error) {
    if (!(error instanceof GitHubError) || error.status !== 409) throw error;
    const remote = await ghGet(token, path);
    if (!remote) throw error;
    let remoteJson: unknown = {};
    try {
      remoteJson = JSON.parse(remote.text);
    } catch {
      remoteJson = {};
    }
    const merged = mergeDoc(remoteJson, local);
    const next = await ghPut(token, path, `${JSON.stringify(merged, null, 2)}\n`, remote.sha, message);
    return { sha: next, json: merged };
  }
}

export function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(",");
  return comma === -1 ? dataUrl : dataUrl.slice(comma + 1);
}
