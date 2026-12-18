/**
 * The candidates ticked in one role's candidate list, shared with the role
 * header's "Share shortlist" (QA 18 Dec, finding 5: two candidates ticked,
 * yet the share dialog listed the default ten).
 *
 * In memory only, per role, for this tab: nothing is persisted and nothing
 * is sent anywhere. The role's candidate list writes it; the share button
 * reads it.
 */
import { useSyncExternalStore } from "react";

const EMPTY: readonly string[] = Object.freeze([]);
const selections = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

export function setRoleSelection(positionId: string, matchIds: readonly string[]): void {
  const prev = selections.get(positionId) ?? EMPTY;
  if (prev.length === matchIds.length && prev.every((id, i) => id === matchIds[i])) return;
  if (matchIds.length === 0) selections.delete(positionId);
  else selections.set(positionId, Object.freeze([...matchIds]));
  for (const l of listeners) l();
}

export function getRoleSelection(positionId: string): readonly string[] {
  return selections.get(positionId) ?? EMPTY;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The ticked candidates of one role, live. */
export function useRoleSelection(positionId: string): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => getRoleSelection(positionId),
    () => EMPTY,
  );
}

/**
 * Which candidates a share carries: exactly the ticked ones that are on the
 * role, in list order, when any are ticked; otherwise the default pick.
 */
export function shareIdsWithSelection(
  rows: readonly { match_id: string }[],
  ticked: readonly string[],
  fallback: readonly string[],
): string[] {
  if (ticked.length === 0) return [...fallback];
  const set = new Set(ticked);
  const picked = rows.filter((r) => set.has(r.match_id)).map((r) => r.match_id);
  return picked.length > 0 ? picked : [...fallback];
}
