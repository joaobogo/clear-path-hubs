// Archive, restore and delete rules for a role on the client side, and the
// caches a lifecycle change must refresh. Pure module: no server imports, so
// the role editor, the role page and the roles list share one set of rules.
import type { QueryClient } from "@tanstack/react-query";
import { computeClientRoleStatus, type ClientRoleStatus } from "@/lib/client-role-status";

/** How long the "Undo" toast after an archive stays on screen. */
export const ARCHIVE_UNDO_TOAST_MS = 10_000;

/**
 * Statuses an archived role can be restored to. The database's lifecycle
 * guard (tg_positions_lifecycle_guard) decides which of these a given role may
 * take, from its own submitted_at / approved_at; restoreTargetStatus mirrors
 * that rule exactly so the request it makes is one the database accepts.
 */
export const ROLE_RESTORE_TARGETS = [
  "draft",
  "submitted",
  "under_review",
  "needs_clarification",
  "active",
  "paused",
  "filled",
  "closed",
] as const;
export type RoleRestoreTarget = (typeof ROLE_RESTORE_TARGETS)[number];

/** Never submitted: back to the drafts. */
const RESTORE_UNSUBMITTED = ["draft"] as const;
/** Submitted but never approved: back into review. */
const RESTORE_SUBMITTED = ["submitted", "under_review", "needs_clarification"] as const;
/** Approved (went live) at some point: a live-side status. */
const RESTORE_APPROVED = ["active", "paused", "filled", "closed"] as const;

export function isRoleArchived(status: string | null | undefined): boolean {
  return String(status ?? "").trim() === "archived";
}

const present = (v: string | null | undefined) => !!String(v ?? "").trim();

/**
 * Where "Restore" puts an archived role, decided from the role's own record so
 * it matches what the database allows:
 *
 * - never submitted and never approved: Draft;
 * - submitted but never approved: Submitted (back under review);
 * - approved at some point: Closed, from where the client can reopen it.
 *
 * When the status it had before the archive is known (the Undo toast knows it)
 * and the same rule allows it, that status wins instead.
 */
export function restoreTargetStatus(role: {
  previousStatus?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
}): RoleRestoreTarget {
  const previous = String(role.previousStatus ?? "").trim();
  const allowed: readonly RoleRestoreTarget[] = present(role.approvedAt)
    ? RESTORE_APPROVED
    : present(role.submittedAt)
      ? RESTORE_SUBMITTED
      : RESTORE_UNSUBMITTED;
  if ((allowed as readonly string[]).includes(previous)) return previous as RoleRestoreTarget;
  return allowed === RESTORE_APPROVED
    ? "closed"
    : allowed === RESTORE_SUBMITTED
      ? "submitted"
      : "draft";
}

export function roleRestoredMessage(target: string): string {
  switch (target) {
    case "draft":
      return "Role restored. It is back in your drafts.";
    case "submitted":
    case "under_review":
    case "needs_clarification":
      return "Role restored. It is back under review.";
    case "active":
      return "Role restored. The search is live again.";
    case "paused":
      return "Role restored. The search is paused.";
    case "filled":
      return "Role restored as filled.";
    default:
      return "Role restored as closed. Reopen it from the role page when you want the search to start again.";
  }
}

export const SUBMITTED_ROLE_DELETE_EXPLANATION =
  "This role has already been submitted, so it can only be archived, not deleted.";
/** An archived role that was sent for review: archive only, TaaSFlow removes it. */
export const REVIEWED_ROLE_DELETE_EXPLANATION =
  "This role was sent for review, so it can only be archived. Contact us if it needs removing.";
export const LIVE_ROLE_DELETE_EXPLANATION =
  "This role went live, so only TaaSFlow can remove it. Contact us and we'll take care of it.";
export const CANDIDATES_ROLE_DELETE_EXPLANATION =
  "This role has candidates, so only TaaSFlow can remove it. Contact us and we'll take care of it.";

/**
 * What "Delete" does for a role. Mirrors hard_delete_position for a workspace
 * editor: a draft, or an archived role that was never sent for review
 * (submitted_at and approved_at both empty), with no candidates attached, can
 * be deleted permanently. Unknown timestamps count as empty here, so callers
 * must pass submittedAt / approvedAt; the server re-reads them either way. Anything else either gets
 * archived instead (a role still in play) or needs TaaSFlow (an archived role
 * that went live or holds candidates).
 */
