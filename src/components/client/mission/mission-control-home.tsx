/**
 * Mission control home (build spec v3, Screen 2). Shown at /client only when
 * the workspace's client experience switch is on.
 *
 * Reads only what today's Overview reads (useOverviewData: loadClientOverview,
 * the roles-needing-details and payment lists, the context) plus
 * getOutreachSpine for the role cards' reply numbers. Nothing is counted a new
 * way. Every feature of today's Overview is still here: the banners first,
 * then the briefing, roles and activity, and everything else in "More".
 */
import { useAuthUserId } from "@/hooks/use-auth-user-id";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, RefreshCw } from "lucide-react";
import { InfoRequestsPanel } from "@/components/client/info-requests";
import { WeeklyUpdateCard } from "@/components/client/weekly-update-card";
import { PaymentGateBanner } from "@/components/client/payment-gate-banner";
import { RoleDetailsNeededBanner } from "@/components/client/role-details-needed-banner";
import { QueryErrorCard } from "@/components/client/query-error";
import { DegradedPanelsBanner, NotCurrentChip } from "@/components/client/degraded-banner";
import { VisibilityNote } from "@/components/client/visibility-note";
import { SlaScorecard } from "@/components/client/sla-scorecard";
import { HiringHealthLine } from "@/components/client/hiring-health-line";
import { DecisionQueue } from "@/components/client/decision-queue";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RoleStatusList } from "@/components/client/overview/role-status-list";
import { SinceLastVisit } from "@/components/client/overview/activity-panels";
import { EmptyWelcome } from "@/components/client/overview/section-primitives";
import { CandidatesReleasedSection } from "@/components/client/overview/candidates-released-section";
import { relTime } from "@/components/client/overview/utils";
import { useOverviewData } from "@/components/client/overview/use-overview-data";
import { getOutreachSpine } from "@/lib/outreach.functions";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { briefingStatusWord, buildRadarBriefing } from "@/lib/client/radar-briefing";
import { roleCardModel, rolesSummary, setupRoleCardModel } from "@/lib/client/mission-role-card";
import { sentForReview } from "@/lib/client/roles-in-setup";
import { PAYMENTS_ENABLED } from "@/config/commerce";
import { formatDateTime } from "@/lib/format/datetime";
import { clientStageLabel } from "@/lib/client-stage-labels";
import { WhileAwayCard, useWhileAway } from "./while-away-card";
import { whileAwayModel, type AwayCandidate, type AwayEvent, type AwayMessage } from "./while-away";
import { ActivityFeed, type ActivityItem } from "./activity-feed";
import { RadarBriefingCard } from "./radar-briefing-card";
import { MissionRoleCard, MissionRoleCardSkeleton } from "./role-card";
import { StatTile } from "./stat-tile";
import { WaitingStrip, WaitingStripSkeleton } from "./waiting-strip";
import { waitingFromKpis } from "@/lib/kpis/waiting-on-you";
import { RadarPageHeaderView } from "./radar-page-header";
import { buildInProps, useFirstBuild, useStagedReveal } from "./build-in";
import {
  BUILD_EXTRA_WAIT_MS,
  combineParts,
  expectedRoleCards,
  skeletonShape,
  latchSkeletonCount,
  overviewShapeKey,
  parseOverviewShape,
  queryPart,
  type ChecklistItem,
} from "./first-build";
import {
  activityLookup,
  describeActivity,
  oneReviewPerScreen,
  roleGridClass,
  waitingStripModel,
  type ActivityLookup,
} from "./overview-model";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/**
 * Pages that no menu or tab reaches today (found in the Phase 1 inventory).
 * Listed under "More" so every client page is one click from home.
 */
export const MORE_PAGES: ReadonlyArray<{ to: string; label: string; hint: string }> = [
  { to: "/client/executive", label: "Insights", hint: "How hiring is going across your roles" },
  { to: "/client/analytics", label: "Analytics", hint: "Conversion from first contact to hire" },
  { to: "/client/outreach", label: "Outreach rules", hint: "Which channels we use and how often" },
];

