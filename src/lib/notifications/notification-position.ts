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

// ── Every alert names its role (review 18 Dec, item 7) ──────────────────────
// "New message from TaaSFlow team" and "Interview scheduled" rows said nothing
// about which role they were about. Their role is one lookup away: a message
// links to its conversation (which carries the role), an interview or a
// candidate names its match, an application names its role.

const CONVERSATION_PATH = /\/conversations\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

/** The conversation a notification opens, from its link; null when none. */
export function notificationConversationId(n: { link_path?: string | null }): string | null {
  const m = CONVERSATION_PATH.exec(String(n.link_path ?? "").trim());
  return m ? m[1]!.toLowerCase() : null;
}

export type RoleSubjectKind = "candidate_match" | "application" | "interview" | "conversation";

/** The record to look the role up from, when the notification does not name it. */
function roleSubject(
  r: Parameters<typeof notificationPositionId>[0],
): { kind: RoleSubjectKind; id: string } | null {
  if (notificationPositionId(r)) return null;
  if (r.entity_id && (r.entity_type === "candidate_match" || r.entity_type === "application" || r.entity_type === "interview")) {
    return { kind: r.entity_type, id: r.entity_id };
  }
  const conversation = notificationConversationId(r);
  return conversation ? { kind: "conversation", id: conversation } : null;
}

/** Ids to look up, once each, grouped by the table that holds the role. */
export function roleLookups(
  rows: readonly Parameters<typeof notificationPositionId>[0][],
): Record<RoleSubjectKind, string[]> {
  const out: Record<RoleSubjectKind, Set<string>> = {
    candidate_match: new Set(),
    application: new Set(),
    interview: new Set(),
    conversation: new Set(),
  };
  for (const r of rows) {
    const s = roleSubject(r);
    if (s) out[s.kind].add(s.id);
  }
  return {
    candidate_match: [...out.candidate_match],
    application: [...out.application],
    interview: [...out.interview],
    conversation: [...out.conversation],
  };
}

/** Key for `withSubjectRoles`' map: `${kind}:${id}`. */
export const roleLookupKey = (kind: RoleSubjectKind, id: string) => `${kind}:${id.toLowerCase()}`;

/** Adds the role id found for each notification's subject (see `roleLookups`). */
export function withSubjectRoles<T extends Parameters<typeof notificationPositionId>[0]>(
  rows: readonly T[],
  positionBySubject: ReadonlyMap<string, string | null>,
): T[] {
  return rows.map((r) => {
    const s = roleSubject(r);
    if (!s) return r;
    const pid = positionBySubject.get(roleLookupKey(s.kind, s.id));
    return pid ? { ...r, position_id: pid } : r;
  });
}

/**
 * "New message" rows read the way Messages reads them (review 18 Dec, item 7):
 * the bell said a message was unread while Messages said nothing was waiting,
 * because Messages counts from the thread's last read time and the bell from
 * the notification's own read flag, which opening the thread never set. A
 * message notification whose thread was read after it arrived is read.
 */
export function withThreadReads<
  T extends { event_type: string; read_at: string | null; created_at: string; link_path?: string | null },
>(rows: readonly T[], lastReadByConversation: ReadonlyMap<string, string>): T[] {
  return rows.map((r) => {
    if (r.read_at || r.event_type !== "message_sent") return r;
    const conversation = notificationConversationId(r);
    const lastRead = conversation ? lastReadByConversation.get(conversation) : undefined;
    if (!lastRead) return r;
    return new Date(lastRead).getTime() >= new Date(r.created_at).getTime()
      ? { ...r, read_at: lastRead }
      : r;
  });
}

// ── Interview rows name their candidate (review 18 Dec, round 3) ────────────
// Four rows read "Interview scheduled" with nothing to tell them apart. The
// candidate is one lookup away: the row's match (or its interview's match).
// Only the client's own bell, and only rows about interviews.

type CandidateSubjectRow = {
  event_type: string;
  entity_type?: string | null;
  entity_id?: string | null;
  audience?: string | null;
};

const namesCandidate = (r: CandidateSubjectRow) =>
  r.audience === "client" &&
  typeof r.event_type === "string" &&
  r.event_type.startsWith("interview_") &&
  !!r.entity_id &&
  (r.entity_type === "candidate_match" || r.entity_type === "interview");

/** The matches and interviews whose candidate the bell should name, once each. */
export function candidateNameLookups(rows: readonly CandidateSubjectRow[]): {
  matchIds: string[];
  interviewIds: string[];
} {
  const matchIds = new Set<string>();
  const interviewIds = new Set<string>();
  for (const r of rows) {
    if (!namesCandidate(r)) continue;
    if (r.entity_type === "candidate_match") matchIds.add(r.entity_id!.toLowerCase());
    else interviewIds.add(r.entity_id!.toLowerCase());
  }
  return { matchIds: [...matchIds], interviewIds: [...interviewIds] };
}

/** Adds `candidate_name` to the rows whose candidate was found. */
export function withCandidateNames<T extends CandidateSubjectRow>(
  rows: readonly T[],
  nameByMatch: ReadonlyMap<string, string>,
  matchByInterview: ReadonlyMap<string, string>,
): Array<T & { candidate_name?: string | null }> {
  return rows.map((r) => {
    if (!namesCandidate(r)) return r;
    const id = r.entity_id!.toLowerCase();
    const matchId = r.entity_type === "interview" ? matchByInterview.get(id) : id;
    const name = matchId ? nameByMatch.get(matchId.toLowerCase())?.trim() : undefined;
    return name ? { ...r, candidate_name: name } : r;
  });
}
