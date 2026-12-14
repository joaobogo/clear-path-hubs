/**
 * "Waiting on you": the one definition every client surface reads.
 *
 * Two kinds of item need the client:
 *  - decision: a candidate delivered for review that the client has not yet
 *    answered (still at the `delivered` stage, no standing answer);
 *  - feedback: a candidate in the interview stage, or a held interview, with no
 *    feedback recorded yet.
 *
 * The Overview tile, the "What needs you" list and its header, the role card
 * chip, the role page tile and the role summary sentence all count these items.
 * A test asserts they agree, because this count has drifted apart before.
 *
 * Client-safe: pure functions, no database access.
 */

/**
 * Client decisions that answer a delivered candidate while leaving them at the
 * `delivered` stage. A decision that moves the stage (shortlist, decline…) only
 * closes the item once the stage has moved; while the candidate still sits at
 * `delivered`, the move did not take and the client still sees them in "Awaiting
 * your review", so they still count.
 */
export const ANSWERS_THAT_KEEP_DELIVERED = [
  "hold",
  "request_information",
  "request_contact_release",
] as const;

export type DecisionRecord = { decision: string; reversed_at?: string | null };

/** True when a standing (not reversed) answer closes "waiting on your decision". */
export function hasStandingAnswer(decisions: readonly DecisionRecord[]): boolean {
  const keep = ANSWERS_THAT_KEEP_DELIVERED as readonly string[];
  return decisions.some((d) => !d.reversed_at && keep.includes(String(d.decision)));
}

export type WaitingRow = {
  id: string;
  position_id: string | null;
  stage: string;
  delivered_at: string | null;
  stage_entered_at?: string | null;
  candidate_name?: string | null;
  /** From `hasStandingAnswer` over the match's client decisions. */
  client_decided: boolean;
};

export type WaitingFeedback = {
  candidate_match_id: string;
  position_id: string | null;
  candidate_name?: string | null;
  /** When the interview happened or the candidate entered the interview stage. */
  happened_at: string | null;
};

export type WaitingItem = {
  kind: "decision" | "feedback";
  match_id: string;
  position_id: string | null;
  candidate_name: string | null;
  since: string | null;
  /** Whole days since `since`, or null when no date is recorded. */
  age_days: number | null;
};

/** A delivered candidate still waiting on the client's answer. */
export function isWaitingForDecision(r: WaitingRow): boolean {
  return r.delivered_at != null && r.stage === "delivered" && !r.client_decided;
}

function ageDays(since: string | null, now: number): number | null {
  if (!since) return null;
  const t = Date.parse(since);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}

/**
 * Every item waiting on the client, oldest first. Feedback is counted once per
 * candidate even when several interviews are waiting on it.
 */
export function waitingOnYou(
  rows: readonly WaitingRow[],
  feedback: readonly WaitingFeedback[],
  now: number = Date.now(),
): WaitingItem[] {
  const items: WaitingItem[] = [];
  for (const r of rows) {
    if (!isWaitingForDecision(r)) continue;
    const since = r.delivered_at ?? r.stage_entered_at ?? null;
    items.push({
      kind: "decision",
      match_id: r.id,
      position_id: r.position_id,
      candidate_name: r.candidate_name ?? null,
      since,
      age_days: ageDays(since, now),
    });
  }
  const seen = new Set<string>();
  for (const f of feedback) {
    if (seen.has(f.candidate_match_id)) continue;
    seen.add(f.candidate_match_id);
    items.push({
      kind: "feedback",
      match_id: f.candidate_match_id,
      position_id: f.position_id,
      candidate_name: f.candidate_name ?? null,
      since: f.happened_at,
      age_days: ageDays(f.happened_at, now),
    });
  }
  return items.sort((a, b) => (a.since ?? "￿").localeCompare(b.since ?? "￿"));
}

/** Items for one role. */
export function waitingForRole(items: readonly WaitingItem[], positionId: string): WaitingItem[] {
  return items.filter((i) => i.position_id === positionId);
}

/** Count per role, keyed by position id. */
export function waitingCountsByRole(items: readonly WaitingItem[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of items) {
    if (!i.position_id) continue;
    out.set(i.position_id, (out.get(i.position_id) ?? 0) + 1);
  }
  return out;
}

/** "6 waiting on you (3 to review, 3 feedback)", or null when nothing waits. */
export function waitingSentence(items: readonly WaitingItem[]): string | null {
  if (items.length === 0) return null;
  const decisions = items.filter((i) => i.kind === "decision").length;
  const feedback = items.length - decisions;
  const parts: string[] = [];
  if (decisions > 0) parts.push(`${decisions} to review`);
  if (feedback > 0) parts.push(`${feedback} feedback`);
  return `${items.length} waiting on you (${parts.join(", ")})`;
}
