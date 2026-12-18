/**
 * Everything the client Overview reads, in one place.
 *
 * Moved verbatim out of src/routes/_authenticated/client.index.tsx (Phase 2 of
 * the client experience build), so today's Overview (CurrentOverview) and the
 * mission control home read the very same queries, filters and derived
 * values. Two screens disagreeing is the bug this project has had most; one
 * hook makes it impossible here. Change behaviour here only on purpose: both
 * versions follow.
 */
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { getClientContext } from "@/lib/client-context.functions";
import { loadClientOverview } from "@/lib/client-overview.functions";
import { listPendingPaymentRoles } from "@/lib/pending-payment-roles.functions";
import { listRolesNeedingDetails } from "@/lib/position-readiness.functions";
import { panelReadiness, panelSignal } from "@/lib/panel-readiness";
import { orgGate, panelState, useStuckAfter } from "@/lib/client/panel-gate";
import { allCandidatesInitial } from "@/lib/client/shared-query-cache";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { bestScoreByRole } from "@/components/client/overview/role-cards";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { applyOverdueAndRiskSignals } from "@/lib/client-hiring-health";
import type { QueueRow } from "@/lib/client-decision-queue";
import { PAYMENTS_ENABLED } from "@/config/commerce";
import { sentForReview, type SetupRole } from "@/lib/client/roles-in-setup";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

export function useOverviewData() {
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
    // The Candidates page asks the same question under its own key: open with
    // its answer when there is one (refreshed in place when old).
    ...allCandidatesInitial(qc, orgId),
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
  // Drafts and roles under review are not in whats_next (live roles only), so
  // a client whose one role was sent for review was also greeted as a brand
  // new workspace (QA 18 Dec, finding 1). A role sent to us counts as
  // submitted here; a draft does not, so today's Overview keeps its welcome
  // for a workspace that has only an unsent draft.
  const allRolesInSetup: SetupRole[] = useMemo(
    () => ((data as Any)?.roles_in_setup ?? []) as SetupRole[],
    [data],
  );
  const rolesInSetup = useMemo(
    () => (selectedRole ? allRolesInSetup.filter((r) => r.position_id === selectedRole) : allRolesInSetup),
    [allRolesInSetup, selectedRole],
  );
  const hasSubmittedRole =
    pendingRoles.length > 0 ||
    rolesNeedingDetails.length > 0 ||
    visibleRoles.length > 0 ||
    sentForReview(allRolesInSetup).length > 0;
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

  return {
    ctxQuery,
    orgId,
    role,
    canSubmit,
    overviewQuery,
    data,
    refetch,
    isFetching,
    isError,
    error,
    dataUpdatedAt,
    candidatesQuery,
    bestByRole,
    pendingRolesQuery,
    pendingRoles,
    incompleteQuery,
    rolesNeedingDetails,
    gate,
    overviewPanel,
    retryAll,
    refreshingAll,
    refreshAll,
    readiness,
    pipelineNotCurrent,
    kpis,
    blockedSummary,
    roles,
    activity,
    selectedRole,
    selectedRoleTitle,
    filterIsStale,
    clearRoleFilter,
    visibleRoles,
    latest,
    queue,
    lastSeen,
    sinceLastVisit,
    allRolesInSetup,
    rolesInSetup,
    hasSubmittedRole,
    submittedRoleEvidenceIn,
    showOnboarding,
    overdueItems,
    atRiskRoles,
    health,
    navigate,
    orgSearch,
  };
}

export type OverviewData = ReturnType<typeof useOverviewData>;
