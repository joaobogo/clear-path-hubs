/**
 * Today's client Overview, exactly as it was (Phase 2 extraction: no
 * behaviour change). The data logic lives in useOverviewData, shared with the
 * mission control home; the markup below is the route's former JSX, unchanged.
 */
import { Link } from "@tanstack/react-router";
import { InfoRequestsPanel } from "@/components/client/info-requests";
import { WeeklyUpdateCard } from "@/components/client/weekly-update-card";
import { PaymentGateBanner } from "@/components/client/payment-gate-banner";
import { RoleDetailsNeededBanner } from "@/components/client/role-details-needed-banner";
import { QueryErrorCard } from "@/components/client/query-error";
import { DegradedPanelsBanner, NotCurrentChip } from "@/components/client/degraded-banner";
import { VisibilityNote } from "@/components/client/visibility-note";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ChevronDown, RefreshCw } from "lucide-react";
import { SlaScorecard } from "@/components/client/sla-scorecard";
import { OverviewRoleCards } from "@/components/client/overview/role-cards";
import { HiringHealthLine } from "@/components/client/hiring-health-line";
import { DecisionQueue } from "@/components/client/decision-queue";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RoleStatusList } from "@/components/client/overview/role-status-list";
import { SinceLastVisit } from "@/components/client/overview/activity-panels";
import { EmptyWelcome } from "@/components/client/overview/section-primitives";
import { CandidatesReleasedSection } from "@/components/client/overview/candidates-released-section";
import { relTime } from "@/components/client/overview/utils";
import { PAYMENTS_ENABLED } from "@/config/commerce";
import { formatDateTime } from "@/lib/format/datetime";
import { useOverviewData } from "./use-overview-data";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

