/**
 * Warm lists for the client workspace (round 3 speed pass, ranked item 7:
 * "cached lists show instantly and refresh in place").
 *
 * React Query already keeps every screen's data in memory, so moving between
 * screens shows the last answer at once and refreshes it behind the scenes.
 * A full page load (refresh, new tab from a link) started from nothing: the
 * Overview, Roles and Account screens each spent 3–5 s on a skeleton.
 *
 * This keeps the last answer for a few workspace-level reads in the TAB's
 * sessionStorage and puts it back into the query cache when the app starts.
 * The restored entry is marked out of date, so the first screen that reads it
 * shows it immediately and fetches a fresh copy in the background, exactly as
 * an in-session revisit does.
 *
 * What is kept, and why only that:
 *  - Only the keys in WARM_QUERY_ROOTS, always scoped by workspace id (the
 *    second key part). Candidate lists and profiles (contact details),
 *    messages and anything per-candidate are never written.
 *  - sessionStorage, not localStorage: it lives only as long as the tab.
 *  - Each entry records the signed-in user it was read for (warm-start.ts
 *    confirms the user from the session). Entries are dropped, and restored
 *    queries removed from the cache, on sign-out or when another user's
 *    session is found (clearWarm notifies this module).
 *  - Entries older than MAX_AGE_MS are ignored; storage errors are ignored.
 *  - Nothing here is ever sent anywhere.
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { getWarmUser, onWarmCleared } from "@/lib/client/warm-start";

const PREFIX = "tf.warmq.v1:";
/** A restored answer older than this is not worth showing. */
export const WARM_QUERY_MAX_AGE_MS = 6 * 60 * 60 * 1000;
/** Large payloads are not worth the storage (and the parse on start). */
export const WARM_QUERY_MAX_BYTES = 400_000;
/** At most this many entries per tab; the oldest goes first. */
export const WARM_QUERY_MAX_ENTRIES = 12;

/**
 * Workspace-level reads a full load may show from the last visit. Each key is
 * `[root, orgId, ...]`.
 *  - client-overview: the Overview payload (roles, counts, latest activity).
 *  - client-positions: the Roles list (also the Candidates role filter and
 *    the Account roles panel, which read the same key).
 *  - client-account: the Account tiles (plan, seats, hires).
 */