export function MissionControlHome() {
  const o = useOverviewData();
  const {
    orgId,
    orgSearch,
    data,
    kpis,
    canSubmit,
    roles,
    visibleRoles,
    queue,
    selectedRole,
    readiness,
    overviewPanel,
    gate,
    retryAll,
    isFetching,
    isError,
    refetch,
    bestByRole,
    rolesInSetup,
    allRolesInSetup,
  } = o;

  // A workspace whose only roles are drafts or under review is not a new
  // workspace: it gets its roles and its briefing, never the welcome
  // (QA 18 Dec, finding 1). Today's Overview keeps o.showOnboarding.
  const showOnboarding = o.showOnboarding && allRolesInSetup.length === 0;

  const spineFn = useServerFn(getOutreachSpine);
  const spineQuery = useQuery({
    // Same key as the Outreach page, so both read one cached answer.
    queryKey: ["outreach-spine", orgId],
    queryFn: () => withQueryTimeout(spineFn({ data: { organization_id: orgId! } })),
    enabled: !!orgId,
    retry: false,
  });
  const outreachByRole = useMemo(() => {
    const m = new Map<string, { position_id: string; people_contacted: number; people_replied: number }>();
    for (const r of spineQuery.data?.roles ?? []) m.set(r.position_id, r);
    return m;
  }, [spineQuery.data]);

  const briefing = useMemo(
    () =>
      buildRadarBriefing({
        roles: visibleRoles,
        queue: queue as Any[],
        waitingOnYou: kpis ? Number((kpis as Any).waiting_on_you ?? kpis.awaiting_decision) : null,
        activeRoles: selectedRole ? visibleRoles.length : (kpis?.active_positions ?? null),
        newThisWeek: (data as Any)?.new_this_week ?? null,
        rolesNeedingDetails: o.rolesNeedingDetails,
        pendingPaymentRoles: o.pendingRoles,
        paymentsEnabled: PAYMENTS_ENABLED,
        workspaceHasRoles:
          !showOnboarding &&
          (o.hasSubmittedRole ||
            allRolesInSetup.length > 0 ||
            (kpis?.active_positions ?? 0) > 0 ||
            (kpis?.delivered ?? 0) > 0),
        rolesInSetup,
      }),
    [visibleRoles, queue, kpis, selectedRole, data, o.rolesNeedingDetails, o.pendingRoles, showOnboarding, o.hasSubmittedRole, allRolesInSetup, rolesInSetup],
  );

  // Wave 5 · "While you were away": the previous visit of this user on this
  // workspace (kept in this browser; rules in while-away.ts). Its candidate
  // lines replace the old "N new candidates since your last visit" row and
  // link to the same scoring reveal.
  const userId = useAuthUserId();
  const away = useWhileAway({ userId, orgId, legacyLastSeen: o.lastSeen ?? null });

  const liveCards = useMemo(
    () =>
      visibleRoles
        .slice(0, 6)
        .map((r: Any) =>
          roleCardModel(r, outreachByRole.get(r.position_id) ?? null, bestByRole.get(r.position_id) ?? null),
        ),
    [visibleRoles, outreachByRole, bestByRole],
  );
  // Live roles first; drafts and roles under review fill the rest of the six.
  const cards = useMemo(
    () => [...liveCards, ...rolesInSetup.slice(0, Math.max(0, 6 - liveCards.length)).map(setupRoleCardModel)],
    [liveCards, rolesInSetup],
  );
  const underReviewCount = sentForReview(rolesInSetup).length;
  const draftCount = rolesInSetup.length - underReviewCount;

  // Round 3 (report 18 Dec, item 6): the top candidates waiting on you, as
  // chips under the hero, with the Overview's one waiting figure.
  // Counted once (src/lib/kpis/waiting-on-you.ts): "Review N" is the
  // to-review part, the heading the total. Filtered to one role, the role's
  // own counts, not the workspace's.
  const waitingCounts = useMemo(
    () =>
      selectedRole
        ? waitingFromKpis((visibleRoles as Any[]).find((r) => r.position_id === selectedRole) ?? null)
        : waitingFromKpis(kpis as Any),
    [kpis, visibleRoles, selectedRole],
  );
  const strip = useMemo(
    () =>
      waitingStripModel(
        (o.candidatesQuery.data ?? null) as ClientCandidateDTO[] | null,
        waitingCounts,
        { positionId: selectedRole || null },
      ),
    [o.candidatesQuery.data, waitingCounts, selectedRole],
  );
  // Names for the activity lines, from what this page already loaded.
  const lookup: ActivityLookup = useMemo(
    () =>
      activityLookup((o.candidatesQuery.data ?? []) as ClientCandidateDTO[], [
        ...(roles as Any[]),
        ...(allRolesInSetup as Any[]),
      ]),
    [o.candidatesQuery.data, roles, allRolesInSetup],
  );
  // "LIVE" only while a search runs (round 3).
  const searchLive = visibleRoles.length > 0 || (!selectedRole && (kpis?.active_positions ?? 0) > 0);
  const statusWord = briefingStatusWord(briefing.rule, searchLive);
  const showStrip = !showOnboarding && strip.count > 0;
  // One review button (the strip's) and no sentence the briefing already says.
  const shownCards = useMemo(
    () => oneReviewPerScreen(cards, { stripShown: showStrip, briefingText: [briefing.headline, briefing.support] }),
    [cards, showStrip, briefing.headline, briefing.support],
  );

  // The latest five things that happened, newest first: the same events the
  // Overview's "Since your last visit / Recent activity" panel shows.
  // Nothing this week: the latest events of any age, dated, so a workspace
  // with history never looks dead.
  const earlier: Any[] = ((data as Any)?.earlier_activity as Any[] | undefined) ?? [];
  const feedIsEarlier = o.sinceLastVisit.length === 0 && o.activity.length === 0 && earlier.length > 0;
  const feed: ActivityItem[] = useMemo(() => {
    const source: Any[] = o.sinceLastVisit.length ? o.sinceLastVisit : o.activity.length ? o.activity : earlier;
    return [...source]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5)
      .map((e) => ({ id: String(e.id), at: e.created_at, text: describeActivity(e, lookup) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.sinceLastVisit, o.activity, data, lookup]);

  const loadingFirst = overviewPanel.loading && !data;

  const awayModel = useMemo(
    () =>
      whileAwayModel({
        since: away.since,
        dismissedAt: away.dismissedAt,
        now: Date.now(),
        candidates: (o.candidatesQuery.data ?? []) as AwayCandidate[],
        events: (((data as Any)?.recent_changes as AwayEvent[] | undefined) ?? []),
        messages: (((data as Any)?.recent_messages as AwayMessage[] | undefined) ?? []),
        roleTitles: lookup.roles,
        stageLabel: clientStageLabel,
        stageEntered: (data as Any)?.stage_entered as Record<string, string> | undefined,
      }),
    [away.since, away.dismissedAt, o.candidatesQuery.data, data, lookup],
  );
  // Org-wide, so it steps aside while a role filter narrows the page.
  const showAway = !showOnboarding && !selectedRole && awayModel.state !== "hidden";

  // ── Round 3 · the Overview builds itself (John, 18 Dec) ──────────────────
  // First load of a session: the page is already here at its final shape
  // (skeletons sized like the real pieces), and the sections arrive in order,
  // hero → waiting strip → roles → activity, each when its own data is in.
  // Cached data or a second visit this session: everything shows at once.
  const overviewIn = data !== undefined;
  const { mode, markBuilt } = useFirstBuild(overviewIn);
  const animate = mode === "animate";
  // How the Overview looked last time on this device, so the skeleton
  // reserves the right rows.
  const storedShape = useMemo(() => {
    if (!orgId) return null;
    try {
      const raw = window.localStorage.getItem(overviewShapeKey(orgId));
      return raw ? parseOverviewShape(raw) : null;
    } catch {
      return null;
    }
  }, [orgId]);
  // First visit on this device: size the role skeleton from the Roles list
  // the sidebar already reads (same key, no extra request), when it is in.
  const rolesList = useQuery({ queryKey: ["client-positions", orgId, "all"], enabled: false });
  const rolesFromList = useMemo(
    () => expectedRoleCards(rolesList.data as Array<{ status?: unknown }> | undefined),
    [rolesList.data],
  );
  const shape = useMemo(() => skeletonShape(storedShape, rolesFromList), [storedShape, rolesFromList]);
  // The checklist in the hero: each mark is the real state of the queries
  // that part of the page needs (role cards: overview, role details, reply
  // numbers; activity lines: overview plus candidate names).
  const overviewPart = overviewPanel.isError && !data ? "failed" : queryPart(o.overviewQuery);
  const candidatesPart = queryPart(o.candidatesQuery);
  const spinePart = queryPart(spineQuery);
  const checklist: ChecklistItem[] = [
    { label: "Roles", state: combineParts(overviewPart, queryPart(o.incompleteQuery), spinePart) },
    { label: "Candidates", state: candidatesPart },
    { label: "Activity", state: combineParts(overviewPart, candidatesPart) },
  ];
  // A slow extra (names, reply numbers) never holds a section back for long.
  const [extrasWaitOver, setExtrasWaitOver] = useState(false);
  useEffect(() => {
    if (!overviewIn || extrasWaitOver) return;
    const id = setTimeout(() => setExtrasWaitOver(true), BUILD_EXTRA_WAIT_MS);
    return () => clearTimeout(id);
  }, [overviewIn, extrasWaitOver]);
  // Only the first build waits for them; otherwise sections show as before
  // and fill in their extras in place.
  const candidatesSettled = !animate || candidatesPart !== "loading" || extrasWaitOver;
  const spineSettled = !animate || spinePart !== "loading" || extrasWaitOver;
  const heroLoading =
    loadingFirst ||
    (!showOnboarding && !kpis && !overviewPanel.isError) ||
    // "Let's start your first search" must not flash for a client whose
    // role is waiting on details or payment: wait for that evidence, as
    // today's Overview does (audit #4, M15).
    (!o.submittedRoleEvidenceIn &&
      visibleRoles.length === 0 &&
      rolesInSetup.length === 0 &&
      queue.length === 0 &&
      !overviewPanel.isError);
  const [heroShown, stripShown, awayShown, rolesShown, activityShown] = useStagedReveal(
    [
      !heroLoading,
      !heroLoading && !loadingFirst && (!showStrip || candidatesSettled),
      // While you were away: once its names are in and the last visit is read.
      !loadingFirst && candidatesSettled && (away.resolved || !userId),
      !loadingFirst && spineSettled,
      !loadingFirst && candidatesSettled,
    ],
    mode,
  );
  const allShown = heroShown && stripShown && awayShown && rolesShown && activityShown;
  const expectStrip = overviewIn ? showStrip : shape.strip;
  const expectRoles = overviewIn ? Math.min(cards.length, 6) : shape.roles;
  const expectActivity = Math.max(1, overviewIn ? feed.length : shape.activity);
  // The skeleton's columns never change once drawn (wave 5 verify: the second
  // card widened 341→520px when the Roles list arrived and three
  // placeholders became two). The count may drop; the card width stays.
  const skeletonColsRef = useRef<number | null>(null);
  skeletonColsRef.current = latchSkeletonCount(skeletonColsRef.current, expectRoles, !rolesShown);
  const skeletonCols = skeletonColsRef.current ?? expectRoles;
  useEffect(() => {
    if (!allShown || !overviewIn || !orgId) return;
    markBuilt();
    try {
      window.localStorage.setItem(
        overviewShapeKey(orgId),
        JSON.stringify({ strip: showStrip, roles: Math.min(cards.length, 6), activity: feed.length }),
      );
    } catch {
      /* storage full or blocked: the default shape is fine */
    }
  }, [allShown, overviewIn, orgId, showStrip, cards.length, feed.length, markBuilt]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8" data-mission-home="true">
      {/* One page header (round 3): eyebrow + H1. The Radar line of this page
          is the briefing card right below (its orb is the screen's one orb). */}
      <RadarPageHeaderView
        eyebrow="Overview"
        title="Overview"
        testId="overview-header"
        actions={
          // The hero carries the one main action (spec: one main button);
          // the header keeps only refresh.
          <button
            type="button"
            onClick={o.refreshAll}
            disabled={o.refreshingAll}
            aria-label="Refresh overview"
            className="mc-btn mc-btn--secondary"
          >
            <RefreshCw className={`h-4 w-4 ${o.refreshingAll ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        }
      />

      {/* Existing banners first, unchanged in behaviour (spec section 5, 2). */}
      <DegradedPanelsBanner retrying={readiness.retrying} panels={readiness.signals} />

      {selectedRole && !showOnboarding && (
        <div className="mc-card flex flex-wrap items-center gap-2 px-3 py-2 text-sm" role="status">
          {o.filterIsStale ? (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 taas-fg-warning" aria-hidden />
              <span className="flex-1">
                Filtered to a role that is no longer on this workspace, so everything below is empty
                for that reason, not because nothing needs you.
              </span>
            </>
          ) : (
            <span className="flex-1">
              Showing <b>{o.selectedRoleTitle}</b> only. Everything on this page counts this role alone.
            </span>
          )}
          <button type="button" className="mc-btn mc-btn--secondary" onClick={o.clearRoleFilter}>
            Show all roles
          </button>
        </div>
      )}

      {overviewPanel.isError && (
        <QueryErrorCard
          title={gate.noWorkspace ? "No workspace is attached to this account" : "We couldn't load your overview"}
          error={overviewPanel.error}
          onRetry={retryAll}
          retrying={isFetching || gate.retrying}
        />
      )}

      {isError && data && (
        <div className="flex items-center gap-3 rounded-lg border taas-bd-warning taas-bg-warning-soft px-4 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 taas-fg-warning" aria-hidden />
          <span className="flex-1">Overview could not be refreshed. Showing the latest confirmed information.</span>
          <button type="button" onClick={() => refetch()} className="font-medium text-primary hover:underline">
            Retry
          </button>
        </div>
      )}

      {PAYMENTS_ENABLED && o.pendingRoles.length > 0 && (
        <div className="space-y-3">
          {o.pendingRoles.map((r) => (
            <PaymentGateBanner
              key={r.positionId}
              positionId={r.positionId}
              positionTitle={r.title}
              paymentStatus={r.paymentStatus}
            />
          ))}
        </div>
      )}

      {/* Nothing while it loads: its placeholder vanished a moment later on
          most workspaces and the page jumped up (wave 5, CLS). */}
      <InfoRequestsPanel orgId={orgId} onAnswered={() => refetch()} quietWhileLoading />

      {o.blockedSummary && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border taas-bd-danger taas-bg-danger-soft px-4 py-3 text-sm font-medium"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 taas-fg-danger" aria-hidden="true" />
            <span>{o.blockedSummary.label}</span>
          </div>
          <Link to={o.blockedSummary.href} className="mc-btn mc-btn--secondary">
            Resolve
          </Link>
        </div>
      )}

      {/* Deep Search Radar briefing. Nothing is claimed before the data is in:
          until then the card holds its shape and shows the build checklist. */}
      {heroShown && overviewPanel.isError && !data ? null : (
        <RadarBriefingCard
          briefing={briefing}
          canCreateRoles={canSubmit}
          statusWord={statusWord}
          // The strip below carries the one "Review N" button.
          hidePrimary={showStrip && (briefing.rule === 1 || briefing.rule === 2)}
          loading={!heroShown}
          checklist={checklist}
          animate={animate}
        />
      )}

      {stripShown ? (
        showStrip && !loadingFirst ? (
          <WaitingStrip model={strip} positionId={selectedRole || null} animate={animate} />
        ) : null
      ) : expectStrip && !showOnboarding ? (
        <WaitingStripSkeleton chips={overviewIn ? Math.max(1, strip.people.length || 3) : 3} />
      ) : null}

      {/* Optional polish sits under the hero as one slim row, so the hero and
          the shortlist stay on the first screen (report 18 Dec). */}
      <RoleDetailsNeededBanner
        roles={o.rolesNeedingDetails}
        sourcingLive={(kpis?.active_positions ?? 0) > 0}
        slim
      />

      {/* While you were away: what changed since this user's last visit,
          each line linking to the exact place. Screen 7 (the scoring reveal)
          is reached from its new-candidate lines. */}
      {awayShown && showAway && !loadingFirst ? (
        <WhileAwayCard
          model={awayModel}
          onDismiss={away.dismiss}
          animate={animate}
          revealSince={away.since}
        />
      ) : null}

      {/* Your roles */}
      {!showOnboarding && (rolesShown ? cards.length > 0 : expectRoles > 0) && (
        <section aria-labelledby="mission-roles-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="mission-roles-heading" className="text-lg font-semibold">
              Your roles
            </h2>
            <span className="flex items-baseline gap-3 text-sm" style={{ color: "var(--mc-muted)" }}>
              {rolesShown
                ? rolesSummary(liveCards.length, selectedRole ? null : (kpis?.active_positions ?? null), {
                    underReview: underReviewCount,
                    drafts: draftCount,
                  })
                : null}
              <Link to="/client/positions" className="font-medium" style={{ color: "var(--mc-link)" }}>
                See all roles
              </Link>
            </span>
          </div>
          {!rolesShown ? (
            <div className={roleGridClass(skeletonCols)} aria-busy="true" aria-label="Loading your roles">
              {Array.from({ length: expectRoles }, (_, i) => (
                <MissionRoleCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <ul className={roleGridClass(cards.length)} data-mc-role-count={cards.length}>
              {shownCards.map((m, i) => (
                <li key={m.positionId} {...buildInProps(animate, i)}>
                  <MissionRoleCard model={m} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!showOnboarding &&
        (activityShown ? (
          !loadingFirst && (
            <ActivityFeed
              items={feed}
              dated={feedIsEarlier}
              title={feedIsEarlier ? "Latest from Deep Search Radar" : "What Deep Search Radar is doing right now"}
              animate={animate}
            />
          )
        ) : (
          <ActivityFeed items={[]} loadingRows={expectActivity} />
        ))}

      {/* Everything else today's Overview offers, restyled, nothing removed. */}
      <Collapsible className="space-y-6">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="group mc-card flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <span className="text-sm font-semibold">More</span>
            <span className="flex items-center gap-1 text-xs" style={{ color: "var(--mc-muted)" }}>
              Decisions, our commitments, role filters, history and other pages
              <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </span>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-6">
          {showOnboarding ? <EmptyWelcome canSubmit={canSubmit} /> : null}

          {!showOnboarding && (
            <>
              {/* Today's three workspace numbers, same sources. Org-wide, so
                  they step aside while a role filter narrows the page. */}
              {!selectedRole && kpis && (
                <section aria-label="Workspace numbers" className="grid grid-cols-3 gap-3">
                  <StatTile label="Open roles" value={kpis.active_positions} />
                  <StatTile
                    label="Waiting on you"
                    value={Number((kpis as Any).waiting_on_you ?? kpis.awaiting_decision)}
                  />
                  <StatTile label="Hires this year" value={(kpis as Any).hires_ytd ?? 0} />
                </section>
              )}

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

              <HiringHealthLine
                notCurrent={o.pipelineNotCurrent}
                notCurrentReason={readiness.reasonFor("Hiring overview")}
                health={o.health}
                activitySummary={(data as Any)?.activity_summary}
                loading={overviewPanel.loading}
                isError={overviewPanel.isError}
                onRetry={retryAll}
                canSubmit={canSubmit}
                org={orgSearch ?? null}
              />

              <SlaScorecard orgId={orgId} positionId={selectedRole || undefined} />

              <div className="flex items-center gap-3 pt-2">
                <span className="mc-eyebrow">Where your roles are</span>
                {o.pipelineNotCurrent && <NotCurrentChip reason={readiness.reasonFor("Hiring overview")} />}
                <span className="h-px flex-1" style={{ background: "var(--mc-border)" }} />
                {(roles.length > 1 || selectedRole) && (
                  <select
                    aria-label="Filter by role"
                    value={selectedRole}
                    onChange={(e) =>
                      o.navigate({
                        search: ((prev: Any) => ({ ...prev, role: e.target.value || undefined })) as never,
                      })
                    }
                    className="mc-input min-h-11 px-2 text-sm"
                  >
                    <option value="">All roles ({roles.length})</option>
                    {roles.map((r: Any) => (
                      <option key={r.position_id} value={r.position_id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <RoleStatusList
                roles={visibleRoles}
                loading={overviewPanel.loading}
                isError={overviewPanel.isError}
                filtered={Boolean(selectedRole)}
              />

              <CandidatesReleasedSection
                orgSearch={orgSearch ?? null}
                selectedRole={selectedRole}
                data={data}
                isFetching={overviewPanel.loading}
                isError={overviewPanel.isError}
                error={overviewPanel.error ?? o.error}
                refetch={retryAll}
                latest={o.latest}
              />

              <section className="grid gap-4 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <SinceLastVisit
                    events={o.sinceLastVisit}
                    fallback={o.activity}
                    lastSeen={o.lastSeen}
                    loading={overviewPanel.loading}
                    weekActivity={(data as Any)?.week_activity ?? null}
                  />
                </div>
                <div className="lg:col-span-2">{orgId && <WeeklyUpdateCard orgId={orgId} />}</div>
              </section>
            </>
          )}

          <nav aria-label="More pages" className="mc-card p-4 sm:p-5">
            <h2 className="text-sm font-semibold">More pages</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MORE_PAGES.map((p) => (
                <li key={p.to}>
                  <Link
                    to={p.to as never}
                    className="flex min-h-11 flex-col justify-center rounded-xl border px-3 py-2"
                    style={{ borderColor: "var(--mc-border)" }}
                  >
                    <span className="text-sm font-medium" style={{ color: "var(--mc-link)" }}>
                      {p.label}
                    </span>
                    <span className="text-xs" style={{ color: "var(--mc-muted)" }}>
                      {p.hint}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <VisibilityNote />

          {o.dataUpdatedAt ? (
            <p className="pt-2 text-xs" style={{ color: "var(--mc-muted)" }}>
              Read {relTime(new Date(o.dataUpdatedAt).toISOString())} ·{" "}
              {formatDateTime(new Date(o.dataUpdatedAt).toISOString())}
              {data?.last_updated ? ` · newest activity ${formatDateTime(data.last_updated)}` : ""}
            </p>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
