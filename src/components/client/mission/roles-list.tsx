import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { KanbanSquare, MoreHorizontal, Trash2, Users } from "lucide-react";
import type { Row } from "@/components/client/position-list/position-cards";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { DeleteRoleButton } from "@/components/client/delete-role-button";
import { UnicornMarker } from "@/components/unicorn-marker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useHydrated } from "@/hooks/use-hydrated";
import { clientRoleStatusLabel } from "@/lib/client-role-status";
import { archivedRoleCaption, isRoleArchived, roleDeleteEligibility } from "@/lib/positions/role-archive";
import { ROW_COLLAPSE_MS, rowDotTone, rowHoverKind, rowNextAction, rowStage } from "./roles-list-model";
import { listRowBuildProps } from "./list-build-in";

/**
 * Round 3/4 · Roles list, switch on ("Linear-style rows", spec 4). One dense
 * row per role: status dot, title, a slim stage bar, then a FIXED action slot
 * at the right (primary action + "…"). Hover icons sit to the LEFT of the
 * slot in their own reserved column, so nothing ever appears over a button
 * (round 3 #1: "Delete permanently" rendered over Restore and caught its click).
 *
 * Archived: Restore + "…" › Delete permanently (only when the role may be
 * deleted). Draft: a muted trash icon on hover opens the "Delete this draft
 * role?" dialog. After a delete the row collapses (180ms), then leaves the
 * list and the toast says "Deleted." On a phone the "…" is always there.
 */
export function MissionRolesList({
  rows,
  restoreOrgId,
  animate = false,
}: {
  rows: Row[];
  restoreOrgId?: string | null;
  /** First load of the session: rows rise in with a short stagger (list-build.ts). */
  animate?: boolean;
}) {
  return (
    <ul className="mc-role-rows" data-mc-role-rows="true" aria-label="Roles">
      {rows.map((r, i) => (
        <RoleRow key={r.id} r={r} restoreOrgId={restoreOrgId ?? null} animate={animate} index={i} />
      ))}
    </ul>
  );
}

function MiniStageBar({ r }: { r: Row }) {
  const stage = rowStage(r);
  if (!stage) return <span className="mc-role-row__bar" aria-hidden="true" />;
  const label =
    stage.lit > 0 ? `Stage ${stage.lit} of ${stage.total}: ${stage.label}` : stage.label;
  return (
    <span className="mc-role-row__bar" role="img" aria-label={label} title={label}>
      <span className="mc-role-row__segs" data-inactive={stage.inactive ? "true" : "false"}>
        {Array.from({ length: stage.total }, (_, i) => (
          <span key={i} className="mc-role-row__seg" data-on={i < stage.lit ? "true" : "false"} aria-hidden="true" />
        ))}
      </span>
      <span className="mc-role-row__stage">{stage.label}</span>
    </span>
  );
}

function RoleRow({
  r,
  restoreOrgId,
  animate,
  index,
}: {
  r: Row;
  restoreOrgId: string | null;
  animate: boolean;
  index: number;
}) {
  const build = listRowBuildProps(animate, index);
  const hydrated = useHydrated();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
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
  const deletable =
    !!restoreOrgId &&
    roleDeleteEligibility({
      status: r.status,
      submittedAt: r.submitted_at ?? null,
      approvedAt: r.approved_at ?? null,
      candidateCount: r.kpis.delivered,
    }).kind === "delete";
  const hover = rowHoverKind(r, deletable);
  const isDraft = r.status === "draft";
  return (
    <li
      className={build.className ? `mc-role-row ${build.className}` : "mc-role-row"}
      style={build.style}
      data-role-row="true"
      data-archived={archived ? "true" : undefined}
      data-collapsing={collapsing ? "true" : undefined}
    >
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
      {/* Hover icons: their own reserved column, left of the action slot. */}
      <div className="mc-role-row__hover" data-role-card-actions="true">
        {hover === "trash" ? (
          <button
            type="button"
            className="mc-icon-btn mc-icon-btn--danger"
            aria-label={`Delete ${r.title}`}
            title="Delete draft"
            data-qa-action="role-delete-draft"
            disabled={!hydrated}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDeleteOpen(true);
            }}
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : hover === "pipeline" ? (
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
      {/* The fixed action slot: primary action + "…". Nothing else ever
          renders inside it. */}
      <div className="mc-role-row__slot" data-role-row-slot="true">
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="mc-icon-btn"
              aria-label={`More for ${r.title}`}
              data-role-row-more="true"
              disabled={!hydrated}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[200px]">
            <DropdownMenuItem asChild>
              <Link to="/client/positions/$id" params={{ id: r.id }}>
                Open role
              </Link>
            </DropdownMenuItem>
            {!archived && !isDraft ? (
              <>
                <DropdownMenuItem asChild>
                  <Link to="/client/candidates" search={{ position: r.id } as never}>
                    Candidates
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/client/candidates" search={{ position: r.id, view: "board" } as never}>
                    Board
                  </Link>
                </DropdownMenuItem>
              </>
            ) : null}
            {isDraft && restoreOrgId ? (
              <DropdownMenuItem asChild>
                <Link to="/client/positions/$id/edit" params={{ id: r.id }}>
                  Finish role
                </Link>
              </DropdownMenuItem>
            ) : null}
            {deletable ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  data-qa-action="role-delete"
                  onSelect={() => setDeleteOpen(true)}
                >
                  {isDraft ? "Delete draft" : "Delete permanently"}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {deletable && restoreOrgId ? (
        <DeleteRoleButton
          trigger="none"
          copy={isDraft ? "draft" : "archived"}
          confirmOpen={deleteOpen}
          onConfirmOpenChange={setDeleteOpen}
          onCollapse={() => setCollapsing(true)}
          collapseMs={ROW_COLLAPSE_MS}
          orgId={restoreOrgId}
          positionId={r.id}
          title={r.title}
          status={r.status}
          submittedAt={r.submitted_at ?? null}
          approvedAt={r.approved_at ?? null}
          candidateCount={r.kpis.delivered}
        />
      ) : null}
    </li>
  );
}
