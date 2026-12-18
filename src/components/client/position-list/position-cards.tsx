import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { InfoTip } from "@/components/client/info-tip";
import type { RoleProgress } from "@/lib/client-role-progress";
import { SurfaceState } from "@/components/ds/surface-state";
import { resolveNoRolesState } from "@/lib/empty-states/empty-state-catalogue";
import { clientRoleStatusLabel, type ClientRoleStatus } from "@/lib/client-role-status";
import type { PipelineActionTarget } from "@/lib/client-pipeline-language";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { DeleteRoleButton } from "@/components/client/delete-role-button";
import { archivedRoleCaption, isRoleArchived } from "@/lib/positions/role-archive";

export type Row = {
  id: string;
  title: string;
  status: string;
  location: string | null;
  work_model: string | null;
  employment_type: string | null;
  seniority: string | null;
  updated_at: string | null;
  /** First submission; decides where Restore puts an archived role. */
  submitted_at?: string | null;
  /** First approval (went live); decides Restore and Delete on an archived role. */
  approved_at?: string | null;
  kpis: {
    delivered: number;
    top: number;
    shortlisted: number;
    interviewing: number;
    /** Real count of candidates sitting at the offer stage for this role. */
    offers: number;
    hires: number;
    active_positions: number;
    /** Shared waiting-on-you figure (client/waiting-on-you.ts). */
    waiting_on_you?: number;
  };
  /** Best published score among candidates still in play. */
  best_score?: number | null;
  pipeline_line: string | null;
  progress: RoleProgress | null;
  client_status: ClientRoleStatus | null;
  next_milestone: string | null;
  action_required: string | null;
  /** Exact deep-link for the action above, computed server-side. */
  action_target?: PipelineActionTarget | null;
};

export function PortfolioSnapshot({
  data,
  loading,
  simplified = false,
}: {
  data: {
    active: number;
    delivered: number;
    shortlisted: number;
    interviewing: number;
    offers: number;
    hires: number;
  };
  loading: boolean;
  simplified?: boolean;
}) {
  const allTiles: Array<{ label: string; value: number; href?: string }> = [
    { label: "Active", value: data.active, href: "/client/positions" },
    {
      label: "Candidates",
      value: data.delivered,
      href: "/client/candidates?stage=delivered",
    },
    {
      label: "Shortlisted",
      value: data.shortlisted,
      href: "/client/candidates?stage=shortlisted",
    },
    {
      label: "Interview",
      value: data.interviewing,
      href: "/client/candidates?stage=interview_process",
    },
    { label: "Offers", value: data.offers, href: "/client/candidates?stage=offer" },
    {
      label: "Hires",
      value: data.hires,
      href: "/client/candidates?stage=hired",
    },
  ];

  const tiles = simplified
    ? allTiles.filter((t) => ["Active", "Hires"].includes(t.label))
    : allTiles;

  return (
    <section
      aria-label="Portfolio snapshot"
      className={`mb-6 grid grid-cols-2 gap-2 ${simplified ? "sm:grid-cols-2 lg:grid-cols-2 max-w-sm" : "sm:grid-cols-3 lg:grid-cols-6"}`}
    >
      {tiles.map((t) => {
        const inner = (
          <div className="rounded-xl border bg-card p-3 transition-colors hover:border-primary/50">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {t.label}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {loading ? "—" : t.value}
            </div>
          </div>
        );
        return t.href ? (
          <Link
            key={t.label}
            to={t.href}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
          >
            {inner}
          </Link>
        ) : (
          <div key={t.label}>{inner}</div>
        );
      })}
    </section>
  );
}

/**
 * One card per role, the same shape as the Overview role card: title, status,
 * a slim five-step bar and one line ("6 waiting on you · best fit 100"). The
 * long pipeline sentence and stage dates sit behind the (i) (audit 14 Dec, M10).
 */
