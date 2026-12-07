function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function hasId(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value.id === "string";
}

/** Prefer the copy with the later updatedAt. Lists of objects with ids are unioned. */
export function mergeDoc(remote: unknown, local: unknown): unknown {
  if (Array.isArray(remote) && Array.isArray(local)) {
    if (remote.every(hasId) && local.every(hasId)) {
      const map = new Map<string, unknown>();
      for (const item of remote) map.set(item.id, item);
      for (const item of local) {
        const previous = map.get(item.id);
        map.set(item.id, previous ? mergeDoc(previous, item) : item);
      }
      return [...map.values()];
    }
    return local;
  }
  if (!isRecord(remote) || !isRecord(local)) return local ?? remote;
  const remoteAt = Date.parse(String(remote.updatedAt ?? "")) || 0;
  const localAt = Date.parse(String(local.updatedAt ?? "")) || 0;
  if (remoteAt > localAt) return remote;
  const preferLocal = localAt >= remoteAt;
  const out: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const left = remote[key];
    const right = local[key];
    if (Array.isArray(left) && Array.isArray(right)) out[key] = mergeDoc(left, right);
    else if (isRecord(left) && isRecord(right)) out[key] = mergeDoc(left, right);
    else if (preferLocal) out[key] = right === undefined ? left : right;
    else out[key] = left === undefined ? right : left;
  }
  return out;
}
