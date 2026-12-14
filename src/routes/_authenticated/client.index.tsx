import { createFileRoute, useNavigate, useSearch, Link } from "@tanstack/react-router";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { InfoRequestsPanel } from "@/components/client/info-requests";
import { WeeklyUpdateCard } from "@/components/client/weekly-update-card";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { getClientContext } from "@/lib/client-context.functions";
import { loadClientOverview } from "@/lib/client-overview.functions";
import { listPendingPaymentRoles } from "@/lib/pending-payment-roles.functions";
import { PaymentGateBanner } from "@/components/client/payment-gate-banner";
import { listRolesNeedingDetails } from "@/lib/position-readiness.functions";
import { RoleDetailsNeededBanner } from "@/components/client/role-details-needed-banner";
import { QueryErrorCard } from "@/components/client/query-error";
import { DegradedPanelsBanner, NotCurrentChip } from "@/components/client/degraded-banner";
import { panelReadiness, panelSignal } from "@/lib/panel-readiness";
import { orgGate, panelState, useStuckAfter } from "@/lib/client/panel-gate";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { VisibilityNote } from "@/components/client/visibility-note";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ChevronDown, RefreshCw } from "lucide-react";
import { SlaScorecard } from "@/components/client/sla-scorecard";
import { OverviewRoleCards, bestScoreByRole } from "@/components/client/overview/role-cards";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { HiringHealthLine } from "@/components/client/hiring-health-line";
import { applyOverdueAndRiskSignals } from "@/lib/client-hiring-health";
import { DecisionQueue } from "@/components/client/decision-queue";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import type { QueueRow } from "@/lib/client-decision-queue";
import { makeWorkspacePending } from "@/components/workspace/pending-states";
import { RoleStatusList } from "@/components/client/overview/role-status-list";
import { SinceLastVisit } from "@/components/client/overview/activity-panels";
import { EmptyWelcome } from "@/components/client/overview/section-primitives";
import { CandidatesReleasedSection } from "@/components/client/overview/candidates-released-section";
import { relTime } from "@/components/client/overview/utils";
import { PAYMENTS_ENABLED } from "@/config/commerce";
import { formatDateTime } from "@/lib/format/datetime";