export function CurrentOverview() {
  const {
    refreshAll,
    refreshingAll,
    navigate,
    readiness,
    selectedRole,
    showOnboarding,
    filterIsStale,
    selectedRoleTitle,
    clearRoleFilter,
    overviewPanel,
    gate,
    retryAll,
    isFetching,
    isError,
    data,
    refetch,
    rolesNeedingDetails,
    kpis,
    canSubmit,
    pendingRoles,
    queue,
    orgId,
    orgSearch,
    blockedSummary,
    visibleRoles,
    bestByRole,
    pipelineNotCurrent,
    health,
    roles,
    latest,
    error,
    sinceLastVisit,
    activity,
    lastSeen,
    dataUpdatedAt,
  } = useOverviewData();

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl sm:text-3xl font-semibold tracking-tight">
            {/* Same name as the menu and the loading skeleton; the workspace
                name is already in the sidebar (audit 14 Dec, L14). */}
            Overview
          </h1>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshAll}
            disabled={refreshingAll}
            aria-label="Refresh overview"
            className="min-h-11 min-w-11"
          >
            <RefreshCw className={`h-4 w-4 ${refreshingAll ? "animate-spin" : ""}`} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate({
                to: "/client/candidates",
                search: (prev: Any) => ({ ...prev, stage: "delivered" }),
              } as Any)
            }
          >
            Review candidates
          </Button>
        </div>
      </header>

      {/* One aggregate signal for the four independent panels on this page. */}
      <DegradedPanelsBanner retrying={readiness.retrying} panels={readiness.signals} />

      {selectedRole && !showOnboarding && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-sm"
          role="status"
        >
          {filterIsStale ? (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 taas-fg-warning" aria-hidden />
              <span className="flex-1">
                Filtered to a role that is no longer on this workspace, so everything below is empty
                for that reason — not because nothing needs you.
              </span>
            </>
          ) : (
            <span className="flex-1">
              Showing <b>{selectedRoleTitle}</b> only. Everything on this page — including the
              decision queue and the headline above — counts this role alone.
            </span>
          )}
          <Button variant="outline" size="sm" onClick={clearRoleFilter}>
            Show all roles
          </Button>
        </div>
      )}

      {overviewPanel.isError && (
        <QueryErrorCard
          title={
            gate.noWorkspace
              ? "No workspace is attached to this account"
              : "We couldn't load your overview"
          }
          error={overviewPanel.error}
          onRetry={retryAll}
          retrying={isFetching || gate.retrying}
        />
      )}

      {isError && data && (
        <div className="flex items-center gap-3 rounded-lg border taas-bd-warning taas-bg-warning-soft px-4 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 taas-fg-warning" />
          <span className="flex-1">
            Overview could not be refreshed. Showing the latest confirmed information.
          </span>
          <button onClick={() => refetch()} className="font-medium text-primary hover:underline">
            Retry
          </button>
        </div>
      )}

      {/* Blocking gaps come first — before onboarding, health, or the queue */}
      <RoleDetailsNeededBanner
        roles={rolesNeedingDetails}
        sourcingLive={(kpis?.active_positions ?? 0) > 0}
      />

      {showOnboarding ? (
        <EmptyWelcome canSubmit={canSubmit} />
      ) : (
        <>
          {/* 0 · Roles that can't publish yet — stated plainly, never nagging */}
          {PAYMENTS_ENABLED && pendingRoles.length > 0 && (
            <div className="space-y-3">
              {pendingRoles.map((r) => (
                <PaymentGateBanner
                  key={r.positionId}
                  positionId={r.positionId}
                  positionTitle={r.title}
                  paymentStatus={r.paymentStatus}
                />
              ))}
            </div>
          )}

          {/* ── FIRST VIEWPORT: what needs your attention now ── */}
          <div className="space-y-6">
            {/* Three numbers, nothing else from Insights (D6). Org-wide, so
                they step aside while a role filter narrows the page. */}
            {!selectedRole && kpis && (
              <section aria-label="Workspace numbers" className="grid grid-cols-3 gap-3">
                <OverviewNumber label="Open roles" value={kpis.active_positions} />
                <OverviewNumber
                  label="Waiting on you"
                  value={Number((kpis as Any).waiting_on_you ?? kpis.awaiting_decision)}
                  tone="highlight"
                />
                <OverviewNumber label="Hires this year" value={(kpis as Any).hires_ytd ?? 0} />
              </section>
            )}

            {/* 1 · WHAT NEEDS ME RIGHT NOW — at most three, one button each */}
            <DecisionQueue
              rows={queue}
              meta={(data as Any)?.decision_queue_meta ?? null}
              loading={overviewPanel.loading}
              isError={overviewPanel.isError}
              onRetry={retryAll}
              orgId={orgId ?? null}
              orgSearch={orgSearch ?? null}
              inReviewByTaasflow={(kpis as Any)?.in_review_by_taasflow ?? 0}
              limit={3}
            />

            {/* Missing brief details block sourcing — answerable in place */}
            <InfoRequestsPanel orgId={orgId} onAnswered={() => refetch()} />

            {blockedSummary && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border taas-bd-danger taas-bg-danger-soft px-4 py-3 text-sm font-medium"
                role="alert"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 taas-fg-danger" aria-hidden="true" />
                  <span>{blockedSummary.label}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  asChild
                  className="h-8 border-destructive/20 hover:bg-destructive/10"
                >
                  <Link to={blockedSummary.href}>Resolve</Link>
                </Button>
              </div>
            )}

            {/* 2 · ONE CARD PER OPEN ROLE — a click opens the role and its best candidates */}
            <OverviewRoleCards
              roles={visibleRoles}
              best={bestByRole}
              loading={overviewPanel.loading}
              isError={overviewPanel.isError}
              totalOpen={selectedRole ? null : (kpis?.active_positions ?? null)}
            />
          </div>

          {/* ── BELOW THE FOLD: system detail, controls, filters, context ── */}
          <Collapsible className="space-y-6">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/30 px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="text-sm font-medium text-foreground">Detail</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  Our commitments, role filters, and history
                  <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                </span>
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-6 data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
              <HiringHealthLine
                notCurrent={pipelineNotCurrent}
                notCurrentReason={readiness.reasonFor("Hiring overview")}
                health={health}
                activitySummary={(data as Any)?.activity_summary}
                loading={overviewPanel.loading}
                isError={overviewPanel.isError}
                onRetry={retryAll}
                canSubmit={canSubmit}
                org={orgSearch ?? null}
              />

              {/* PROMISE VS ACTUAL */}
              <SlaScorecard orgId={orgId} positionId={selectedRole || undefined} />

              {/* Role / agent / status filter row */}
              <div className="flex items-center gap-3 pt-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Where your roles are
                </span>
                {pipelineNotCurrent && (
                  <NotCurrentChip reason={readiness.reasonFor("Hiring overview")} />
                )}
                <span className="h-px flex-1 bg-border" />
                {/* Shown whenever a filter is ACTIVE, not only when there is
                    more than one role to choose between. A ?role= in the URL
                    takes effect on a single-role workspace too, and gating the
                    control on roles.length > 1 left no way to see or clear it
                    from this section — while the accordion above still
                    promises "role filters" (audit 1 Sep, F24). The chip at the
                    top of the page can clear it; this makes the control itself
                    reachable where the label says it lives. */}
                {(roles.length > 1 || selectedRole) && (
                  <select
                    aria-label="Filter by role"
                    value={selectedRole}
                    onChange={(e) =>
                      navigate({
                        search: ((prev: Any) => ({
                          ...prev,
                          role: e.target.value || undefined,
                        })) as never,
                      })
                    }
                    className="min-h-9 rounded-md border bg-card px-2 text-xs"
                  >
                    <option value="">All roles ({roles.length})</option>
                    {roles.map((r) => (
                      <option key={r.position_id} value={r.position_id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* ROLE STATUS — plain language, real dates, honest risk */}
              <RoleStatusList
                roles={visibleRoles}
                loading={overviewPanel.loading}
                isError={overviewPanel.isError}
                filtered={Boolean(selectedRole)}
              />

              {/* CANDIDATES WAITING ON YOU */}
              <CandidatesReleasedSection
                orgSearch={orgSearch ?? null}
                selectedRole={selectedRole}
                data={data}
                isFetching={overviewPanel.loading}
                isError={overviewPanel.isError}
                error={overviewPanel.error ?? error}
                refetch={retryAll}
                latest={latest}
              />

              {/* WHAT CHANGED + weekly update */}
              <section className="grid gap-4 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <SinceLastVisit
                    events={sinceLastVisit}
                    fallback={activity}
                    lastSeen={lastSeen}
                    loading={overviewPanel.loading}
                    weekActivity={(data as Any)?.week_activity ?? null}
                  />
                </div>
                <div className="lg:col-span-2">{orgId && <WeeklyUpdateCard orgId={orgId} />}</div>
              </section>

              <VisibilityNote />

              {dataUpdatedAt ? (
                <p className="pt-2 text-xs text-muted-foreground">
                  Read {relTime(new Date(dataUpdatedAt).toISOString())} ·{" "}
                  {formatDateTime(new Date(dataUpdatedAt).toISOString())}
                  {data?.last_updated
                    ? ` · newest activity ${formatDateTime(data.last_updated)}`
                    : ""}
                </p>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        </>
      )}
    </div>
  );
}

function OverviewNumber({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  /** The one highlighted tile ("Waiting on you"): navy, white number (fix brief B2).
   *  Text uses the page background so dark mode (light navy token) stays legible. */
  tone?: "default" | "highlight";
}) {
  const hi = tone === "highlight";
  return (
    <div
      className={`rounded-xl border px-4 py-4 md:px-5 md:py-5 ${hi ? "border-transparent text-[color:var(--background)]" : "bg-card"}`}
      style={hi ? { background: "var(--brand-navy)" } : undefined}
    >
      <div
        className={`text-xs font-semibold uppercase tracking-[0.12em] ${hi ? "text-[color:var(--background)] opacity-75" : "text-muted-foreground"}`}
      >
        {label}
      </div>
      <div className="mt-1 text-3xl font-semibold leading-none tabular-nums md:text-5xl">
        {value}
      </div>
    </div>
  );
}
