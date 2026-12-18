import { Link } from "@tanstack/react-router";
import { KanbanSquare, Users } from "lucide-react";
import type { Row } from "@/components/client/position-list/position-cards";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { DeleteRoleButton } from "@/components/client/delete-role-button";
import { UnicornMarker } from "@/components/unicorn-marker";
import { clientRoleStatusLabel } from "@/lib/client-role-status";
import { ROLE_PROGRESS_LABELS, ROLE_PROGRESS_STAGES } from "@/lib/client-role-progress";
import { archivedRoleCaption, isRoleArchived, roleDeleteEligibility } from "@/lib/positions/role-archive";
import { rowDotTone, rowNextAction } from "./roles-list-model";

/**
 * Round 3 · Roles list, switch on (report 18 Dec: "Linear-style rows"). One
 * dense row per role: status dot, title, a slim stage bar, ONE next action and
 * hover actions. The figures are the row's own (getClientPositions); the
 * workspace totals live in the Radar line above, not in boxes.
 *
 * An archived role shows one action, Restore. "Delete permanently" appears
 * only on a role that may actually be deleted, as a quiet hover action; the
 * explain-only "Delete" of a role that can't be is left to the role page.
 */
export function MissionRolesList({
  rows,
  restoreOrgId,
}: {
  rows: Row[];
  restoreOrgId?: string | null;
}) {
  return (
    <ul className="mc-role-rows" data-mc-role-rows="true" aria-label="Roles">
      {rows.map((r) => (
        <RoleRow key={r.id} r={r} restoreOrgId={restoreOrgId ?? null} />
      ))}
    </ul>
  );
}

function MiniStageBar({ r }: { r: Row }) {
  const p = r.progress;
  if (!p || p.steps.length === 0) return <span className="mc-role-row__bar" aria-hidden="true" />;
  const stages = ROLE_PROGRESS_STAGES.slice(0, p.steps.length);
  const current = Math.max(0, Math.min(p.currentIndex, stages.length - 1));
  const label = `Stage ${current + 1} of ${stages.length}: ${p.currentLabel ?? ROLE_PROGRESS_LABELS[stages[current]]}`;
  return (
    <span className="mc-role-row__bar" role="img" aria-label={label} title={label}>
      <span className="mc-role-row__segs" data-inactive={p.inactive ? "true" : "false"}>
        {stages.map((s, i) => (
          <span key={s} className="mc-role-row__seg" data-on={i <= current ? "true" : "false"} aria-hidden="true" />
        ))}
      </span>
      <span className="mc-role-row__stage">{p.currentLabel ?? ROLE_PROGRESS_LABELS[stages[current]]}</span>
    </span>
  );
}

function RoleRow({ r, restoreOrgId }: { r: Row; restoreOrgId: string | null }) {
  const next = rowNextAction(r);
  const archived = isRoleArchived(r.status);
  const meta = [
    archived
      ? archivedRoleCaption({ submittedAt: r.submitted_at ?? null, approvedAt: r.approved_at ?? null })
      : clientRoleStatusLabel(r.client_status),
    r.location,
  ]
    .filter(Boolean)
    .join(" · ");
  const canDelete =
    archived &&
    !!restoreOrgId &&
    roleDeleteEligibility({
      status: r.status,
      submittedAt: r.submitted_at ?? null,
      approvedAt: r.approved_at ?? null,
      candidateCount: r.kpis.delivered,
    }).kind === "delete";
  return (
    <li className="mc-role-row" data-role-row="true" data-archived={archived ? "true" : undefined}>
      <span className="mc-role-row__dot" data-tone={rowDotTone(r)} aria-hidden="true" />
      <div className="mc-role-row__main">
        <Link
          to="/client/positions/$id"
          params={{ id: r.id }}
          search={(prev: Record<string, unknown>) => prev}
          className="mc-role-row__title"
          data-role-row-link="true"
        >
          {r.title}
        </Link>
        <span className="mc-role-row__meta">
          {meta}
          {typeof r.best_score === "number" ? (
            <>
              {" · "}top fit <span className="mc-num">{Math.round(r.best_score)}</span>
              <UnicornMarker score={r.best_score} />
            </>
          ) : null}
        </span>
      </div>
      <MiniStageBar r={r} />
      <div className="mc-role-row__next">
        {next.kind === "restore" ? (
          restoreOrgId ? (
            <RestoreRoleButton orgId={restoreOrgId} positionId={r.id} title={r.title} />
          ) : (
            <span className="text-xs" style={{ color: "var(--mc-muted)" }}>
              Archived
            </span>
          )
        ) : (
          <Link
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            to={next.to as any}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            params={next.params as any}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            search={next.search as any}
            className={next.needsYou ? "mc-btn mc-btn--primary mc-btn--sm" : "mc-btn mc-btn--secondary mc-btn--sm"}
            title={next.hint ?? undefined}
          >
            {next.label}
          </Link>
        )}
      </div>
      <div className="mc-role-row__hover" data-role-card-actions="true">
        {canDelete && restoreOrgId ? (
          <DeleteRoleButton
            orgId={restoreOrgId}
            positionId={r.id}
            title={r.title}
            status={r.status}
            submittedAt={r.submitted_at ?? null}
            approvedAt={r.approved_at ?? null}
            candidateCount={r.kpis.delivered}
          />
        ) : !archived ? (
          <>
            <Link
              to="/client/candidates"
              search={{ position: r.id } as never}
              className="mc-icon-btn"
              aria-label={`Candidates for ${r.title}`}
              title="Candidates"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/client/candidates"
              search={{ position: r.id, view: "board" } as never}
              className="mc-icon-btn"
              aria-label={`Board for ${r.title}`}
              title="Board"
            >
              <KanbanSquare className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        ) : null}
      </div>
    </li>
  );
}