export type RoleDeleteEligibility =
  | { kind: "delete" }
  | { kind: "archive_instead"; explanation: string }
  | { kind: "contact_us"; explanation: string };

export function roleDeleteEligibility(role: {
  status: string | null | undefined;
  submittedAt?: string | null;
  approvedAt?: string | null;
  /** Candidates on the role, when known. Unknown counts as none: the server checks. */
  candidateCount?: number | null;
}): RoleDeleteEligibility {
  const status = String(role.status ?? "").trim();
  const hasCandidates = Number(role.candidateCount ?? 0) > 0;
  if (status === "archived") {
    if (present(role.approvedAt))
      return { kind: "contact_us", explanation: LIVE_ROLE_DELETE_EXPLANATION };
    if (present(role.submittedAt))
      return { kind: "contact_us", explanation: REVIEWED_ROLE_DELETE_EXPLANATION };
    if (hasCandidates)
      return { kind: "contact_us", explanation: CANDIDATES_ROLE_DELETE_EXPLANATION };
    return { kind: "delete" };
  }
  if (status === "draft") {
    // A draft that went back from review (sent before) is not a fresh draft.
    if (present(role.submittedAt) || present(role.approvedAt))
      return { kind: "archive_instead", explanation: SUBMITTED_ROLE_DELETE_EXPLANATION };
    if (hasCandidates)
      return {
        kind: "archive_instead",
        explanation:
          "This role already has candidates attached, so it can only be archived, not deleted.",
      };
    return { kind: "delete" };
  }
  return { kind: "archive_instead", explanation: SUBMITTED_ROLE_DELETE_EXPLANATION };
}

/** True when Delete removes the role for good (no explanation dialog first). */
export function canDeleteRole(role: Parameters<typeof roleDeleteEligibility>[0]): boolean {
  return roleDeleteEligibility(role).kind === "delete";
}

/**
 * Whether "Pause search" makes sense: only a role whose search is running.
 * A draft, a role in review or an archived role has no search to pause.
 */
export function canPauseRole(status: string | null | undefined): boolean {
  return ["active", "approved", "open", "published"].includes(String(status ?? "").trim());
}

type ListRow = {
  id?: unknown;
  status?: unknown;
  client_status?: ClientRoleStatus | null;
  kpis?: {
    hires?: number;
    offers?: number;
    interviewing?: number;
    shortlisted?: number;
    delivered?: number;
  } | null;
};

/**
 * The cached roles list with one role moved to a new status, so the list the
 * person lands on after an archive or restore shows it in the right tab at
 * once instead of the status it had before. The refetch that follows replaces
 * this with the server's own figures. Anything that is not a list of roles is
 * returned unchanged.
 */
export function withRoleStatus<T>(data: T, positionId: string, status: string): T {
  if (!Array.isArray(data)) return data;
  let changed = false;
  const next = data.map((row: unknown) => {
    const r = row as ListRow | null;
    if (!r || typeof r !== "object" || r.id !== positionId) return row;
    changed = true;
    const k = r.kpis ?? {};
    return {
      ...r,
      status,
      client_status: computeClientRoleStatus({
        status,
        hires: k.hires,
        offers: k.offers,
        interviewing: k.interviewing,
        shortlisted: k.shortlisted,
        delivered: k.delivered,
      }),
    };
  });
  return (changed ? next : data) as T;
}

/**
 * The cached role page payload ({ position, summary }) with the role moved to
 * a new status, so the badge on a page still showing it reads the new status
 * at once (QA: after Archive the role page badge still said Draft). Anything
 * else is returned unchanged.
 */
export function withDetailStatus<T>(data: T, positionId: string, status: string): T {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const d = data as {
    position?: { id?: unknown; status?: unknown } | null;
    summary?: { client_status?: unknown } | null;
  };
  if (!d.position || typeof d.position !== "object" || d.position.id !== positionId) return data;
  const next: Record<string, unknown> = {
    ...(data as Record<string, unknown>),
    position: { ...d.position, status },
  };
  if (d.summary && typeof d.summary === "object") {
    next.summary = {
      ...d.summary,
      client_status:
        status === "archived"
          ? { key: "closed", label: "Archived" }
          : computeClientRoleStatus({ status }),
    };
  }
  return next as T;
}