export function PositionCard({ p, restoreOrgId }: { p: Row; restoreOrgId?: string | null }) {
  const waiting = Number(p.kpis.waiting_on_you ?? 0);
  // Archived roles carry their way back on the card, in a bar BELOW the link,
  // not laid over it: a click near Restore used to open the role (QA).
  const showRestore = !!restoreOrgId && isRoleArchived(p.status);
  const details = [
    p.pipeline_line ?? progressSummary(p),
    // An archived role says what it was, not "Role closed" (QA 18 Dec round 2).
    isRoleArchived(p.status)
      ? archivedRoleCaption({ submittedAt: p.submitted_at ?? null, approvedAt: p.approved_at ?? null })
      : p.progress?.caption,
    p.next_milestone ? `Next: ${p.next_milestone}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="relative flex flex-col">
      <Link
        to="/client/positions/$id"
        search={(prev: Record<string, unknown>) => prev}
        params={{ id: p.id }}
        className={`group flex flex-1 flex-col gap-3 rounded-xl border bg-card p-5 pr-10 transition hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary${showRestore ? " rounded-b-none border-b-0" : ""}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* A role title wraps in full rather than being cut mid-word. */}
            <h3 className="font-semibold text-balance break-words group-hover:text-primary">
              {p.title}
            </h3>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {p.progress?.currentLabel ?? clientRoleStatusLabel(p.client_status)}
              {p.location ? ` · ${p.location}` : ""}
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 whitespace-nowrap text-xs">
            {clientRoleStatusLabel(p.client_status)}
          </Badge>
        </div>
        {p.progress && p.progress.steps.length > 0 && (
          <div className="flex gap-1" aria-hidden>
            {p.progress.steps.map((step, i) => (
              <span
                key={step.key}
                className={`h-1 flex-1 rounded-full ${
                  i < p.progress!.currentIndex
                    ? "bg-muted-foreground/35"
                    : i === p.progress!.currentIndex
                      ? p.progress!.inactive
                        ? "bg-muted-foreground/60"
                        : "bg-[color:var(--taas-brand-primary)]"
                      : "bg-border"
                }`}
              />
            ))}
          </div>
        )}
        <p className="mt-auto text-sm text-muted-foreground">
          <span className={waiting > 0 ? "font-semibold text-foreground" : undefined}>
            {waiting > 0 ? `${waiting} waiting on you` : "Nothing waiting on you"}
          </span>
          {p.best_score != null ? (
            <span>
              {" · best fit "}
              <span className="font-semibold tabular-nums text-foreground">
                {Math.round(p.best_score)}
              </span>
            </span>
          ) : null}
        </p>
      </Link>
      {details && (
        <InfoTip
          text={details}
          label={`Details for ${p.title}`}
          className="absolute right-3 top-5"
        />
      )}
      {showRestore && (
        <div
          className="flex items-center gap-2 rounded-b-xl border border-t-0 bg-card px-5 pb-4 pt-1"
          data-role-card-actions="true"
        >
          <RestoreRoleButton orgId={restoreOrgId!} positionId={p.id} title={p.title} />
          <DeleteRoleButton
            orgId={restoreOrgId!}
            positionId={p.id}
            title={p.title}
            status={p.status}
            submittedAt={p.submitted_at ?? null}
            approvedAt={p.approved_at ?? null}
            candidateCount={p.kpis.delivered}
          />
        </div>
      )}
    </li>
  );
}

export function CompactList({
  rows,
  restoreOrgId,
}: {
  rows: Row[];
  /** Set when the viewer may restore archived roles in this workspace. */
  restoreOrgId?: string | null;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((p) => (
        <PositionCard key={p.id} p={p} restoreOrgId={restoreOrgId} />
      ))}
    </ul>
  );
}

export function EmptyState({
  status,
  hasAnyRole,
  pendingSetup,
}: {
  status: string;
  hasAnyRole: boolean;
  pendingSetup: number;
}) {
  // The Archived tab's Status / Right now boxes only repeated the title.
  return (
    <SurfaceState
      content={resolveNoRolesState({ status, hasAnyRole, pendingSetup })}
      hideStatus={status === "closed"}
    />
  );
}

export function progressSummary(p: Row): string {
  const isClosed = p.client_status?.key === "closed";

  if (p.status === "draft")
    return "Under review by TaaSFlow. You will be notified when the search goes live.";
  if (p.status === "paused") return "This search is currently paused.";
  if (isClosed) return "This search is closed.";

  const k = p.kpis;
  if (k.hires > 0)
    return `${k.hires} hire${k.hires === 1 ? "" : "s"} confirmed. Hiring activity remains available.`;
  if (k.interviewing > 0)
    return `${k.interviewing} candidate${k.interviewing === 1 ? "" : "s"} in the interview process.`;
  if (k.shortlisted > 0)
    return `${k.shortlisted} shortlisted candidate${k.shortlisted === 1 ? "" : "s"} ready to move to the interview stage.`;
  if (k.delivered > 0)
    return `${k.delivered} candidate${k.delivered === 1 ? "" : "s"} delivered${k.top > 0 ? `, ${k.top} top match${k.top === 1 ? "" : "es"}` : ""}. Waiting on your review.`;
  return "TaaSFlow is building the first shortlist for this role.";
}
