/**
 * "Waiting on you": the ONE way every client surface counts and names what is
 * waiting on the client. Pure and client-safe (no database access).
 *
 * The items themselves come from `waitingOnYou()` in
 * src/lib/client/waiting-on-you.ts (the server builds them once per read):
 *  - decision: a candidate we delivered (visible to the client, still at the
 *    `delivered` stage, no standing answer). These are exactly the people the
 *    Candidates page lists under "Awaiting your review".
 *  - feedback: a candidate at the interview stage (or a held interview) with no
 *    feedback recorded yet.
 *
 * Live finding (Northwind Talent, 24 Dec): the Overview strip said "6 waiting
 * on you" next to three names and a "Review 6" button that opened a list of 3;
 * the sidebar said 6, the Candidates page 3 and the role header "6 decisions".
 * The 6 was 3 to review + 3 interview feedback, shown under labels and buttons
 * that only meant reviewing. The rule now:
 *
 *  - "waiting on you" = `total` (to review + feedback). It is always shown with
 *    its parts, so it never stands next to a button that opens only one of them.
 *  - "to review" / "Review N" / the Candidates badge = `to_review`, the length
 *    of the "Awaiting your review" list those open.
 *  - "need your feedback" = `feedback`.
 */

export type WaitingCounts = {
  /** Candidates delivered and not answered yet ("Awaiting your review"). */
  to_review: number;
  /** Candidates whose interview feedback is still missing. */
  feedback: number;
  /** to_review + feedback: everything waiting on the client. */
  total: number;
};

export const NO_WAITING: WaitingCounts = Object.freeze({ to_review: 0, feedback: 0, total: 0 });

const whole = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

/** Counts from the item list built by `waitingOnYou()`. */
export function countWaiting(items: ReadonlyArray<{ kind: "decision" | "feedback" }>): WaitingCounts {
  let to_review = 0;
  let feedback = 0;
  for (const i of items) {
    if (i.kind === "decision") to_review += 1;
    else feedback += 1;
  }
  return { to_review, feedback, total: to_review + feedback };
}

/**
 * The fields a server read puts on a `kpis` object, so a page can carry the
 * breakdown along with today's `waiting_on_you` total.
 */
export function waitingKpiFields(c: WaitingCounts): {
  waiting_on_you: number;
  waiting_to_review: number;
  waiting_feedback: number;
} {
  return { waiting_on_you: c.total, waiting_to_review: c.to_review, waiting_feedback: c.feedback };
}

type KpiLike = {
  waiting_on_you?: number | null;
  waiting_to_review?: number | null;
  waiting_feedback?: number | null;
  awaiting_decision?: number | null;
} | null | undefined;

/**
 * Counts back from a `kpis` object. A payload without the breakdown (an older
 * cached read) uses its `awaiting_decision` as the to-review figure and the
 * rest as feedback; with neither, the total is read as to review.
 * Null when there is no kpis object at all (still loading / failed).
 */
export function waitingFromKpis(kpis: KpiLike): WaitingCounts | null {
  if (!kpis) return null;
  const hasBreakdown = kpis.waiting_to_review != null || kpis.waiting_feedback != null;
  if (hasBreakdown) {
    const to_review = whole(kpis.waiting_to_review);
    const feedback = whole(kpis.waiting_feedback);
    return { to_review, feedback, total: to_review + feedback };
  }
  const total0 = whole(kpis.waiting_on_you);
  // No split at all: the total is all there is (read as before, to review).
  if (kpis.awaiting_decision == null) return { to_review: total0, feedback: 0, total: total0 };
  const to_review = whole(kpis.awaiting_decision);
  const total = Math.max(total0, to_review);
  return { to_review, feedback: total - to_review, total };
}

/** Sum over rows that each carry a `kpis` object (the Roles list). Null while loading. */
export function sumWaiting(
  rows: ReadonlyArray<{ kpis?: KpiLike }> | null | undefined,
): WaitingCounts | null {
  if (!rows) return null;
  let to_review = 0;
  let feedback = 0;
  for (const r of rows) {
    const c = waitingFromKpis(r.kpis);
    if (!c) continue;
    to_review += c.to_review;
    feedback += c.feedback;
  }
  return { to_review, feedback, total: to_review + feedback };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** "3 to review" / "3 need your feedback", for the parts that are not zero. */
export function waitingParts(c: WaitingCounts): string[] {
  const parts: string[] = [];
  if (c.to_review > 0) parts.push(`${c.to_review} to review`);
  if (c.feedback > 0) parts.push(`${c.feedback} ${plural(c.feedback, "needs", "need")} your feedback`);
  return parts;
}

/**
 * The bell's line when there are no notifications: it must not say "Nothing is
 * waiting on you" while candidates are. `counts` null = not known (not a
 * client, or still loading): say only what the bell knows.
 */
export function bellEmptyLine(counts: WaitingCounts | null | undefined): string {
  if (!counts) return "No new notifications.";
  if (counts.total === 0) return "Nothing is waiting on you.";
  return `No new notifications. ${counts.total} waiting on you: ${waitingParts(counts).join(", ")}.`;
}