/** The cached roles list without one role (after a delete). */
export function withoutRole<T>(data: T, positionId: string): T {
  if (!Array.isArray(data)) return data;
  const next = data.filter(
    (row: unknown) => !(row && typeof row === "object" && (row as ListRow).id === positionId),
  );
  return (next.length === data.length ? data : next) as T;
}

/**
 * Caches that read this role's status.
 *
 * - `detail`: the role page payload ({ position, summary }). A page showing it
 *   gets the new status patched in at once; an unused copy is dropped.
 * - `edit`: the role editor's payload. It is never patched: the editor seeds
 *   its form from it, so it is only ever the full saved role or absent. It is
 *   dropped, and the next "Edit role" reads the role again (QA: after Restore
 *   the editor opened with every field empty).
 * - `list` / `summaries`: invalidated and refetched.
 */
export function roleLifecycleCaches(orgId: string, positionId: string) {
  const detail = [
    ["client-position", orgId, positionId],
    ["client-position", positionId],
  ] as const;
  const edit = [
    ["client-position-edit", positionId],
    ["position-edit", positionId],
  ] as const;
  return {
    detail,
    edit,
    role: [...detail, ...edit] as const,
    list: ["client-positions", orgId] as const,
    summaries: [
      ["client-positions", orgId],
      ["client-positions-filter", orgId],
      ["client-overview", orgId],
      ["client-context"],
    ] as const,
  };
}

/**
 * Bring every cache in line with a role's new status: the cached list shows it
 * at once, the role page reads the new status, the editor's copy is dropped so
 * it loads the full role again, and the lists and summaries refetch. The list
 * patch and the removals happen before this returns its promise, so callers
 * need not wait for the refetches.
 */
export async function applyRoleStatusChange(
  qc: QueryClient,
  {
    orgId,
    positionId,
    status,
  }: {
    orgId: string;
    positionId: string;
    /** The role's new status, or null when it was deleted. */
    status: string | null;
  },
): Promise<void> {
  const caches = roleLifecycleCaches(orgId, positionId);
  qc.setQueriesData({ queryKey: caches.list }, (data: unknown) =>
    status === null ? withoutRole(data, positionId) : withRoleStatus(data, positionId, status),
  );
  if (status !== null) {
    for (const queryKey of caches.detail)
      qc.setQueriesData({ queryKey, type: "active" }, (data: unknown) =>
        withDetailStatus(data, positionId, status),
      );
  }
  for (const queryKey of caches.detail) qc.removeQueries({ queryKey, type: "inactive" });
  // The editor's payload goes whatever its state: the edit route reads it
  // through its loader (no observer), and a copy with a patched or missing
  // field must never seed the form.
  for (const queryKey of caches.edit) qc.removeQueries({ queryKey });
  await Promise.all([
    // The roles list refetches even when no page shows it yet: the archive
    // and delete flows land on it next, and its tab must not open empty.
    qc.invalidateQueries({ queryKey: caches.list, refetchType: "all" }),
    ...[...caches.detail, ...caches.summaries].map((queryKey) => qc.invalidateQueries({ queryKey })),
  ]);
}

/**
 * One line for an archived role's card, from the role's own record (QA 18 Dec
 * round 2: "Role closed" on an archived draft was wrong). Never submitted:
 * "Archived draft"; submitted, never approved: "Archived — was under review";
 * approved at some point: "Archived — was live". Pure, for tests.
 */
export function archivedRoleCaption(role: { submittedAt?: string | null; approvedAt?: string | null }): string {
  if (present(role.approvedAt)) return "Archived — was live";
  if (present(role.submittedAt)) return "Archived — was under review";
  return "Archived draft";
}

/**
 * Take a role off every cached roles list at once, before the server has
 * finished deleting it (QA review 18 Dec, item 15: a draft delete sat on
 * "Deleting…" for about 15 s while hard_delete_position ran). Returns the undo:
 * put the cached lists back as they were and refetch them, for when the server
 * refuses.
 */
export function removeRoleOptimistically(
  qc: QueryClient,
  { orgId, positionId }: { orgId: string; positionId: string },
): () => void {
  const { list } = roleLifecycleCaches(orgId, positionId);
  const snapshot = qc.getQueriesData({ queryKey: list });
  qc.setQueriesData({ queryKey: list }, (data: unknown) => withoutRole(data, positionId));
  return () => {
    for (const [queryKey, data] of snapshot) qc.setQueryData(queryKey, data);
    void qc.invalidateQueries({ queryKey: list, refetchType: "all" });
  };
}