export const WARM_QUERY_ROOTS = ["client-overview", "client-positions", "client-account"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a key this module may keep: an allow-listed root and a workspace id. */
export function isWarmQueryKey(key: QueryKey): boolean {
  if (!Array.isArray(key) || key.length < 2) return false;
  if (!(WARM_QUERY_ROOTS as readonly unknown[]).includes(key[0])) return false;
  if (typeof key[1] !== "string" || !UUID.test(key[1])) return false;
  // Only plain parts: the key is stored as JSON and must read back equal.
  return key.every((p) => p === null || ["string", "number", "boolean"].includes(typeof p));
}

type Entry = { u: string; at: number; k: unknown[]; d: unknown };

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function entryKey(key: QueryKey): string {
  return PREFIX + JSON.stringify(key);
}

function listEntries(s: Storage): Array<{ storageKey: string; entry: Entry | null }> {
  const out: Array<{ storageKey: string; entry: Entry | null }> = [];
  for (let i = 0; i < s.length; i += 1) {
    const k = s.key(i);
    if (!k || !k.startsWith(PREFIX)) continue;
    let entry: Entry | null = null;
    try {
      const e = JSON.parse(s.getItem(k) ?? "null") as Entry | null;
      if (
        e &&
        typeof e.u === "string" &&
        typeof e.at === "number" &&
        Array.isArray(e.k) &&
        isWarmQueryKey(e.k)
      ) {
        entry = e;
      }
    } catch {
      entry = null;
    }
    out.push({ storageKey: k, entry });
  }
  return out;
}

/** Remember one successful read. Returns whether it was written. */
export function writeWarmQuery(
  key: QueryKey,
  data: unknown,
  userId: string | null | undefined,
  at: number = Date.now(),
): boolean {
  const s = storage();
  if (!s || !userId || data === undefined || !isWarmQueryKey(key)) return false;
  try {
    const raw = JSON.stringify({ u: userId, at, k: key as unknown[], d: data } satisfies Entry);
    if (raw.length > WARM_QUERY_MAX_BYTES) {
      s.removeItem(entryKey(key));
      return false;
    }
    s.setItem(entryKey(key), raw);
    // Keep the tab's share small: drop the oldest beyond the cap.
    const all = listEntries(s);
    if (all.length > WARM_QUERY_MAX_ENTRIES) {
      all
        .sort((a, b) => (a.entry?.at ?? 0) - (b.entry?.at ?? 0))
        .slice(0, all.length - WARM_QUERY_MAX_ENTRIES)
        .forEach((e) => s.removeItem(e.storageKey));
    }
    return true;
  } catch {
    return false;
  }
}

/** Every usable remembered read, newest first. Expired and unreadable ones are removed. */
export function readWarmQueries(now: number = Date.now()): Entry[] {
  const s = storage();
  if (!s) return [];
  const keep: Entry[] = [];
  for (const { storageKey, entry } of listEntries(s)) {
    if (!entry || now - entry.at > WARM_QUERY_MAX_AGE_MS || entry.at > now + 60_000) {
      try {
        s.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      continue;
    }
    keep.push(entry);
  }
  return keep.sort((a, b) => b.at - a.at);
}

/** Remove every entry, or every entry not belonging to `keepUserId`. */
export function clearWarmQueries(keepUserId?: string | null): void {
  const s = storage();
  if (!s) return;
  try {
    for (const { storageKey, entry } of listEntries(s)) {
      if (keepUserId && entry && entry.u === keepUserId) continue;
      s.removeItem(storageKey);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Restore remembered reads into `qc` and keep remembering new ones. Call once,
 * in the browser, when the query client is created. Returns an unsubscribe.
 */
export function installWarmQueries(qc: QueryClient): () => void {
  if (typeof window === "undefined") return () => {};
  // Whose answers were put back, so they can be taken out again if the
  // session turns out to belong to someone else.
  const restoredFor = new Set<string>();
  for (const e of readWarmQueries()) {
    if (qc.getQueryData(e.k) !== undefined) continue;
    qc.setQueryData(e.k, e.d, { updatedAt: e.at });
    restoredFor.add(e.u);
  }
  // Out of date on purpose: shown at once, then re-read by the first screen
  // that uses it (an in-place refresh, never a skeleton).
  if (restoredFor.size > 0) {
    void qc.invalidateQueries({
      predicate: (q) => isWarmQueryKey(q.queryKey),
      refetchType: "none",
    });
  }

  /** The session belongs to `userId` (null: signed out). */
  const confirmUser = (userId: string | null) => {
    clearWarmQueries(userId);
    if (!userId || [...restoredFor].some((u) => u !== userId)) {
      restoredFor.clear();
      qc.removeQueries({ predicate: (q) => isWarmQueryKey(q.queryKey) });
    }
  };

  const unsubscribeCache = qc.getQueryCache().subscribe((event) => {
    if (!isWarmQueryKey(event.query.queryKey)) return;
    // Dropped from the cache (org switch and sign-out clear it): forget it.
    if (event.type === "removed") {
      try {
        storage()?.removeItem(entryKey(event.query.queryKey));
      } catch {
        /* ignore */
      }
      return;
    }
    if (event.type !== "updated" || event.action.type !== "success") return;
    // Our own restore above is also a "success"; it carries no user yet and
    // is skipped. Only reads confirmed for the signed-in user are written.
    const user = getWarmUser();
    if (!user) return;
    const q = event.query;
    writeWarmQuery(q.queryKey, q.state.data, user, q.state.dataUpdatedAt || Date.now());
  });

  // The client layout's own check (warm-start.ts) covers the workspace; this
  // covers every other way in and out (sign-out buttons, login, start page).
  const unsubscribeClear = onWarmCleared((keepUserId) => confirmUser(keepUserId ?? null));
  let unsubscribeAuth: () => void = () => {};
  let stopped = false;
  void import("@/integrations/supabase/client")
    .then(({ supabase }) => {
      if (stopped) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT") confirmUser(null);
        else if (session?.user?.id) confirmUser(session.user.id);
      });
      unsubscribeAuth = () => data.subscription.unsubscribe();
    })
    .catch(() => undefined);

  return () => {
    stopped = true;
    unsubscribeCache();
    unsubscribeClear();
    unsubscribeAuth();
  };
}
