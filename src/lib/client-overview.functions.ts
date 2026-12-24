// Client overview read (health, queue, milestones, KPIs).
// Thin server-function wrapper: helpers live in client-shared.server.ts.
import { createServerFn } from "@tanstack/react-start";

/** Rows the overview queue renders. The rest are counted and reported. */
const QUEUE_DISPLAY_LIMIT = 10;
import { POSITION_STATUSES_HIRING } from "@/lib/vocabulary";
import { excludeTestRecords } from "@/lib/client/test-record-filter";
import { ROLE_SETUP_STATUSES, toSetupRoles } from "@/lib/client/roles-in-setup";
import { hiresYearToDate } from "@/lib/hires/confirmed";
import { waitingForRole, waitingOnYou } from "@/lib/client/waiting-on-you";
import { countWaiting, waitingKpiFields } from "@/lib/kpis/waiting-on-you";
import { CLIENT_RELEVANT_ACTIONS } from "@/lib/client-activity-actions";
import { briefField } from "@/lib/position-info-requests";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { CLIENT_PERMISSIONS, type ClientPermission } from "@/lib/authz";
import { computeRoleLaunchState } from "@/lib/role-launch.server";
import { DECLINE_REASONS } from "@/lib/client-decision-reasons";
import { DEAL_BREAKER_REASON_CODES, normalizeDealBreakers } from "@/lib/client-deal-breakers";

import {
  CLIENT_CANDIDATE_SELECT,
  loadKpiRows,
  loadRoleStageDates,
  computeKpis,
  loadClientEvidenceItems,
  toClientCandidateDTO,
  TOP_FIT_LABELS,
  isAwaitingClientDecision,
  type MatchStage,
  type KpiRow,
} from "@/lib/client-kpi.server";
import {
  buildPipelineStatusLine,
  buildPipelineActionLabel,
  type PipelineStatusInput,
} from "@/lib/client-pipeline-language";
import { computeRoleProgress } from "@/lib/client-role-progress";
import { countLanes } from "@/lib/client-pipeline-lane";
import { PROCESSING_STATES_BLOCKED, PROCESSING_STATES_IN_PROGRESS } from "@/lib/vocabulary";
import { computeClientRoleStatus } from "@/lib/client-role-status";
import { computeRoleRisk } from "@/lib/client-role-risk";
import { computeHiringHealth } from "@/lib/client-hiring-health";
import { loadClientOpenItems, type BlockedRole } from "@/lib/client/open-items.server";
import { dueLabel as openItemDueLabel } from "@/lib/client/open-items";
import { buildQueue, type QueueItem, type QueueKind } from "@/lib/client-decision-queue";
import { buildOfferRow } from "@/lib/client-offer-holder";
import { computeNextMilestone } from "@/lib/client-next-milestone";
import { buildRoleTimeline } from "@/lib/client-role-timeline";
import { assertWorkspaceAccess, readWorkspaceAccess } from "@/lib/authz/workspace-access";
import { hydrateClientCandidateProfiles } from "@/lib/client-candidate-hydrate.server";
import {
  advanceGateError,
  stageNeedsAgreedBrief,
  evaluateAdvanceGate,
} from "@/lib/client/advance-gate";
import { assessFreshness, type Freshness } from "@/lib/scoring/score-freshness";

import {
  type AnyRow,
  type ClientRole,
  type CandidateFilter,
  type ClientActionKey,
  traceId,
  resolveContext,
  HEX_COLOR,
  brandingSchema,
  pipelineLanguageInput,
  nextMilestoneFor,
  STAGE_GRAPH,
  assertNotSupportViewReadOnly,
  assertEditor,
  loadMatch,
  writeAudit,
  UNDO_WINDOW_MS,
  ACTION_TO_STAGE,
  CLIENT_ACTION_KEYS,
  REASON_REQUIRED,
  CLIENT_DECLINE_CODES,
  assertOrgAdmin,
  clientMemberRoleZ,
  notifPrefsShape,
  companyProfileZ,
  notifPrefsZ,
  timezoneZ,
  confirmBlueprintSchema,
} from "@/lib/client-shared.server";

