/**
 * One card per open role on the Overview (dashboard v2, D6): where the role
 * is, how many candidates wait on the client, and the best score so far.
 * A card opens the role page, where the best candidates and Compare are.
 */
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { clientRoleStatusLabel } from "@/lib/client-role-status";
import { laneFor } from "@/lib/client-pipeline-lane";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { EmptyBlock } from "./section-primitives";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** Highest published score per role among candidates not declined. */
export function bestScoreByRole(
  rows: ClientCandidateDTO[],
): Map<string, { score: number; fitLabel: string | null }> {
  const out = new Map<string, { score: number; fitLabel: string | null }>();
  for (const c of rows) {
    const roleId = c.position?.id;
    if (!roleId || c.score == null) continue;
    if (laneFor(c) === "not_moving_forward") continue;
    const prev = out.get(roleId);
    if (!prev || c.score > prev.score) out.set(roleId, { score: c.score, fitLabel: c.fit_label });
  }
  return out;
}

export function OverviewRoleCards({
  roles,
  best,
  loading,
  isError,
  totalOpen,
}: {
  roles: Any[];
  best: Map<string, { score: number; fitLabel: string | null }>;
  loading: boolean;
  isError: boolean;
  /** Every open role, when the list above is trimmed. */
  totalOpen?: number | null;
}) {
  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border bg-muted/40" />
        ))}
      </div>
    );
  }
  if (isError) return <EmptyBlock text="We could not load your roles. Retry above." />;
  if (roles.length === 0) return <EmptyBlock text="No open roles right now." />;

  const hidden = (totalOpen ?? 0) - roles.length;
  return (
    <section aria-labelledby="overview-roles-heading" className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="overview-roles-heading"
          className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground"
        >
          Open roles
        </h2>
        {hidden > 0 && (
          <Link to="/client/positions" className="text-xs text-primary hover:underline">
            All {totalOpen} roles
          </Link>
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {roles.map((r) => {
          const top = best.get(r.position_id);
          const waiting = Number(r.waiting_on_you ?? r.delivered_pending ?? 0);
          return (
            <li key={r.position_id}>
              <Link
                to="/client/positions/$id"
                params={{ id: r.position_id }}
                search={(prev: Record<string, unknown>) => prev}
                className={`group flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm ${
                  r.at_risk ? "taas-bd-warning" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold group-hover:text-primary">{r.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {r.stage_label || clientRoleStatusLabel(r.client_status)}
                    </div>
                  </div>
                  <ChevronRight
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden
                  />
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  {waiting > 0 ? (
                    <span className="rounded-full taas-bg-warning-soft px-2 py-0.5 text-xs font-semibold taas-fg-warning">
                      {waiting} waiting on you
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Nothing waiting on you</span>
                  )}
                  {top ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      Best
                      <CandidateScoreBadge
                        score={top.score}
                        fitLabel={top.fitLabel}
                        hideEvidenceChip
                      />
                    </span>
                  ) : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
