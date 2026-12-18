/**
 * Round 3 speed pass: one answer, read under several cache keys.
 *
 * Several screens ask the server the very same question under different
 * React Query keys, so a screen never benefited from what the previous one had
 * just loaded:
 *  - every released candidate of the workspace (getClientCandidates with only
 *    the workspace id): the Overview's best-score read ("overview-best") and
 *    the Candidates page with no role and no fit band chosen (its stage and
 *    filter key parts are applied in the browser, not sent to the server).
 *  (The roles list now uses one key, ["client-positions", orgId, "all"], on
 *  Roles, the Candidates role filter, Account and the sidebar counts.)
 *
 * These helpers find an answer already in the cache for the same question, so
 * a screen opens with it (marked with its real read time, so it is refreshed
 * in place when it is old) instead of a skeleton. Pure apart from reading the
 * cache; no new requests.
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";

type Cached<T> = { data: T; updatedAt: number };

/**
 * True for a `["client-candidates", orgId, ...]` key whose server call was
 * getClientCandidates({ orgId }) and nothing else.
 */
export function isAllCandidatesKey(key: QueryKey, orgId: string): boolean {
  if (!Array.isArray(key) || key[0] !== "client-candidates" || key[1] !== orgId) return false;
  if (key.length === 3) return key[2] === "overview-best";
  // Candidates page: [root, orgId, position, stage, fit, filter]. Only the
  // role and the fit band are sent to the server.
  if (key.length === 6) return (key[2] === "" || key[2] == null) && key[4] === "all";
  return false;
}

/** The newest cached answer to getClientCandidates({ orgId }), if any. */
export function cachedAllCandidates<T = unknown>(
  qc: QueryClient,
  orgId: string | null | undefined,
): Cached<T> | undefined {
  if (!orgId) return undefined;
  let best: Cached<T> | undefined;
  for (const q of qc.getQueryCache().findAll({ queryKey: ["client-candidates", orgId] })) {
    if (!isAllCandidatesKey(q.queryKey, orgId)) continue;
    if (q.state.data === undefined || q.state.status !== "success") continue;
    if (!best || q.state.dataUpdatedAt > best.updatedAt) {
      best = { data: q.state.data as T, updatedAt: q.state.dataUpdatedAt };
    }
  }
  return best;
}

/**
 * initialData / initialDataUpdatedAt for a query asking for every candidate of
 * the workspace. Spread into useQuery or ensureQueryData options.
 */
export function allCandidatesInitial<T = unknown>(
  qc: QueryClient,
  orgId: string | null | undefined,
): { initialData?: () => T | undefined; initialDataUpdatedAt?: () => number | undefined } {
  return {
    initialData: () => cachedAllCandidates<T>(qc, orgId)?.data,
    initialDataUpdatedAt: () => cachedAllCandidates<T>(qc, orgId)?.updatedAt,
  };
}
