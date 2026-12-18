/**
 * Roles that exist on the workspace but are not live yet: a draft the client
 * is still writing, or a brief they sent that we are reviewing.
 *
 * The Overview reads whats_next, which holds live roles only (approved,
 * active). A client whose only role was sent for review therefore saw "Let's
 * start your first search." on the Overview, after a reload too, while Roles
 * listed the role as "Under review" (QA 18 Dec, finding 1). These rows are
 * read beside whats_next so the Overview can show the role and never the
 * brand-new-workspace message.
 *
 * Pure: no server imports, safe on both sides.
 */
import { isQaFixtureTitle } from "@/lib/client/test-record-filter";
import { computeClientRoleStatus } from "@/lib/client-role-status";

/** Database statuses of a role that is on the workspace but not live yet. */
export const ROLE_SETUP_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "needs_clarification",
] as const;

export type SetupRoleRow = {
  id?: unknown;
  title?: unknown;
  status?: unknown;
  updated_at?: unknown;
};

export type SetupRole = {
  position_id: string;
  title: string;
  /** "draft" for an unsent brief, "under_review" once it was sent. */
  state: "draft" | "under_review";
  /** The one client label for the status (Draft / Under review). */
  client_status: { key: string; label: string };
  updated_at: string | null;
};

/** A role with no title yet still reads as a role, never as an empty card. */
export const UNTITLED_ROLE = "Untitled role";

export function toSetupRoles(rows: ReadonlyArray<SetupRoleRow> | null | undefined): SetupRole[] {
  const out: SetupRole[] = [];
  for (const r of rows ?? []) {
    const id = typeof r.id === "string" ? r.id : null;
    const status = String(r.status ?? "");
    if (!id || !(ROLE_SETUP_STATUSES as readonly string[]).includes(status)) continue;
    if (isQaFixtureTitle(r.title)) continue;
    const client_status = computeClientRoleStatus({ status });
    const title = typeof r.title === "string" && r.title.trim() ? r.title.trim() : UNTITLED_ROLE;
    out.push({
      position_id: id,
      title,
      state: client_status.key === "draft" ? "draft" : "under_review",
      client_status,
      updated_at: typeof r.updated_at === "string" ? r.updated_at : null,
    });
  }
  return out;
}

/** Roles sent to us (not drafts): what "a submitted role" means on the Overview. */
export function sentForReview(roles: ReadonlyArray<SetupRole>): SetupRole[] {
  return roles.filter((r) => r.state === "under_review");
}
