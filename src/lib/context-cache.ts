import { createHash } from "node:crypto";

/**
 * Cache LRU trong bộ nhớ server cho kết quả dịch/giải thích.
 * Key = hash(selectedText + paragraphId + mode + lang + customPrompt + model + prompt version).
 */

const TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 200;

interface CacheEntry {
  text: string;
  expiresAt: number;
}

const store = new Map<string, CacheEntry>();

export function buildCacheKey(parts: Array<string | undefined | null>): string {
  return createHash("sha256")
    .update(parts.map((part) => (part ?? "").trim()).join("\u0000"))
    .digest("hex");
}

export function cacheGet(key: string): string | null {
  const entry = store.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return null;
  }

  // Làm mới vị trí LRU
  store.delete(key);
  store.set(key, entry);
  return entry.text;
}

export function cacheSet(key: string, text: string): void {
  if (!text.trim()) return;

  store.delete(key);
  store.set(key, { text, expiresAt: Date.now() + TTL_MS });

  while (store.size > MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}