export const loadClientOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) => z.object({ orgId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    // Round 3 speed pass: the access check no longer holds up the first round
    // of reads; it goes out with them and the whole load fails if it fails.
    // Nothing here writes, and nothing is returned before the check passes.
    const accessCheck = assertWorkspaceAccess(context.supabase, context.userId, data.orgId);
    // A failure is reported through the Promise.all below; this only stops the
    // runtime from flagging it as unhandled while the modules are loading.
    accessCheck.catch(() => undefined);
    const s = context.supabase as AnyRow;

    // Every read below depends only on (supabase, orgId) — they ran as a
    // serial await chain, and this single server function was the measured
    // bulk of the client overview's 7.9s first paint (audit X-02). Modules
    // load together, then the reads fan out in ONE round of round-trips.
    // Only genuinely dependent reads (scorecards ← interviews, stage dates ←
    // positions, profile hydration ← matches) stay sequential.
    const [
      { getInterviewsAwaitingFeedback },
      { readSeatsForOrg },
      { loadClientWeekActivity },
      { countOpenRolesForOrg },
      { countOpenOffers },
      { loadConfirmedHires },
      { supabaseAdmin: auditDb },
    ] = await Promise.all([
      import("./client/interviews-awaiting-feedback.server"),
      import("@/lib/kpis/seats.server"),
      import("./client/week-activity.server"),
      import("@/lib/kpis/open-roles.server"),
      import("@/lib/kpis/candidates-in-play.server"),
      import("@/lib/kpis/confirmed-hires.server"),
      import("@/integrations/supabase/client.server"),
    ]);

    const kpiRowsPromise = loadKpiRows(s, data.orgId);
    const [
      interviewsAwaitingFeedback,
      openItemsResponse,
      rows,
      { activeMembers },
      weekActivity,
      interviewsRes,
      positionsQueryRes,
      activePositions,
      openOffers,
      inReviewRes,
      blockedRes,
      orgRowRes,
      confirmedHires,
      latestMatchesRes,
      recentMessagesRes,
      setupRolesRes,
    ] = await Promise.all([
      getInterviewsAwaitingFeedback(context.supabase, data.orgId),
      // 1. Unified open items and blocked roles.
      // Open items reuse the KPI rows read here, and access was checked above.
      loadClientOpenItems(context.supabase, context.userId, data.orgId, {
        kpiRows: kpiRowsPromise,
        accessChecked: true,
      }),
      kpiRowsPromise,
      // Seats come from the one reader, so Overview, Account, Team & roles
      // and the staff account summary print the same figure.
      readSeatsForOrg(context.supabase, data.orgId),
      // "This week" counts from the shared selector the weekly card reads.
      loadClientWeekActivity(context.supabase, data.orgId),
      s
        .from("interviews")
        .select("id, candidate_match_id, position_id, completed_at, status")
        .eq("organization_id", data.orgId)
        .eq("status", "completed")
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: true })
        .limit(100),
      excludeTestRecords(
        context.supabase
          .from("positions")
          .select(
            "id, title, status, updated_at, created_at, organization_id, organizations(name), openings",
          )
          .eq("organization_id", data.orgId)
          // Active work only: a closed or on-hold role must leave every count
          // and the decision queue in the same refresh.
          .in("status", POSITION_STATUSES_HIRING),
      ).order("updated_at", { ascending: false }),
      // Open roles: the one reader decides the number.
      countOpenRolesForOrg(context.supabase, data.orgId),
      countOpenOffers(context.supabase, data.orgId),
      // Applications TaaSFlow is working on that the client cannot see yet.
      // Without this, eight applications could arrive in 36 hours while the
      // overview said "Nothing needs you today", Roles said screening was
      // "Upcoming" and Candidates said the search had failed (audit C-07).
      context.supabase
        .from("candidate_matches")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", data.orgId)
        // Hidden, not archived: an archived match is finished business, and
        // counting it kept telling the client work was under way for weeks.
        .eq("client_visibility", "hidden")
        // Derived from the pinned domain, not hand-listed. The literal array
        // here omitted ocr_required, so a candidate blocked on an unreadable
        // CV was counted in no bucket the client could see — not visible, not
        // in review, nowhere (audit 1 Sep, F2). Excluded by omission rather
        // than by decision, which is the failure client-pipeline-lane.ts
        // already guards against on the stage axis.
        // "scored" belongs here ONLY while admin review is still pending:
        // assessment is finished but the candidate is still with us awaiting
        // approval/release. A scored match already rejected by us is not in
        // review and must not be counted (same pairing as the admin
        // awaiting-review readers). "failed" is excluded outright.
        .or(
          `processing_state.in.(${PROCESSING_STATES_IN_PROGRESS.join(",")}),` +
            `and(processing_state.eq.scored,admin_status.eq.pending)`,
        ),

      // Blocked on something a person must clear before assessment can go on.
      // Counted separately so the client is told the work exists rather than
      // being shown silence.
      context.supabase
        .from("candidate_matches")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", data.orgId)
        .neq("client_visibility", "visible")
        .in("processing_state", PROCESSING_STATES_BLOCKED),
      // The organisation's own name, so the header greets a client by name
      // even before their first role goes live (audit #4, M15).
      context.supabase.from("organizations").select("name").eq("id", data.orgId).maybeSingle(),
      // Same reader and rule as Insights' "Hires · YTD" (dashboard v2, D6).
      loadConfirmedHires(context.supabase, data.orgId),
      // Latest delivered candidates (top 4 — kept concise).
      excludeTestRecords(
        context.supabase
          .from("candidate_matches")
          .select(
            `id, stage, delivered_at, position_id, candidate_profile_id, intro_video_url, processing_state,
             candidate_profiles(id, full_name, headline, location, availability, years_experience, summary),
             positions(id, title),
             score_runs:approved_score_run_id (score, final_score, fit_label, fit_band, explanation, result, requirement_coverage, evidence, completed_at, engine_version, input_hash)`,
          )
          .eq("organization_id", data.orgId)
          .eq("client_visibility", "visible"),
      )
        .order("delivered_at", { ascending: false })
        .limit(4),
      // Recent messages (last 3). Attributed to the real sender: labelling a
      // client's own message "TaaSFlow" made the panel read as if we wrote it.
      context.supabase
        .from("messages")
        .select("id, body, created_at, sender_user_id, thread_id, conversation_id")
        .eq("thread_id", data.orgId)
        .order("created_at", { ascending: false })
        .limit(3),
      // Roles on the workspace that are not live yet: drafts and briefs sent
      // for review. whats_next holds live roles only, so without these a
      // client whose one role was under review read "Let's start your first
      // search." (QA 18 Dec, finding 1). Counted nowhere: shown only.
      excludeTestRecords(
        context.supabase
          .from("positions")
          .select("id, title, status, updated_at")
          .eq("organization_id", data.orgId)
          .in("status", [...ROLE_SETUP_STATUSES]),
      )
        .order("updated_at", { ascending: false })
        .limit(12),
      // Last on purpose: rejects the whole batch when the caller has no access.
      accessCheck,
    ]);

    // Second and last round: reads that need a result from the first one.
    // Each used to be its own await, one after another; together they were
    // most of the Overview's 6-11 s load (audit 14 Dec, H2).
    const completedInterviews = ((interviewsRes as AnyRow).data as AnyRow[]) ?? [];
    const { data: positions, error: positionsError } = positionsQueryRes as AnyRow;
    const activePositionsList = (positions as AnyRow[]) ?? [];
    const allPositionIds = activePositionsList.map((p) => p.id as string);
    const overviewPositionIds = activePositionsList.slice(0, 6).map((p) => p.id as string);
    const latestMatches = (latestMatchesRes as AnyRow).data as AnyRow[] | null;
    const [
      scorecardsRes,
      healthCommitmentRes,
      overviewStageDates,
      eventsRes,
      hydratedLatest,
      earlierActivityRes,
    ] = await Promise.all([
        completedInterviews.length > 0
          ? s
              .from("interview_scorecards")
              .select("interview_id")
              .in(
                "interview_id",
                completedInterviews.map((i) => i.id),
              )
          : Promise.resolve({ data: [] as AnyRow[] }),
        allPositionIds.length
          ? context.supabase
              .from("position_commitments")
              .select("position_id, first_shortlist_days, baseline_at")
              .eq("organization_id", data.orgId)
              .in("position_id", allPositionIds)
          : Promise.resolve({ data: [] as AnyRow[], error: null }),
        overviewPositionIds.length
          ? loadRoleStageDates(context.supabase, data.orgId, overviewPositionIds)
          : Promise.resolve(new Map()),
        // "What changed" — client-relevant events only, same window as the
        // "This week" tiles so list and counts cannot disagree. audit_events is
        // staff-only under RLS; read whitelisted actions with the admin client,
        // still scoped to this organization.
        (auditDb as AnyRow)
          .from("audit_events")
          .select("id, action, entity_type, entity_id, created_at")
          .eq("organization_id", data.orgId)
          .in("action", [...CLIENT_RELEVANT_ACTIONS])
          .gte("created_at", weekActivity.windowStart)
          .lte("created_at", weekActivity.windowEnd)
          .order("created_at", { ascending: false })
          .limit(6),
        hydrateClientCandidateProfiles(latestMatches as AnyRow[]),
        // The latest few client-relevant events of any age, used only when
        // nothing happened this week (below). Read in this round rather than
        // after it (round 3 speed pass: most workspaces have a quiet week, so
        // it was one more round trip on almost every load).
        // The same read also feeds "While you were away" (recent_changes), so
        // it takes the latest 20 and who made each change; the dated feed
        // still shows only the first 5.
        (auditDb as AnyRow)
          .from("audit_events")
          .select("id, action, entity_type, entity_id, created_at, actor_user_id")
          .eq("organization_id", data.orgId)
          .in("action", [...CLIENT_RELEVANT_ACTIONS])
          .order("created_at", { ascending: false })
          .limit(20)
          .then(
            (res: AnyRow) => res,
            () => ({ data: [] as AnyRow[] }),
          ),
      ]);

    const scoredInterviewIds = new Set<string>();
    for (const c of ((scorecardsRes as AnyRow).data as AnyRow[]) ?? []) {
      scoredInterviewIds.add(c.interview_id as string);
    }

    const orgRow = (orgRowRes as AnyRow).data;
    const orgName = ((orgRow as AnyRow)?.name as string | null) || null;

    // Reconciliation (B4/B3): ensure KPI counts use the same positions we just loaded.
    // Hires come from computeKpis, which reads the confirmed offer records.
    // "Waiting on you" — one list, read by the tile, the queue and every role
    // chip (client/waiting-on-you.ts).
    const waitingItems = waitingOnYou(
      rows,
      interviewsAwaitingFeedback.map((iv) => ({
        candidate_match_id: iv.candidate_match_id,
        position_id: iv.position_id,
        candidate_name: iv.candidate_name,
        happened_at: iv.happened_at,
      })),
      Date.now(),
    );

    const kpis = {
      ...computeKpis(rows, activePositions),
      // Awaiting a decision comes from the one predicate in computeKpis
      // (`isAwaitingClientDecision`). Counting the open-items strip instead —
      // which is capped and filtered for display — is how this card read 0
      // while the Roles list, the board column and the admin backlog read 10.
      // Open offers come from their one reader, never from the length of a
      // queue list on this page.
      offers: openOffers,
      missing_feedback: waitingItems.filter((i) => i.kind === "feedback").length,
      // waiting_on_you (total) + its two parts, from the one counter in
      // src/lib/kpis/waiting-on-you.ts. "Review N" buttons read the to-review
      // part, never the total (live finding, Northwind Talent, 24 Dec).
      ...waitingKpiFields(countWaiting(waitingItems)),
      in_review_by_taasflow: ((inReviewRes as AnyRow)?.count as number | null) ?? 0,
      blocked_by_taasflow: ((blockedRes as AnyRow)?.count as number | null) ?? 0,
      // Same reader and rule as Insights' "Hires · YTD" (dashboard v2, D6).
      hires_ytd: hiresYearToDate(confirmedHires),
    };

    // Summary of activity for the header
    // P-02: Removed "roles filled" count to avoid confusion with "open roles".
    const activity_summary = null;

    const blocksCount = openItemsResponse.blockedRoles.length;
    const firstBlock = openItemsResponse.blockedRoles[0];
    const blocked_summary =
      blocksCount > 0
        ? {
            count: blocksCount,
            label: `${blocksCount} block${blocksCount === 1 ? "" : "s"} · ${firstBlock.reason} for ${firstBlock.title}`,
            href: firstBlock.href,
          }
        : null;

    // ── Hiring health line ──────────────────────────────────────────────────
    // One judgement plus three figures. Every input is a recorded date or a
    // stored commitment; nothing is projected. If any input fails to load we
    // return null so the client shows an error state rather than "on track".
    const { data: healthCommitmentRows, error: healthCommitmentError } =
      healthCommitmentRes as AnyRow;

    const nowMs = Date.now();
    const deliveredPositionIds = new Set(
      rows.filter((r) => r.delivered_at != null).map((r) => r.position_id),
    );
    const promisedByPosition = new Map<string, number>();
    for (const c of (healthCommitmentRows as AnyRow[]) ?? []) {
      if (!c.baseline_at || c.first_shortlist_days == null) continue;
      promisedByPosition.set(
        c.position_id as string,
        new Date(c.baseline_at as string).getTime() + Number(c.first_shortlist_days) * 86_400_000,
      );
    }
    const rolesWithoutShortlist = allPositionIds.filter((id) => !deliveredPositionIds.has(id));
    const hiring_health =
      positionsError || healthCommitmentError
        ? null
        : computeHiringHealth({
            openRoles: activePositions,
            awaitingDecision: kpis.awaiting_decision,
            feedbackDue: kpis.missing_feedback,
            rolesWithoutShortlist: rolesWithoutShortlist.length,
            overdueDecisions: rows.filter(
              (r) =>
                r.stage === "delivered" &&
                r.client_decision_due_at != null &&
                new Date(r.client_decision_due_at).getTime() < nowMs,
            ).length,
            behindScheduleRoles: rolesWithoutShortlist.filter((id) => {
              const promised = promisedByPosition.get(id);
              return promised != null && promised < nowMs;
            }).length,
            blocks: blocksCount,
          });

    // "What's new" — matches delivered in the past 7 days.
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const new_this_week = rows.filter(
      (r) => r.delivered_at != null && new Date(r.delivered_at).getTime() >= sevenDaysAgo,
    ).length;

    // ── Detail Accordion ────────────────────────────────────────────────────
    // Internal system instrumentation (System status, agent controls, activity)
    // removed from the client surface to keep it focused on talent operations.

    // "What happens next" — per-position next milestone, only active positions.
    const rowsByPosition = new Map<string, KpiRow[]>();
    for (const r of rows) {
      if (!rowsByPosition.has(r.position_id)) rowsByPosition.set(r.position_id, []);
      rowsByPosition.get(r.position_id)!.push(r);
    }

    // Real stage dates + our own promises — the only inputs to plain-language
    // status and the "at risk" signal. Nothing is inferred or projected.
    // The overview roles are a subset of the health read above: no second query.
    const overviewIdSet = new Set(overviewPositionIds);
    const commitmentRows = ((healthCommitmentRows as AnyRow[]) ?? []).filter((c) =>
      overviewIdSet.has(c.position_id as string),
    );
    const commitmentByPosition = new Map<string, AnyRow>(
      ((commitmentRows as AnyRow[]) ?? []).map((c) => [c.position_id as string, c]),
    );

    const maxIso = (values: Array<string | null | undefined>) =>
      values
        .filter((v): v is string => Boolean(v))
        .sort()
        .at(-1) ?? null;
    const minIso = (values: Array<string | null | undefined>) =>
      values.filter((v): v is string => Boolean(v)).sort()[0] ?? null;

    const whats_next = activePositionsList.slice(0, 6).map((p) => {
      const posRows = rowsByPosition.get(p.id) ?? [];
      let next = "Awaiting first candidates";
      if (posRows.some((r) => r.stage === "offer")) next = "Offer response";
      else if (posRows.some((r) => r.stage === "interview_process")) next = "Interview outcome";
      else if (posRows.some((r) => r.stage === "shortlisted")) next = "Move to interview stage";
      else if (posRows.some((r) => r.stage === "delivered")) next = "Review new candidates";

      const dates = overviewStageDates.get(p.id as string) ?? {
        sourcing: null,
        screening: null,
        shortlist: null,
        offer: null,
      };
      const progress = computeRoleProgress({
        status: p.status as string,
        briefedAt: (p.created_at as string | null) ?? null,
        sourcingStartedAt: dates.sourcing,
        screeningStartedAt: dates.screening,
        shortlistStartedAt: dates.shortlist,
        offerStartedAt: dates.offer,
      });

      const awaiting = posRows.filter(isAwaitingClientDecision);
      const commitment = commitmentByPosition.get(p.id as string);
      const promisedShortlistBy =
        commitment?.baseline_at && commitment?.first_shortlist_days != null
          ? new Date(
              new Date(commitment.baseline_at as string).getTime() +
                Number(commitment.first_shortlist_days) * 86_400_000,
            ).toISOString()
          : null;

      // A shortlist cannot come before the search went live. Demo and imported
      // records can carry one (31 Jul beside "live since 12 Aug", "17 days
      // early"), so it reads as delivered on launch day, the same rule the
      // commitments table applies (sla-report dayMetric; audit 14 Dec, M9).
      const launchedAt = (commitment?.baseline_at as string | null) ?? dates.sourcing ?? null;
      const shortlistOnLaunch = !!dates.shortlist && !!launchedAt && dates.shortlist < launchedAt;
      const shortlistAt = shortlistOnLaunch ? launchedAt : dates.shortlist;

      const lastMovementAt = maxIso([
        p.updated_at as string | null,
        ...posRows.map((r) => r.stage_entered_at),
        ...posRows.map((r) => r.delivered_at),
        dates.offer,
        dates.shortlist,
        dates.screening,
        dates.sourcing,
      ]);

      const risk = computeRoleRisk({
        status: p.status as string,
        lastMovementAt,
        awaitingDecision: awaiting.length,
        oldestAwaitingDecisionAt: minIso(awaiting.map((r) => r.delivered_at ?? r.stage_entered_at)),

        promisedShortlistBy,
        shortlistDeliveredAt: shortlistAt,
      });

      return {
        position_id: p.id as string,
        title: p.title as string,
        status: p.status as string,
        next,
        delivered_pending: awaiting.length,
        // waiting_on_you and its two parts (to review, feedback).
        ...waitingKpiFields(countWaiting(waitingForRole(waitingItems, p.id as string))),
        // Plain-language stage, when it started, and how long it has been there.
        stage_label: progress.currentLabel,
        // The slim bar on the role card reuses the role page's tracker state.
        stage_index: progress.currentIndex,
        stage_count: progress.steps.length,
        stage_inactive: !!progress.inactive,
        stage_hint: progress.steps[progress.currentIndex]?.hint ?? "",
        stage_entered_at: progress.currentEnteredAt,
        days_in_stage: progress.daysInCurrentStage,
        stage_caption: progress.caption,
        client_status: computeClientRoleStatus({
          status: p.status as string,
          // Canonical lane counts — identical to the Roles list and role page.
          hires: posRows.filter((r) => r.hire_confirmed).length,
          offers: countLanes(posRows).counts.offer,
          interviewing: countLanes(posRows).counts.interview_process,
          shortlisted: countLanes(posRows).counts.shortlisted,
          delivered: awaiting.length,
        }),
        last_movement_at: lastMovementAt,
        promised_shortlist_by: promisedShortlistBy,
        shortlist_delivered_at: shortlistAt,
        shortlist_on_launch: shortlistOnLaunch,
        // "At risk" means a problem on our side (a missed promise, a stalled
        // role). A candidate waiting on the client is not that: it is already
        // an overdue item in "What needs you", so it is shown as "Waiting on
        // you" and never counted as a role at risk (audit 14 Dec, H5).
        at_risk: risk.atRisk && risk.cause !== "waiting_on_client",
        risk_reason: risk.reason,
        risk_cause: risk.cause,
      };
    });

    // ── Decision queue ──────────────────────────────────────────────────────
    // Unified source: the decision queue now reads from the same open items list
    // used by the headers and the "Your open items" strip, EXCEPT for feedback
    // which now uses the shared canonical query to ensure counts match exactly.
    // "What needs you" lists exactly the waiting-on-you items: decisions and
    // feedback. Brief questions have their own panel on Overview; offers sit on
    // the role page and board.
    const otherQueueItems: QueueItem[] = openItemsResponse.items
      .filter((item) => item.kind === "pending_decision")
      .map((item) => {
        let kind: QueueKind = "decision";
        if (item.kind === "offer") kind = "offer";
        else if (item.kind === "info_request") kind = "info_request";
        else if (item.kind === "interview") kind = "interview";

        return {
          key: `${item.kind}:${item.id}`,
          kind,
          concerns: item.label,
          role_title: item.context ?? "Your role",
          // Was parsed out of the link, which yields a CANDIDATE MATCH id for
          // a decision, the literal "offers" for an offer, and
          // "interviews?interview=…" for an interview — so the role filter
          // below could never match any of them and the queue emptied while
          // the tile beside it still counted them (audit 1 Sep, F1). The
          // builders carry the real id now.
          position_id: item.position_id,
          subject_id: item.subject_id,
          due_at: item.due_at,
          overdue: item.overdue,
          due_label: openItemDueLabel(item, nowMs),
          waiting_since: item.waiting_since ?? null,
          action:
            item.kind === "info_request"
              ? "Answer"
              : item.kind === "pending_decision"
                ? "Review"
                : item.kind === "offer"
                  ? "View"
                  : "Confirm",
          to: item.href,
        };
      });

    const feedbackSeen = new Set<string>();
    const feedbackQueueItems: QueueItem[] = interviewsAwaitingFeedback
      .filter((iv) => {
        if (feedbackSeen.has(iv.candidate_match_id)) return false;
        feedbackSeen.add(iv.candidate_match_id);
        return true;
      })
      .map((iv) => ({
        key: `missing_feedback:${iv.interview_id}`,
        kind: "feedback",
        concerns: `Give interview feedback for ${iv.candidate_name}`,
        role_title: iv.position_title,
        position_id: iv.position_id,
        subject_id: iv.interview_id,
        due_at: iv.prompt_from,
        overdue: !!iv.prompt_from && new Date(iv.prompt_from).getTime() < nowMs,
        due_label: iv.prompt_from
          ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
            openItemDueLabel({ due_at: iv.prompt_from } as any, nowMs)
          : "Due soon",
        waiting_since: iv.happened_at,
        action: "Feedback",
        to: `/client/candidates/${iv.candidate_match_id}`,
      }));

    const queueGroups = buildQueue([...otherQueueItems, ...feedbackQueueItems]);
    // The queue is capped for display. It was capped silently, so a client
    // with fourteen open items read "10 items, longest waiting first" and had
    // no way to know four more were waiting — their own to-do list, truncated
    // without a word.
    const queueAll = [...queueGroups.overdue, ...queueGroups.upcoming];
    const decision_queue = queueAll.slice(0, QUEUE_DISPLAY_LIMIT);
    const decision_queue_meta = {
      checked: otherQueueItems.length + feedbackQueueItems.length,
      shown: decision_queue.length,
      total: queueAll.length,
      overdue: queueGroups.overdue.length,
      next_expected_at:
        Array.from(promisedByPosition.values())
          .filter((ms) => ms > nowMs)
          .sort((a, b) => a - b)
          .map((ms) => new Date(ms).toISOString())[0] ?? null,
    };
    const completedList = completedInterviews.filter((iv) => {
      const happened =
        (iv.completed_at as string | null) ?? (iv.scheduled_at as string | null) ?? null;
      if (!happened) return false;
      return new Date(happened).getTime() < nowMs;
    });

    // ── What happens next ───────────────────────────────────────────────────
    // One milestone per active role, so "when do I see candidates?" is answered
    // on screen instead of by email. Dates come only from stored commitments
    // and recorded due dates; roles whose commitment failed to load are marked
    // so the client sees an error row rather than a silently missing role.
    const feedbackDueByPosition = new Map<string, string>();
    for (const iv of completedList) {
      if (scoredInterviewIds.has(iv.id as string)) continue;
      const pid = iv.position_id as string | null;
      const completedAt = iv.completed_at as string | null;
      if (!pid || !completedAt) continue;
      const due = new Date(new Date(completedAt).getTime() + 2 * 86_400_000).toISOString();
      const existing = feedbackDueByPosition.get(pid);
      if (!existing || due < existing) feedbackDueByPosition.set(pid, due);
    }
    const offerDueByPosition = new Map<string, string>();
    for (const r of rows) {
      if (r.stage !== "offer" || !r.client_decision_due_at) continue;
      const existing = offerDueByPosition.get(r.position_id);
      if (!existing || r.client_decision_due_at < existing) {
        offerDueByPosition.set(r.position_id, r.client_decision_due_at);
      }
    }

    const next_milestones = activePositionsList.map((p) => {
      const pid = p.id as string;
      const posRows = rowsByPosition.get(pid) ?? [];
      // A commitment read failure must not read as "no date committed".
      if (healthCommitmentError) {
        return {
          position_id: pid,
          title: p.title as string,
          error: true as const,
        };
      }
      const promised = promisedByPosition.get(pid);
      return {
        ...computeNextMilestone({
          position_id: pid,
          title: p.title as string,
          awaiting_review: posRows.filter(isAwaitingClientDecision).length,
          has_offer: posRows.some((r) => r.stage === "offer"),
          has_interview: posRows.some((r) => r.stage === "interview_process"),
          promised_shortlist_by: promised != null ? new Date(promised).toISOString() : null,
          user_count: activeMembers,
          shortlist_delivered_at:
            posRows
              .map((r) => r.delivered_at)
              .filter((v): v is string => Boolean(v))
              .sort()[0] ?? null,
          feedback_due_at: feedbackDueByPosition.get(pid) ?? null,
          offer_response_due_at: offerDueByPosition.get(pid) ?? null,
        }),
        error: false as const,
      };
    });
    const next_milestones_failed = Boolean(positionsError);

    const latest_candidates = hydratedLatest
      .map((r: AnyRow) => toClientCandidateDTO(r))
      .sort((a: AnyRow, b: AnyRow) => {
        const scoreOf = (c: AnyRow) => (typeof c.score === "number" ? c.score : -Infinity);
        return scoreOf(b) - scoreOf(a);
      });

    const recentMessageRows = ((recentMessagesRes as AnyRow).data as AnyRow[]) ?? [];
    const recent_messages = [];
    if (recentMessageRows.length > 0) {
      const senderIds = [
        ...new Set(
          recentMessageRows
            .map((m) => (m.sender_user_id as string | null) ?? null)
            .filter((v): v is string => !!v),
        ),
      ];
      const senderMeta = new Map<string, { name: string; isStaff: boolean }>();
      if (senderIds.length > 0) {
        const { supabaseAdmin: nameDb } = await import("@/integrations/supabase/client.server");
        const [{ data: senderProfiles }, { data: memberships }] = await Promise.all([
          (nameDb as AnyRow)
            .from("profiles")
            .select("auth_user_id, full_name, email")
            .in("auth_user_id", senderIds),
          (nameDb as AnyRow)
            .from("memberships")
            .select("user_id, role")
            .in("user_id", senderIds)
            .eq("status", "active"),
        ]);

        const { resolveStaffPersona } = await import("./staff-persona.server");
        const staffRoles = new Set(["platform_admin", "operations"]);

        for (const p of (senderProfiles as AnyRow[] | undefined) ?? []) {
          const id = p.auth_user_id as string;
          const m = (memberships as AnyRow[] | undefined)?.find((mem) => mem.user_id === id);
          const isStaff = m ? staffRoles.has(m.role) : false;
          const persona = resolveStaffPersona({
            name: p.full_name as string | null,
            email: p.email as string | null,
            isStaff,
            maskStatus: true, // Overview card doesn't need (Staff) suffix.
          });
          senderMeta.set(id, { name: persona.name, isStaff: persona.isStaff });
        }
      }

      for (const m of recentMessageRows) {
        const sid = (m.sender_user_id as string | null) ?? null;
        const meta = sid ? senderMeta.get(sid) : null;
        recent_messages.push({
          ...m,
          sender_name: !sid
            ? "TaaSFlow team"
            : sid === context.userId
              ? "You"
              : (meta?.name ?? "Teammate"),
          mine: sid === context.userId,
        });
      }
    }

    const events = (eventsRes as AnyRow).data as AnyRow[] | undefined;
    // Nothing this week: the latest few client-relevant events of any age, so
    // the mission control feed shows the workspace's real history (dated)
    // instead of looking empty. Same whitelist, same organization.
    // The actor id never leaves the server: each change only says whether
    // this user made it ("While you were away" skips your own changes).
    const latestChanges = (((earlierActivityRes as AnyRow)?.data as AnyRow[]) ?? []).map(
      ({ actor_user_id, ...e }: AnyRow) => ({ ...e, by_you: actor_user_id === context.userId }),
    );
    let earlierActivity: AnyRow[] = [];
    if (!events || events.length === 0) {
      earlierActivity = latestChanges.slice(0, 5).map(({ by_you: _byYou, ...e }: AnyRow) => e);
    }
    const lastEvent = (events as AnyRow[] | undefined)?.[0];
    const last_updated: string | null =
      lastEvent?.created_at ?? activePositionsList[0]?.updated_at ?? null;

    return {
      kpis,
      hiring_health,
      org: {
        id: data.orgId,
        // Read off the first ACTIVE position, so a workspace with no live role
        // fell back to the generic "Your workspace" even though we know the
        // organisation perfectly well (audit #4, M15). Ask the org itself.
        name: orgName ?? activePositionsList[0]?.organizations?.name ?? "Your workspace",
      },

      active_positions: activePositions,
      activity_summary,
      blocked_summary,
      new_this_week,
      whats_next,
      // A failed read leaves this empty: the Overview then behaves as before.
      roles_in_setup: toSetupRoles(((setupRolesRes as AnyRow)?.data as AnyRow[] | null) ?? []),
      decision_queue,
      decision_queue_meta,
      next_milestones,
      next_milestones_failed,
      latest_candidates,
      recent_messages,
      recent_activity: (events as AnyRow[]) ?? [],
      earlier_activity: earlierActivity,
      // The latest 20 client-relevant changes of any age, newest first, for
      // "While you were away" (filtered by the last visit in the browser).
      recent_changes: latestChanges,
      // Match id → first recorded move into the stage the client sees today
      // (the Radar replay's moment), so "While you were away" dates a stage
      // line by the move itself, never by delivery or a later unrelated event.
      stage_entered: Object.fromEntries(
        (rows as KpiRow[])
          .filter((r) => Boolean(r.stage_reached_at))
          .map((r) => [String(r.id), r.stage_reached_at as string]),
      ) as Record<string, string>,
      week_activity: {
        window_start: weekActivity.windowStart,
        window_end: weekActivity.windowEnd,
        interviews_held: weekActivity.interviewsHeldCount,
        decisions_made: weekActivity.decisionsCount,
      },
      last_updated,
    };
  });
