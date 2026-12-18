/**
 * Warm start for the client workspace (QA 17 Dec: 8–18 s of "Loading
 * workspace… Resolving your account" on every full page load).
 *
 * The workspace context (who you are, which workspace is active) and the
 * client experience switch are remembered on this device after each
 * successful read. On the next full load they are used at once, so the shell
 * and the page's own data requests start immediately instead of waiting for
 * the context round trip first; the fresh read still runs and replaces them.
 *
 * Safety:
 *  - Each entry records the user it belongs to. As soon as the session is
 *    known, an entry for anyone else is dropped and the cache is cleared.
 *  - Sign-out clears every entry.
 *  - Entries expire after 7 days.
 *  - Nothing here is ever sent anywhere; storage failures are ignored.
 */
const PREFIX = "tf.warm.v1:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Entry<T> = { u: string; at: number; d: T };

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** The remembered value for this key, with the user it belongs to. */
export function readWarm<T>(key: string): { userId: string; data: T; at: number } | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(PREFIX + key);
    if (!raw) return null;
    const e = JSON.parse(raw) as Entry<T>;
    if (!e || typeof e.u !== "string" || typeof e.at !== "number") return null;
    if (Date.now() - e.at > MAX_AGE_MS) {
      s.removeItem(PREFIX + key);
      return null;
    }
    return { userId: e.u, data: e.d, at: e.at };
  } catch {
    return null;
  }
}

export function writeWarm<T>(key: string, userId: string | null | undefined, data: T): void {
  const s = storage();
  if (!s || !userId) return;
  try {
    s.setItem(PREFIX + key, JSON.stringify({ u: userId, at: Date.now(), d: data } satisfies Entry<T>));
  } catch {
    /* quota or private mode: no warm start, nothing else changes */
  }
}

type ClearListener = (keepUserId: string | null) => void;
const clearListeners = new Set<ClearListener>();

/**
 * Told whenever clearWarm runs (sign-out, or another user's session found),
 * so other remembered data (warm-queries.ts) is dropped by the same rule.
 */
export function onWarmCleared(fn: ClearListener): () => void {
  clearListeners.add(fn);
  return () => clearListeners.delete(fn);
}

/** Remove every entry, or every entry not belonging to `keepUserId`. */
export function clearWarm(keepUserId?: string | null): number {
  for (const fn of clearListeners) {
    try {
      fn(keepUserId ?? null);
    } catch {
      /* a listener's failure never stops the clear */
    }
  }
  const s = storage();
  if (!s) return 0;
  let removed = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < s.length; i += 1) {
      const k = s.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) {
      if (keepUserId) {
        try {
          const e = JSON.parse(s.getItem(k) ?? "null") as Entry<unknown> | null;
          if (e && e.u === keepUserId) continue;
        } catch {
          /* unreadable: remove */
        }
      }
      s.removeItem(k);
      removed += 1;
    }
  } catch {
    /* ignore */
  }
  return removed;
}

/** The signed-in user, as the client layout last confirmed from the session. */
let currentUser: string | null = null;
export function setWarmUser(id: string | null): void {
  currentUser = id;
}
export function getWarmUser(): string | null {
  return currentUser;
}

export const warmKeys = {
  context: (org: string | null) => `client-context:${org ?? ""}`,
  experience: (org: string) => `client-experience:${org}`,
};
