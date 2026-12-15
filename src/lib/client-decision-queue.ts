/**
 * One decision queue — pure ordering, grouping and labelling.
 *
 * Work reaches a client from several places: new shortlists, interview
 * feedback, offers, and questions from the recruiting team. This module turns
 * those into a single list ordered by what is due now.
 *
 * Rules (fixed, and covered by tests):
 *  - An item may appear only once. Duplicates for the same subject collapse to
 *    the highest-precedence kind.
 *  - Order: due date ascending. Items with no due date sort after every dated
 *    item. Ties break by days waiting, longest first.
 *  - Items already past their due date group at the top under "Overdue".
 *  - A missing due date reads "No deadline", never a blank cell.
 */

import { dueDateLabel, isOverdueDate } from "@/lib/format/relative-date";

export type QueueKind = "decision" | "feedback" | "offer" | "info_request" | "interview";

/** Item type as a plain text label — no colour-only or icon-only meaning. */
export const QUEUE_TYPE_LABEL: Record<QueueKind, string> = {
  decision: "Review candidate",
  feedback: "Give feedback",
  offer: "Offer response",
  info_request: "Answer request",
  interview: "Interview update",
};

/**
 * Collapse precedence when the same subject produces more than one item.
 * Lower wins.
 */
const KIND_PRECEDENCE: Record<QueueKind, number> = {
  feedback: 0,
  offer: 1,
  decision: 2,
  interview: 3,
  info_request: 4,
};

export type QueueItem = {
  /** Stable identity for the row. */
  key: string;
  kind: QueueKind;
  /** What the item concerns: a candidate name, or the subject of a request. */
  concerns: string;
  role_title: string;
  position_id?: string | null;
  /** The subject the item hangs off — used to guarantee one row per subject. */
  subject_id?: string | null;
  /** Recorded due date, when one exists. */
  due_at: string | null;
  /** When the wait started. */
  waiting_since: string | null;
  /** The single action, and the single destination it leads to. */
  action: string;
  to: string;
};

export type QueueRow = QueueItem & {
  type_label: string;
  overdue: boolean;
  /** Whole days waited, or null when the start of the wait is unknown. */
  days_waiting: number | null;
  due_label: string;
};

const DAY = 86_400_000;

function days(from: string | null, nowMs: number): number | null {
  if (!from) return null;
  const t = new Date(from).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((nowMs - t) / DAY));
}

export function dueLabel(dueAt: string | null, nowMs: number): string {
  return dueDateLabel(dueAt, new Date(nowMs));
}

/** One row per subject; the highest-precedence kind wins. */
export function dedupeQueue(items: QueueItem[]): QueueItem[] {
  const bySubject = new Map<string, QueueItem>();
  const out: QueueItem[] = [];
  for (const item of items) {
    const subject = item.subject_id;
    if (!subject) {
      out.push(item);
      continue;
    }
    const existing = bySubject.get(subject);
    if (!existing || KIND_PRECEDENCE[item.kind] < KIND_PRECEDENCE[existing.kind]) {
      bySubject.set(subject, item);
    }
  }
  // Keyed subjects keep their first-seen position stable enough; ordering is
  // applied by buildQueue afterwards, so insertion order here is not load-bearing.
  return [...out, ...bySubject.values()];
}

export type QueueGroups = {
  overdue: QueueRow[];
  upcoming: QueueRow[];
  total: number;
};

/**
 * A candidate to review with no recorded due date is due this many days after
 * it was delivered: the same window after which the recruiting team is told
 * "no client decision" (admin-attention.server.ts). Without it, the longest
 * wait on the page was the one item never marked overdue (audit 14 Dec, H4).
 */
export const DEFAULT_DECISION_WINDOW_DAYS = 5;

function effectiveDueAt(item: QueueItem): string | null {
  if (item.due_at) {
    // Nothing is due before it started waiting: feedback due on the interview
    // day but asked for the day after read "111 days overdue · Waiting 110
    // days" (re-test, 15 Dec). The wait start is the earliest it can be due.
    const due = new Date(item.due_at).getTime();
    const since = item.waiting_since ? new Date(item.waiting_since).getTime() : NaN;
    if (!Number.isNaN(due) && !Number.isNaN(since) && due < since) return item.waiting_since;
    return item.due_at;
  }
  if (item.kind !== "decision" || !item.waiting_since) return null;
  const t = new Date(item.waiting_since).getTime();
  if (Number.isNaN(t)) return null;
  return new Date(t + DEFAULT_DECISION_WINDOW_DAYS * DAY).toISOString();
}

export function buildQueue(items: QueueItem[], now: Date = new Date()): QueueGroups {
  const nowMs = now.getTime();
  const rows: QueueRow[] = dedupeQueue(items).map((item) => {
    const due = effectiveDueAt(item);
    return {
      ...item,
      due_at: due,
      type_label: QUEUE_TYPE_LABEL[item.kind],
      overdue: isOverdueDate(due, now),
      days_waiting: days(item.waiting_since, nowMs),
      due_label: dueLabel(due, nowMs),
    };
  });

  // "Longest waiting first", as the list says: the wait decides the order,
  // the due date only breaks ties.
  const sort = (a: QueueRow, b: QueueRow) => {
    const wait = (b.days_waiting ?? -1) - (a.days_waiting ?? -1);
    if (wait !== 0) return wait;
    const at = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
    const bt = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
    return at - bt;
  };

  return {
    overdue: rows.filter((r) => r.overdue).sort(sort),
    upcoming: rows.filter((r) => !r.overdue).sort(sort),
    total: rows.length,
  };
}

/**
 * A collapsed cluster of rows that ask the client the same question about the
 * same role. One candidate waiting reads as itself; four candidates waiting on
 * a decision for one role read as one line with a count and the longest wait,
 * which the client can open to see the individual people.
 */
export type QueueCluster = {
  /** Stable identity, derived from the shared kind and role. */
  key: string;
  kind: QueueKind;
  type_label: string;
  role_title: string;
  /** Rows in the cluster, longest wait first. */
  rows: QueueRow[];
  /** Longest wait in the cluster, in whole days. */
  longest_wait: number | null;
  /** True when any row in the cluster is past its due date. */
  overdue: boolean;
};

/**
 * Group rows of the same kind for the same role. Single rows come back as
 * clusters of one so the caller renders from a single shape. Input order is
 * preserved: the first row of a cluster keeps the position that row had.
 */
export function clusterQueue(rows: QueueRow[]): QueueCluster[] {
  const order: string[] = [];
  const byKey = new Map<string, QueueRow[]>();
  for (const row of rows) {
    const key = `${row.kind}:${row.position_id ?? row.role_title}`;
    if (!byKey.has(key)) {
      byKey.set(key, []);
      order.push(key);
    }
    byKey.get(key)!.push(row);
  }
  return order.map((key) => {
    const group = byKey.get(key)!;
    const sorted = [...group].sort((a, b) => (b.days_waiting ?? -1) - (a.days_waiting ?? -1));
    const waits = sorted.map((r) => r.days_waiting).filter((d): d is number => d != null);
    return {
      key,
      kind: sorted[0]!.kind,
      type_label: sorted[0]!.type_label,
      role_title: sorted[0]!.role_title,
      rows: sorted,
      longest_wait: waits.length > 0 ? Math.max(...waits) : null,
      overdue: sorted.some((r) => r.overdue),
    };
  });
}