const RoutePending = makeWorkspacePending({ shape: "kpis", kpis: true, width: "7xl" });
export const Route = createFileRoute("/_authenticated/client/")({
  pendingMs: 150,
  pendingComponent: RoutePending,
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.index.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  head: () => ({
    meta: [{ title: "Overview · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  component: OverviewPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function OverviewPage() {
  const ctxFn = useServerFn(getClientContext);
  const overviewFn = useServerFn(loadClientOverview);
  const orgSearch = useClientOrgSearch();
  const search = useSearch({ strict: false }) as Any;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => withQueryTimeout(ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} })),
  });
  const ctx = ctxQuery.data;
  const orgId = ctx?.active?.organization_id;
  const role = ctx?.active?.role;
  const canSubmit = role === "client_admin" || role === "client_editor";

  const overviewQuery = useQuery({
    queryKey: ["client-overview", orgId],
    // Bounded: a hung overview read must become an error with Retry, never an
    // eternal "Loading…" in four sections.
    queryFn: () => withQueryTimeout(overviewFn({ data: { orgId: orgId! } })),
    enabled: !!orgId,
    placeholderData: (prev) => prev,
  });
  const { data, refetch, isFetching, isError, error, dataUpdatedAt } = overviewQuery;

  // Best score per role, from the same candidate list the Candidates page
  // shows, so a role's best score reads the same number on both screens.
  const candidatesFn = useServerFn(getClientCandidates);
  const candidatesQuery = useQuery({
    queryKey: ["client-candidates", orgId, "overview-best"],
    queryFn: () => withQueryTimeout(candidatesFn({ data: { orgId: orgId! } })),
    enabled: !!orgId,
  });
  const bestByRole = useMemo(
    () => bestScoreByRole((candidatesQuery.data ?? []) as ClientCandidateDTO[]),
    [candidatesQuery.data],
  );

  const pendingRolesFn = useServerFn(listPendingPaymentRoles);
  const pendingRolesQuery = useQuery({
    queryKey: ["client", "pending-payment-roles", orgId],
    queryFn: () => withQueryTimeout(pendingRolesFn({ data: { orgId } })),
    enabled: !!orgId && PAYMENTS_ENABLED,
  });
  const pendingRoles = pendingRolesQuery.data?.roles ?? [];

  // Roles that can't be approved yet because the brief is missing details.
  const rolesNeedingDetailsFn = useServerFn(listRolesNeedingDetails);
  const incompleteQuery = useQuery({
    queryKey: ["client", "roles-needing-details", orgId],
    queryFn: () => withQueryTimeout(rolesNeedingDetailsFn({ data: { orgId } })),
    enabled: !!orgId,
  });
  const rolesNeedingDetails = incompleteQuery.data?.roles ?? [];

  useEffect(() => {
    const onRefresh = () => refetch();
    window.addEventListener("client:refresh", onRefresh);
    return () => window.removeEventListener("client:refresh", onRefresh);
  }, [refetch]);

  // The workspace lookup gates every panel below. If it fails, or resolves to
  // no workspace, the dependent queries stay disabled forever — so the gate is
  // reported as a panel failure instead of leaving skeletons on screen.
  const gate = orgGate(ctxQuery, orgId);
  const overviewStuck = useStuckAfter(!data && !gate.failed && !isError);
  const overviewPanel = panelState({
    gate,
    hasData: data !== undefined,
    isFetching,
    isError,
    error,
    stuck: overviewStuck,
  });
  const retryAll = async () => {
    if (gate.failed) await gate.retry();
    await refetch();
  };

  // Refresh means the page, not one query of four. This invalidated only
  // "client-overview", so the two banners that block a client from being able
  // to do anything — roles awaiting payment, roles missing brief details —
  // kept showing a resolved state after a refresh, and the spinner said the
  // page had been brought up to date.
  const refreshingAll =
    isFetching || pendingRolesQuery.isFetching || incompleteQuery.isFetching || ctxQuery.isFetching;
  const refreshAll = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["client-overview", orgId] }),
      qc.invalidateQueries({ queryKey: ["client", "pending-payment-roles", orgId] }),
      qc.invalidateQueries({ queryKey: ["client", "roles-needing-details", orgId] }),
      qc.invalidateQueries({ queryKey: ["client-context", orgSearch ?? null] }),
    ]);

  // One readiness summary for the four independent queries on this page.
  const readiness = panelReadiness([
    panelSignal("Workspace access", ctxQuery),
    panelSignal("Hiring overview", overviewQuery),
    ...(PAYMENTS_ENABLED ? [panelSignal("Roles awaiting payment", pendingRolesQuery)] : []),
    panelSignal("Roles missing details", incompleteQuery),
  ]);

  const pipelineNotCurrent = readiness.isNotCurrent("Hiring overview");

  const kpis = data?.kpis;
  const blockedSummary = (data as Any)?.blocked_summary ?? null;
  const roles: Any[] = data?.whats_next ?? [];
  const activity: Any[] = data?.recent_activity ?? [];

  const selectedRole = (search as Any)?.role ?? "";
  // The role filter lives inside the collapsed "Detail" section, but it scopes
  // the decision queue and the health headline ABOVE it, and it persists in the
  // URL. So a client could return to a bookmarked link and read "nothing needs
  // you" while three other roles waited — with the control that caused it
  // folded out of sight. The chip below puts the filter where its effects are.
  const selectedRoleTitle = useMemo(
    () => roles.find((r) => r.position_id === selectedRole)?.title ?? null,
    [roles, selectedRole],
  );
  // A role id that matches nothing — a stale bookmark, or a role since closed —
  // filtered every panel to empty and read as "all clear" rather than as a
  // filter pointing at nothing.
  const filterIsStale = Boolean(selectedRole) && !selectedRoleTitle && roles.length > 0;
  const clearRoleFilter = () =>
    navigate({ search: ((prev: Any) => ({ ...prev, role: undefined })) as never });
  const visibleRoles = useMemo(
    () => (selectedRole ? roles.filter((r) => r.position_id === selectedRole) : roles),
    [roles, selectedRole],
  );
  const latest = useMemo(() => {
    const all = data?.latest_candidates ?? [];
    return selectedRole ? all.filter((c: Any) => c.position?.id === selectedRole) : all;
  }, [data, selectedRole]);

  // The "Your open items" card is removed as a duplicate of the decision queue.
  const queue: QueueRow[] = useMemo(() => {
    const server: QueueRow[] = ((data as Any)?.decision_queue ?? []) as QueueRow[];
    return selectedRole ? server.filter((q) => q.position_id === selectedRole) : server;
  }, [data, selectedRole]);

  // "Since last visit" — activity newer than the last time this org was viewed.
  const lastSeenKey = orgId ? `client:lastSeen:${orgId}` : null;
  const [lastSeen, setLastSeen] = useState<number | null>(null);
  useEffect(() => {
    if (!lastSeenKey) return;
    const raw = window.localStorage.getItem(lastSeenKey);
    setLastSeen(raw ? Number(raw) : null);
  }, [lastSeenKey]);
  useEffect(() => {
    if (!lastSeenKey || !data) return;
    const t = window.setTimeout(() => {
      window.localStorage.setItem(lastSeenKey, String(Date.now()));
    }, 800);
    return () => window.clearTimeout(t);
  }, [lastSeenKey, data]);
  const sinceLastVisit = useMemo(() => {
    if (!lastSeen) return [] as Any[];
    return activity.filter((e) => new Date(e.created_at).getTime() > lastSeen);
  }, [activity, lastSeen]);

  // "No live roles" is not the same as "no roles". A workspace whose only role
  // is submitted-but-unpaid has zero active positions and zero delivered
  // candidates, so this used to render the brand-new-workspace welcome — "Your
  // workspace is ready", "Add your first role", "Nothing is running yet" — for
  // a client who had already submitted a role and was waiting on payment. The
  // one banner that explains that wait lives in the other branch, so it was
  // hidden exactly when it was needed (audit #4, M15).
  const hasSubmittedRole =
    pendingRoles.length > 0 || rolesNeedingDetails.length > 0 || visibleRoles.length > 0;
  // Both signals that disprove "brand new workspace" arrive from their own
  // queries, and an unsettled query looks exactly like an empty one. So the
  // fix above held once the data landed but not before it: a client with a
  // role awaiting payment still saw "Your workspace is ready · Add your first
  // role" flash first, which is the one message that is wrong for them.
  // Nothing is claimed until the evidence is in.
  const submittedRoleEvidenceIn =
    (!PAYMENTS_ENABLED || pendingRolesQuery.isSuccess) && incompleteQuery.isSuccess;
  const showOnboarding =
    !!kpis &&
    submittedRoleEvidenceIn &&
    kpis.active_positions === 0 &&
    kpis.delivered === 0 &&
    !hasSubmittedRole;

  // The headline reads from the same signals as the decision queue and the
  // role at-risk lines on this page, so the three can never disagree.
  const overdueItems = useMemo(() => queue.filter((q) => (q as Any).overdue).length, [queue]);
  const atRiskRoles = useMemo(() => visibleRoles.filter((r) => r.at_risk).length, [visibleRoles]);
  const health = useMemo(
    () => applyOverdueAndRiskSignals(data?.hiring_health ?? null, { overdueItems, atRiskRoles }),
    [data, overdueItems, atRiskRoles],
  );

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
