import { MissionRoleCard } from "./role-card";
import { roleCardModel } from "@/lib/client/mission-role-card";
import type { Row } from "@/components/client/position-list/position-cards";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { DeleteRoleButton } from "@/components/client/delete-role-button";
import { archivedRoleCaption, isRoleArchived } from "@/lib/positions/role-archive";

/**
 * Roles list, mission control look (client experience switch on): the same
 * rows the list renders, drawn as the Overview's role cards so the two pages
 * read as one product. Every value comes from the row the server returned —
 * waiting-on-you, the progress tracker, status and best score — through the
 * same roleCardModel the Overview uses. Nothing is counted here.
 */
export function rowToCardRole(r: Row) {
  return {
    position_id: r.id,
    title: r.title,
    waiting_on_you: r.kpis.waiting_on_you ?? 0,
    waiting_to_review: (r.kpis as { waiting_to_review?: number | null }).waiting_to_review ?? null,
    waiting_feedback: (r.kpis as { waiting_feedback?: number | null }).waiting_feedback ?? null,
    at_risk: false,
    client_status: r.client_status ? { key: r.client_status.key, label: r.client_status.label } : null,
    stage_index: r.progress ? r.progress.currentIndex : null,
    stage_count: r.progress ? r.progress.steps.length : null,
    stage_inactive: r.progress ? r.progress.inactive : null,
    // An archived role says what it was, not "Role closed" (QA 18 Dec round 2).
    stage_caption: isRoleArchived(r.status)
      ? archivedRoleCaption({ submittedAt: r.submitted_at ?? null, approvedAt: r.approved_at ?? null })
      : (r.progress?.caption ?? null),
    stage_hint: r.next_milestone ?? null,
    promised_shortlist_by: null,
  };
}

export function MissionRolesGrid({
  rows,
  restoreOrgId,
}: {
  rows: Row[];
  /** Set when the viewer may restore archived roles in this workspace. */
  restoreOrgId?: string | null;
}) {
  return (
    <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3" data-mc-roles-grid="true">
      {rows.map((r) => (
        <li key={r.id} className="min-w-0">
          <MissionRoleCard
            model={roleCardModel(
              rowToCardRole(r),
              null,
              typeof r.best_score === "number" ? { score: r.best_score } : null,
            )}
            extraAction={
              restoreOrgId && isRoleArchived(r.status) ? (
                // Sits above the card's stretched link (role-card: relative
                // z-10), and a click anywhere in this bar stays here.
                <div
                  className="relative z-20 flex w-full items-center gap-2"
                  data-role-card-actions="true"
                  onClick={(e) => e.stopPropagation()}
                >
                  <RestoreRoleButton
                    orgId={restoreOrgId}
                    positionId={r.id}
                    title={r.title}
                    className="flex-1"
                  />
                  <DeleteRoleButton
                    orgId={restoreOrgId}
                    positionId={r.id}
                    title={r.title}
                    status={r.status}
                    submittedAt={r.submitted_at ?? null}
                    approvedAt={r.approved_at ?? null}
                    candidateCount={r.kpis.delivered}
                  />
                </div>
              ) : undefined
            }
          />
        </li>
      ))}
    </ul>
  );
}
