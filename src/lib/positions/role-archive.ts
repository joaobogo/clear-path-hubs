// Archive, restore and delete rules for a role on the client side, and the
// caches a lifecycle change must refresh. Pure module: no server imports, so
// the role editor, the role page and the roles list share one set of rules.
import type { QueryClient } from "@tanstack/react-query";
import { computeClientRoleStatus, type ClientRoleStatus } from "@/lib/client-role-status";

/** How long the "Undo" toast after an archive stays on screen. */
export const ARCHIVE_UNDO_TOAST_MS = 10_000;

/** Statuses restoreWorkspacePosition can put a role back to. */
export const ROLE_RESTORE_TARGETS = ["draft", "submitted", "needs_clarification"] as const;
export type RoleRestoreTarget = (typeof ROLE_RESTORE_TARGETS)[number];

export function isRoleArchived(status: string | null | undefined): boolean {
  return String(status ?? "").trim() === "archived";
}

/** Only an untouched draft can be deleted; anything else can only be archived. */
export function canDeleteRole(status: string | null | undefined): boolean {
  return String(status ?? "").trim() === "draft";
}

/**
 * Where "Restore" puts an archived role. The status it had before the archive
 * wins when it is known (the Undo toast knows it). Otherwise a role that was
 * ever submitted goes back to review, and one that never was goes back to the
 * drafts. Restore never publishes anything.
 */
export function restoreTargetStatus(role: {
  previousStatus?: string | null;
  submittedAt?: string | null;
}): RoleRestoreTarget {
  const previous = String(role.previousStatus ?? "").trim();
  if ((ROLE_RESTORE_TARGETS as readonly string[]).includes(previous)) {
    return previous as RoleRestoreTarget;
  }
  return role.submittedAt ? "submitted" : "draft";
}

export function roleRestoredMessage(target: RoleRestoreTarget): string {
  return target === "draft"
    ? "Role restored. It is back in your drafts."
    : "Role restored. It is back under review.";
}

export const SUBMITTED_ROLE_DELETE_EXPLANATION =
  "This role has already been submitted, so it can only be archived, not deleted.";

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

/** The cached roles list without one role (after a delete). */
export function withoutRole<T>(data: T, positionId: string): T {
  if (!Array.isArray(data)) return data;
  const next = data.filter(
    (row: unknown) => !(row && typeof row === "object" && (row as ListRow).id === positionId),
  );
  return (next.length === data.length ? data : next) as T;
}

/**
 * Caches that read this role's status. The role page and the editor load
 * through ensureQueryData, which hands back whatever is cached even when it is
 * marked stale, so their entries are dropped when nothing is showing them (the
 * next visit fetches fresh) and refetched when something is. The lists and
 * summaries are invalidated and refetch.
 */
export function roleLifecycleCaches(orgId: string, positionId: string) {
  return {
    role: [
      ["client-position", orgId, positionId],
      ["client-position", positionId],
      ["client-position-edit", positionId],
      ["position-edit", positionId],
    ] as const,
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
 * at once, the role page and editor read fresh on their next load, and the
 * lists and summaries refetch. The list patch and the removals happen before
 * this returns its promise, so callers need not wait for the refetches.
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
  for (const queryKey of caches.role) qc.removeQueries({ queryKey, type: "inactive" });
  await Promise.all(
    [...caches.role, ...caches.summaries].map((queryKey) => qc.invalidateQueries({ queryKey })),
  );
}
