// Which role a notification is about, and whether it should still be shown.
// Pure module: the bell's server function filters with it and the bell groups
// with it.
//
// Some notifications name their role only in the link ("Role blueprint ready"
// is written with link_path /client/positions/<id> and no entity). QA found
// those kept showing after the role was deleted, and six of them about six
// roles collapsed into one row ("+5 more, 6 times") because they had no
// subject to group by.

const POSITION_PATH =
  /^\/(?:client|admin)\/positions\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

/** The role id a notification is about, from its entity or its link; null when none. */
export function notificationPositionId(n: {
  entity_type?: string | null;
  entity_id?: string | null;
  link_path?: string | null;
  /** Resolved by the bell's server function (e.g. from a candidate's match). */
  position_id?: string | null;
}): string | null {
  if (n.position_id) return n.position_id.toLowerCase();
  if (n.entity_type === "position" && n.entity_id) return n.entity_id;
  const m = POSITION_PATH.exec(String(n.link_path ?? "").trim());
  return m ? m[1]!.toLowerCase() : null;
}

/** The role ids a list of notifications refers to, once each. */
export function referencedPositionIds(
  rows: readonly Parameters<typeof notificationPositionId>[0][],
): string[] {
  const ids = new Set<string>();
  for (const r of rows) {
    const id = notificationPositionId(r);
    if (id) ids.add(id);
  }
  return [...ids];
}

/**
 * The notifications still worth showing: any about a role that no longer
 * exists (deleted) is dropped. Notifications about no role are kept.
 */
export function withoutDeletedRoles<T extends Parameters<typeof notificationPositionId>[0]>(
  rows: readonly T[],
  existingPositionIds: ReadonlySet<string>,
): T[] {
  const existing = new Set([...existingPositionIds].map((id) => id.toLowerCase()));
  return rows.filter((r) => {
    const id = notificationPositionId(r);
    return !id || existing.has(id.toLowerCase());
  });
}

/**
 * Candidate matches whose role is not yet known, once each. "New candidate
 * delivered" rows were written with the candidate's match as their entity, so
 * the role has to be looked up from the match before the bell can group them
 * by role and name it (review 18 Dec: 15 lines, none naming the role).
 */
export function matchIdsNeedingRole(
  rows: readonly Parameters<typeof notificationPositionId>[0][],
): string[] {
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.entity_type === "candidate_match" && r.entity_id && !notificationPositionId(r)) {
      ids.add(r.entity_id);
    }
  }
  return [...ids];
}

/** Adds the role id found for each candidate match to its notifications. */
export function withMatchRoles<T extends Parameters<typeof notificationPositionId>[0]>(
  rows: readonly T[],
  positionByMatch: ReadonlyMap<string, string | null>,
): T[] {
  return rows.map((r) => {
    if (r.position_id || r.entity_type !== "candidate_match" || !r.entity_id) return r;
    const pid = positionByMatch.get(r.entity_id);
    return pid ? { ...r, position_id: pid } : r;
  });
}
