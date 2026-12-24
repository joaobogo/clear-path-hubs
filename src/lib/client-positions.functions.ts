/* eslint-disable @typescript-eslint/no-explicit-any -- untyped Supabase rows, pre-existing */
// Position list, detail and blueprint confirmation.
// Thin server-function wrapper: helpers live in client-shared.server.ts.
import { waitingOnYou } from "@/lib/client/waiting-on-you";
import { countWaiting, waitingKpiFields } from "@/lib/kpis/waiting-on-you";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { isQaFixtureTitle } from "@/lib/client/test-record-filter";
import { briefField } from "@/lib/position-info-requests";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { decideTestTitle, isQaSafeOrg, loadOrgQaFlags, qaGuardValues } from "@/lib/qa-guard";
import { compoundDealbreakerSignOffMessage } from "@/lib/positions/compound-dealbreaker";
import {
  publishedScore,
  withVideoIntroBonus,
  hasVideoIntro,
  scoreVoidedByUnreadableCv,
} from "@/lib/scoring/published-score";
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
  type MatchStage,
  type KpiRow,
} from "@/lib/client-kpi.server";
import {
  buildPipelineStatusLine,
  buildPipelineActionLabel,
  buildPipelineActionTarget,
  type PipelineStatusInput,
} from "@/lib/client-pipeline-language";
import { computeRoleProgress } from "@/lib/client-role-progress";
import { countLanes, laneFor } from "@/lib/client-pipeline-lane";
import { computeClientRoleStatus } from "@/lib/client-role-status";
import { restoreTargetStatus, roleDeleteEligibility } from "@/lib/positions/role-archive";
import { isStatementTimeout, knownLifecycleRefusal } from "@/lib/positions/lifecycle-failure";
import { statusesForRoleTab } from "@/lib/client-role-status-tabs";
import { computeRoleRisk } from "@/lib/client-role-risk";
import { computeHiringHealth } from "@/lib/client-hiring-health";
import { buildQueue, type QueueItem } from "@/lib/client-decision-queue";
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
import { buildRequirementRows } from "@/lib/client-fit-presentation";
import { buildRoleStory, type StoryCandidate } from "@/lib/client/role-story";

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

export const getClientPositions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; status?: string }) =>
    z
      .object({
        orgId: z.string().uuid(),
        // Tab key, not a raw DB status: expanded below so intermediate
        // statuses (submitted, under_review, needs_clarification, approved)
        // can never fall outside every tab.
        status: z.enum(["active", "draft", "review", "paused", "closed"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    // Round 3 speed pass: the access check goes out with the reads below and
    // is awaited with the roles read, instead of holding all of them up. The
    // reads use the caller's own RLS client and nothing is returned before
    // the check passes.
    const accessCheck = assertWorkspaceAccess(context.supabase, context.userId, data.orgId);
    accessCheck.catch(() => undefined);
    // "Archived" keeps closed roles readable: filled, closed and archived.
    const ALL_STATUSES = [
      "draft",
      "submitted",
      "under_review",
      "needs_clarification",
      "approved",
      "active",
      "paused",
      "filled",
      "closed",
      "archived",
    ];
    const statusFilter: string[] = data.status ? statusesForRoleTab(data.status) : ALL_STATUSES;
    // The role figures and the feedback queue depend only on the workspace, so
    // they start now and run alongside the roles read instead of after it.
    const rowsPromise = loadKpiRows(context.supabase, data.orgId);
    const feedbackPromise = import("@/lib/client/interviews-awaiting-feedback.server").then(
      ({ getInterviewsAwaitingFeedback }) =>
        getInterviewsAwaitingFeedback(context.supabase, data.orgId),
    );
    // Keep a failure in either from surfacing as an unhandled rejection while
    // the roles read is still in flight; Promise.all below still rethrows it.
    rowsPromise.catch(() => undefined);
    feedbackPromise.catch(() => undefined);
    const [, { data: positions, error }] = await Promise.all([
      accessCheck,
      context.supabase
        .from("positions")
        .select(
          "id, title, status, location, work_model, employment_type, seniority, updated_at, created_at, published_at, approved_at, submitted_at",
        )
        .eq("organization_id", data.orgId)
        .eq("is_test_record" as any, false)
        .in("status", statusFilter as never)
        .order("updated_at", { ascending: false }),
    ]);
    if (error) throw new Error(error.message);
    // Legacy fixtures predate the flag; their titles still carry the QA marker.
    const visiblePositions = ((positions as AnyRow[]) ?? []).filter(
      (p) => !isQaFixtureTitle(p.title),
    );

    const [rows, stageDates, allFeedback] = await Promise.all([
      rowsPromise,
      loadRoleStageDates(
        context.supabase,
        data.orgId,
        visiblePositions.map((p) => p.id as string),
      ),
      feedbackPromise,
    ]);
    const byPosition = new Map<string, KpiRow[]>();
    for (const r of rows) {
      if (!byPosition.has(r.position_id)) byPosition.set(r.position_id, []);
      byPosition.get(r.position_id)!.push(r);
    }
    // Feedback due per role (read above), so the sentence matches every "Waiting on you".
    return visiblePositions.map((p) => {
      const posRows = byPosition.get(p.id) ?? [];
      const kpi = computeKpis(posRows, 0);
      const roleWaiting = waitingOnYou(
        posRows,
        allFeedback
          .filter((iv) => iv.position_id === p.id)
          .map((iv) => ({
            candidate_match_id: iv.candidate_match_id,
            position_id: iv.position_id,
            candidate_name: iv.candidate_name,
            happened_at: iv.happened_at,
          })),
      );
      const language = {
        ...pipelineLanguageInput(posRows, p.status),
        feedbackDue: roleWaiting.filter((i) => i.kind === "feedback").length,
      };
      return {
        ...p,

        kpis: { ...kpi, ...waitingKpiFields(countWaiting(roleWaiting)) },
        // Best published score among candidates still in play, the same figure
        // the Overview role card shows ("best fit 100").
        best_score: bestPublishedScore(posRows),
        // Single shared mapping — the same role never shows two statuses.
        client_status: computeClientRoleStatus({
          status: String(p.status),
          hires: kpi.hires,
          offers: kpi.offers,
          interviewing: kpi.interviewing,
          shortlisted: kpi.shortlisted,
          delivered: kpi.awaiting_decision,
        }),
        pipeline_line: buildPipelineStatusLine(language),
        progress: computeRoleProgress({
          status: String(p.status),
          briefedAt: (p.approved_at as string | null) ?? (p.created_at as string | null),
          sourcingStartedAt: stageDates.get(p.id)?.sourcing ?? (p.published_at as string | null),
          screeningStartedAt: stageDates.get(p.id)?.screening ?? null,
          shortlistStartedAt: stageDates.get(p.id)?.shortlist ?? null,
          offerStartedAt: stageDates.get(p.id)?.offer ?? null,
        }),
        next_milestone: nextMilestoneFor(posRows, p.status),
        action_required: buildPipelineActionLabel(language),
        // Deep-link for "Review →": exact ids, same precedence as the label.
        action_target: buildPipelineActionTarget({
          ...language,
          positionId: String(p.id),
        }),
      };
    });
  });

export const getClientPositionDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; positionId: string }) =>
    z.object({ orgId: z.string().uuid(), positionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    // Polled while a role launches: a browser-reused GET reply kept the
    // launch page on "Drafting your role blueprint…" minutes after the
    // blueprint was ready. Never store it.
    try {
      setResponseHeader("Cache-Control", "no-store");
    } catch {
      /* no response to annotate (e.g. called in a test) */
    }
    // Round 3 speed pass: the access check and the role read go out together
    // (the read is RLS-scoped; nothing is returned unless the check passes).
    const [, { data: position, error }] = await Promise.all([
      assertWorkspaceAccess(context.supabase, context.userId, data.orgId),
      context.supabase
      .from("positions")
      .select(
        `id, title, status, visibility, location, work_model, employment_type, seniority, department,
         description, requirements, preferred_requirements, dealbreakers, openings,
         compensation, work_authorization, intake_context, evaluation_weights,
         blueprint, blueprint_status, blueprint_generated_at, blueprint_confirmed_at,
         blueprint_attempts, blueprint_error,
         jd_file_name, jd_source, company_research,
         published_at, approved_at, submitted_at, closed_at, created_at, updated_at`,
      )

      .eq("organization_id", data.orgId)
      .eq("id", data.positionId)
      .maybeSingle(),
    ]);
    if (error) throw new Error(error.message);
    if (!position) return null;
    // Only the failure CODE crosses to the workspace. The full value can carry
    // an upstream message ("pipeline_error:<message>", "gateway_unreachable:
    // <message>"), which the public status route also strips.
    if (typeof (position as AnyRow).blueprint_error === "string") {
      (position as AnyRow).blueprint_error = String((position as AnyRow).blueprint_error).split(
        ":",
      )[0];
    }

    // Every read below depends only on the role and workspace, so they run in
    // one parallel round instead of ~15 sequential trips (fix brief A6: the
    // role page took ~20 s and timed out on a direct load). All promises are
    // gathered by one Promise.all, so a failure still fails the request the
    // way the sequential version did.
    const loadMatches = async () => {
      // Client-visible candidates only. Wrong-tenant / unpublished filtered at source.
      const { data: rawMatches } = await context.supabase
        .from("candidate_matches")
        .select(
          `id, stage, admin_status, delivered_at, approved_score_run_id, candidate_profile_id, intro_video_url,
         candidate_profiles(id, full_name, headline, location),
         eligibility_checks(qualifier_key,status,evidence,eligibility_exceptions(revoked_at,expires_at)),
         score_runs:approved_score_run_id (score, final_score, raw_score, fit_label, fit_band, explanation, requirement_coverage)`,
        )
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .eq("client_visibility", "visible")
        .order("delivered_at", { ascending: false });
      const hydrated = await hydrateClientCandidateProfiles(rawMatches as AnyRow[]);
      const { clientDealbreakerWarnings } = await import("@/lib/client/dealbreaker-publication");
      for (const match of hydrated) {
        match.dealbreaker_warnings = clientDealbreakerWarnings(match);
        delete match.eligibility_checks;
      }
      const evidence = await loadClientEvidenceItems(
        context.supabase,
        ((hydrated as AnyRow[]) ?? []).map((m) => m.id as string),
      ).catch(() => new Map<string, AnyRow[]>());
      return { hydrated, evidence };
    };

    // Recent activity — sanitized safe audit trail for this position.
    // Filter out internal admin_note / scoring_weight / score_run.* actions.
    // audit_events is staff-only under RLS, so read it with the admin client
    // after the workspace check above and keep the org/position/action filters.
    const loadActivity = async () => {
      const { supabaseAdmin: auditDb } = await import("@/integrations/supabase/client.server");
      const { data: rawActivity } = await (auditDb as AnyRow)
        .from("audit_events")
        .select("id, action, created_at, actor_user_id")
        .eq("organization_id", data.orgId)
        .eq("entity_id", data.positionId)
        .order("created_at", { ascending: false })
        .limit(20);
      const { CLIENT_SAFE_ROLE_ACTIONS } = await import("@/lib/client/role-audit-humanizer");
      return ((rawActivity as AnyRow[]) ?? [])
        .filter((a) => CLIENT_SAFE_ROLE_ACTIONS.includes(String(a.action ?? "")))
        .slice(0, 10);
    };

    // Role launch state — timeline + channels, derived from real records only.
    // Verified outreach activity for this role (RLS-scoped to the org).
    const loadCampaigns = async () => {
      const { data: campaigns } = await context.supabase
        .from("outreach_campaigns")
        .select("id, name, channel, status, started_at, ended_at, created_at")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .order("created_at", { ascending: true });
      const campaignIds = ((campaigns as AnyRow[]) ?? []).map((c) => c.id as string);
      let touches: AnyRow[] = [];
      if (campaignIds.length > 0) {
        const { data: touchRows } = await context.supabase
          .from("outreach_touches")
          .select(
            "id, candidate_profile_id, sent_at, delivered_at, replied_at, engagement_state, is_test_record, created_at",
          )
          .eq("organization_id", data.orgId)
          .in("campaign_id", campaignIds);
        touches = (touchRows as AnyRow[]) ?? [];
      }
      return { campaigns, touches };
    };

    // Named recruiter for the delivery commitment block. Staff profiles are not
    // client-readable under RLS, so read just the name with elevated access.
    const loadOwnerName = async (): Promise<string | null> => {
      const ownerUserId = (position as AnyRow).owner_user_id as string | null | undefined;
      if (!ownerUserId) return null;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: owner } = await (supabaseAdmin as AnyRow)
        .from("profiles")
        .select("full_name")
        .eq("auth_user_id", ownerUserId)
        .maybeSingle();
      return (owner?.full_name as string | null) ?? null;
    };

    // "Waiting on you" for this role: the same list Overview counts.
    const loadFeedback = async () => {
      const { getInterviewsAwaitingFeedback } =
        await import("@/lib/client/interviews-awaiting-feedback.server");
      return getInterviewsAwaitingFeedback(context.supabase, data.orgId);
    };

    // ── Companion payloads ──────────────────────────────────────────────────
    // Lifecycle, handoff, closure, recap and open information requests all read
    // from this same role. Fetching them here means the detail page renders one
    // coherent loading state instead of six staggered ones. Each is optional:
    // a failure degrades that section to null rather than failing the page.
    const loadCompanions = async () => {
      const [lifecycleRes, handoffRes, closureRes, infoRes] = await Promise.all([
        import("@/lib/role-lifecycle/role-lifecycle.server")
          .then((m) => m.loadRoleLifecycle(context.supabase, data))
          .catch(() => null),
        import("@/lib/hire-handoff.server")
          .then((m) => m.loadPositionHandoff(context.supabase, data))
          .catch(() => null),
        import("@/lib/role-closure.server")
          .then((m) => m.loadRoleClosure(context.supabase, data))
          .catch(() => null),
        import("@/lib/position-info-requests.server")
          .then((m) =>
            m.loadInfoRequests(context.supabase, {
              orgId: data.orgId,
              positionId: data.positionId,
            }),
          )
          .catch(() => ({ requests: [] })),
      ]);
      // The recap only exists for a closed (not paused) role, so it depends on
      // the closure record.
      const recapRes =
        closureRes && !closureRes.paused
          ? await import("@/lib/role-recap.server")
              .then((m) => m.loadRoleRecap(context.supabase, data))
              .catch(() => null)
          : null;
      return { lifecycleRes, handoffRes, closureRes, infoRes, recapRes };
    };

    const [
      { hydrated: matches, evidence: storyEvidence },
      activity,
      kpiRows,
      feedbackRows,
      stageDatesMap,
      { campaigns, touches },
      { count: applicationCount },
      { data: appSources },
      historyRes,
      { data: commitment },
      commitmentContactName,
      { lifecycleRes, handoffRes, closureRes, infoRes, recapRes },
    ] = await Promise.all([
      loadMatches(),
      loadActivity(),
      loadKpiRows(context.supabase, data.orgId),
      loadFeedback(),
      loadRoleStageDates(context.supabase, data.orgId, [data.positionId]),
      loadCampaigns(),
      context.supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("position_id", data.positionId),
      // Source attribution — real application rows only.
      context.supabase
        .from("applications")
        .select("source_kind")
        .eq("position_id", data.positionId),
      // Dated timeline — real stored timestamps only, no inference from siblings.
      context.supabase
        .from("candidate_stage_history")
        .select("to_stage, created_at")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .in("to_stage", ["shortlisted", "interview_process", "offer", "hired"]),
      // Expected first shortlist — only when a commitment baseline exists.
      context.supabase
        .from("position_commitments")
        .select("position_id, baseline_at, first_shortlist_days, shortlist_size")
        .eq("position_id", data.positionId)
        .maybeSingle(),
      loadOwnerName(),
      loadCompanions(),
    ]);

    // Pipeline counts — the canonical KPI rows for THIS role, run through the
    // one lane derivation. The role page used to count raw stages on its own
    // query, which is how it could say "0 hired" beside "1 hire confirmed".
    const roleKpiRows = kpiRows.filter((r) => r.position_id === data.positionId);
    const roleKpis = computeKpis(roleKpiRows, 0);
    const laneCounts = countLanes(roleKpiRows).counts;
    const stageCounts: Record<string, number> = {
      delivered: laneCounts.delivered,
      shortlisted: laneCounts.shortlisted,
      interview_process: laneCounts.interview_process,
      offer: laneCounts.offer,
      hired: laneCounts.hired,
      not_moving_forward: laneCounts.not_moving_forward,
    };
    const openings = Math.max(1, Number(position.openings ?? 1));
    // Hires (and therefore openings remaining) come from confirmed offer
    // records via computeKpis, never from the pipeline lane: a candidate parked
    // in the Hired column without a confirmed offer is not a hire.
    const hires = roleKpis.hires;
    const remaining = Math.max(0, openings - hires);

    // Same vocabulary mapper the Roles list and Overview use, fed the same
    // canonical rows — one sentence, one set of numbers.
    const roleFeedback = feedbackRows
      .filter((iv) => iv.position_id === data.positionId)
      .map((iv) => ({
        candidate_match_id: iv.candidate_match_id,
        position_id: iv.position_id,
        candidate_name: iv.candidate_name,
        happened_at: iv.happened_at,
      }));
    const roleWaiting = waitingOnYou(roleKpiRows, roleFeedback);
    const roleFeedbackDue = roleWaiting.filter((i) => i.kind === "feedback").length;
    const roleLanguage = {
      ...pipelineLanguageInput(roleKpiRows, String(position.status)),
      feedbackDue: roleFeedbackDue,
    };
    const pipelineLine = buildPipelineStatusLine(roleLanguage);

    const positionStageDates = stageDatesMap.get(data.positionId);

    const deliveredAt =
      ((matches as AnyRow[]) ?? [])
        .map((m) => m.delivered_at as string | null)
        .filter((v): v is string => Boolean(v))
        .sort()[0] ?? null;

    const attributionMap = new Map<string, number>();
    for (const a of (appSources as AnyRow[]) ?? []) {
      const src = String(a.source_kind ?? "").trim();
      if (!src) continue;
      attributionMap.set(src, (attributionMap.get(src) ?? 0) + 1);
    }
    const attribution = [...attributionMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    const minOf = (values: (string | null | undefined)[]) =>
      values.filter((v): v is string => Boolean(v)).sort()[0] ?? null;

    const historyRows = ((historyRes as AnyRow).data as AnyRow[]) ?? [];
    const stageFirst = (stage: string) =>
      minOf(historyRows.filter((h) => h.to_stage === stage).map((h) => h.created_at as string));
    const firstInterviewAt = stageFirst("interview_process");
    const timeline = buildRoleTimeline({
      briefConfirmedAt:
        (position.blueprint_confirmed_at as string | null) ??
        (position.approved_at as string | null),
      sourcingStartedAt:
        ((campaigns as AnyRow[]) ?? [])
          .filter((c) => !c.is_test_record)
          .map((c) => c.started_at as string | null)
          .filter((v): v is string => Boolean(v))
          .sort()[0] ?? (position.published_at as string | null),
      firstShortlistAt: minOf([stageFirst("shortlisted"), deliveredAt]),
      firstInterviewAt,
      offerAt: stageFirst("offer"),
      hiredAt: stageFirst("hired"),
    });

    const launch = computeRoleLaunchState({
      position,
      campaigns: ((campaigns as AnyRow[]) ?? []).filter((c) => !c.is_test_record),
      matchCount: ((matches as AnyRow[]) ?? []).length,
      deliveredAt,
      applicationCount: applicationCount ?? 0,
      touches,
      attribution,
    });

    const firstShortlistExpectedAt = (() => {
      const c = commitment as AnyRow | null;
      if (!c?.baseline_at || c.first_shortlist_days == null) return null;
      const base = Date.parse(String(c.baseline_at));
      if (Number.isNaN(base)) return null;
      return new Date(base + Number(c.first_shortlist_days) * 86_400_000).toISOString();
    })();

    // ── The role story ──────────────────────────────────────────────────────
    // Requirement coverage across the shortlist, the fit spread of everyone
    // delivered, and the next milestone. Each figure is derived from the same
    // requirement rows the candidate cards use, so a client can click from a
    // segment straight to the quote behind it.
    const storyCandidates: StoryCandidate[] = ((matches as AnyRow[]) ?? []).map((m) => {
      const run = (m.score_runs ?? null) as AnyRow;
      return {
        match_id: String(m.id),
        name: (m.candidate_profiles?.full_name as string | null) ?? null,
        stage: String(m.stage),
        // The published number — human adjustment and video bonus folded in.
        // Read raw, this surface banded a candidate one way in the role story
        // and another on their own page.
        score: scoreVoidedByUnreadableCv(m)
          ? null
          : publishedScore(withVideoIntroBonus(run, hasVideoIntro(m))),
        requirement_rows: buildRequirementRows(
          {
            requirements: (position.requirements as any[]) ?? [],
            preferred_requirements: (position.preferred_requirements as any[]) ?? [],
          },
          run?.requirement_coverage ?? null,
          (storyEvidence.get(String(m.id)) as AnyRow[] | undefined) ?? null,
        ),
      };
    });
    const story = buildRoleStory({
      status: String(position.status),
      candidates: storyCandidates,
      firstShortlistExpectedAt,
      openings,
      hires,
    });

    return {
      lifecycle: lifecycleRes,
      handoff: handoffRes,
      closure: closureRes,
      recap: recapRes,
      info_requests: infoRes.requests,
      position,
      matches: (matches as AnyRow[]) ?? [],
      activity,
      launch,
      timeline,
      first_shortlist_expected_at: firstShortlistExpectedAt,
      story,
      commitment: (commitment as AnyRow | null)
        ? {
            position_id: String((commitment as AnyRow)["position_id"]),
            first_shortlist_days: Number((commitment as AnyRow)["first_shortlist_days"]),
            shortlist_size: Number((commitment as AnyRow)["shortlist_size"]),
            baseline_at: String((commitment as AnyRow)["baseline_at"]),
          }
        : null,
      commitment_contact_name: commitmentContactName,
      kpis: { ...roleKpis, ...waitingKpiFields(countWaiting(roleWaiting)) },
      summary: {
        openings,
        hires,
        remaining,
        delivered: stageCounts.delivered,
        shortlisted: stageCounts.shortlisted,
        interviewing: stageCounts.interview_process,
        offers: stageCounts.offer,
        not_moving_forward: stageCounts.not_moving_forward,
        pipeline_line: pipelineLine,
        // The one next step for this role, the same label and link the Roles
        // list card shows, so the role page leads with what to do next.
        action_required: buildPipelineActionLabel(roleLanguage),
        action_target: buildPipelineActionTarget({
          ...roleLanguage,
          positionId: String(data.positionId),
        }),
        client_status: computeClientRoleStatus({
          status: String(position.status),
          hires: stageCounts.hired,
          offers: stageCounts.offer,
          interviewing: stageCounts.interview_process,
          shortlisted: stageCounts.shortlisted,
          delivered: stageCounts.delivered,
        }),
      },
      progress: computeRoleProgress({
        status: String(position.status),
        briefedAt:
          (position.approved_at as string | null) ?? (position.created_at as string | null),
        sourcingStartedAt: positionStageDates?.sourcing ?? (position.published_at as string | null),
        screeningStartedAt: positionStageDates?.screening ?? null,
        shortlistStartedAt: positionStageDates?.shortlist ?? null,
        offerStartedAt: positionStageDates?.offer ?? null,
      }),
    };
  });

/**
 * The client signs off on the AI-generated blueprint. This never changes the
 * generated content — it only records that a human reviewed it, which the
 * admin review centre and the delivery gate both read.
 */
export const confirmRoleBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof confirmBlueprintSchema>) =>
    confirmBlueprintSchema.parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertEditor(context.supabase, context.userId, data.orgId);
    const trace_id = crypto.randomUUID();
    const { data: before } = await context.supabase
      .from("positions")
      .select("id, blueprint_status, blueprint_confirmed_at")
      .eq("organization_id", data.orgId)
      .eq("id", data.positionId)
      .maybeSingle();
    if (!before) throw new Error("Position not found");

    // Signing off the blueprint signs off its screening questions: a
    // dealbreaker that bundles two requirements is fixed in the role editor
    // first. The message names the step that works on this role: the split,
    // or, at the question limit, keeping it as an optional question.
    const { data: questions } = await context.supabase
      .from("screening_questions")
      .select("id,question,dealbreaker,required,display_order")
      .eq("position_id", data.positionId)
      .order("display_order", { ascending: true });
    const bundled = compoundDealbreakerSignOffMessage((questions ?? []) as AnyRow[]);
    if (bundled) throw new Error(bundled);

    const { data: after, error } = await context.supabase
      .from("positions")
      .update({ blueprint_confirmed_at: new Date().toISOString() })
      .eq("organization_id", data.orgId)
      .eq("id", data.positionId)
      .select("id, blueprint_confirmed_at")
      .maybeSingle();
    if (error) throw new Error(error.message);

    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "client.position.blueprint.confirm",
      entity_type: "positions",
      entity_id: data.positionId,
      organization_id: data.orgId,
      before,
      after,
      trace_id,
    });
    return { ok: true as const, confirmed_at: (after as AnyRow)?.blueprint_confirmed_at as string };
  });

/**
 * In-app role creation for a signed-in workspace. The public intake wizard is
 * for visitors who have no account yet; a client admin who already has a
 * workspace gets a draft in THIS organization and goes straight to the edit
 * wizard. Draft state therefore lives on the position row, scoped by
 * organization — it can never be read by another user or workspace.
 */
/**
 * Whether this workspace may hold a test-marked title ("TEST - …", "QA …"),
 * so New role can say so under Role title BEFORE the job description is read
 * instead of after a 10-second read (QA 18 Dec, account 2). Read-only; the
 * same rule createWorkspacePosition enforces, which stays the authority.
 */
export const getNewRoleTitleRule = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) => z.object({ orgId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await assertEditor(context.supabase, context.userId, data.orgId);
    const flags = await loadOrgQaFlags(context.supabase, data.orgId);
    if (!flags.ok) throw new Error(flags.reason);
    if (isQaSafeOrg(flags.org)) return { testTitlesAllowed: true };
    // Internal testers create test roles flagged instead of refused.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const decision = decideTestTitle({
      orgIsQaSafe: false,
      guard: { ok: false, reason: null },
      tester: {
        email: authUser?.user?.email ?? null,
        verified: Boolean(authUser?.user?.email_confirmed_at),
      },
    });
    return { testTitlesAllowed: decision.action === "create" };
  });

export const createWorkspacePosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; title: string }) =>
    z
      .object({
        orgId: z.string().uuid(),
        title: z.string().trim().min(2, "Give the role a title").max(200),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertEditor(context.supabase, context.userId, data.orgId);
    // QA guard: a test-marked title ("TEST - …") is refused in a live
    // workspace, except for a confirmed internal tester, whose role is created
    // flagged is_test_record so the board, client lists and rollups skip it.
    const flags = await loadOrgQaFlags(context.supabase, data.orgId);
    if (!flags.ok) throw new Error(flags.reason);
    const orgIsQaSafe = isQaSafeOrg(flags.org);
    const guard = orgIsQaSafe ? { ok: true, reason: null } : qaGuardValues([data.title]);
    let tester: { email: string | null; verified: boolean } | null = null;
    if (!guard.ok) {
      // Read from the auth record (email_confirmed_at), never the JWT: /start
      // signs accounts in before they confirm their address.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(context.userId);
      tester = {
        email: authUser?.user?.email ?? null,
        verified: Boolean(authUser?.user?.email_confirmed_at),
      };
    }
    const decision = decideTestTitle({ orgIsQaSafe, guard, tester });
    if (decision.action === "refuse") throw new Error(decision.reason);
    const trace_id = crypto.randomUUID();
    const { data: created, error } = await context.supabase
      .from("positions")
      .insert({
        organization_id: data.orgId,
        title: data.title,
        status: "draft",
        visibility: "private",
        created_by: context.userId,
        ...(decision.isTestRecord ? { is_test_record: true } : {}),
      } as never)
      .select("id, title, status, is_test_record")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!created) throw new Error("Could not create the role");
    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "client.position.create",
      entity_type: "positions",
      entity_id: (created as AnyRow).id as string,
      organization_id: data.orgId,
      after: created,
      trace_id,
    });
    return { ok: true as const, id: (created as AnyRow).id as string, trace_id };
  });

/**
 * Archive a role from the workspace: keeps the record readable under the
 * "Closed" tab but takes it out of every active surface.
 */
export const archiveWorkspacePosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; positionId: string }) =>
    z.object({ orgId: z.string().uuid(), positionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertEditor(context.supabase, context.userId, data.orgId);
    const trace_id = crypto.randomUUID();
    const { data: before } = await context.supabase
      .from("positions")
      .select("id, title, status")
      .eq("id", data.positionId)
      .eq("organization_id", data.orgId)
      .maybeSingle();
    if (!before) throw new Error("We couldn't find that role in your workspace.");
    const previousStatus = String((before as AnyRow).status ?? "");
    if (previousStatus === "archived")
      return { ok: true as const, already: true as const, trace_id, previousStatus };
    // The update runs with the service role AFTER assertEditor, exactly like
    // the role page's "Archive role" (runSetRoleState). With the user's own
    // client the RLS policy positions_editor_update only allows draft /
    // submitted / needs_clarification as the NEW status, so a client admin
    // could never archive from the editor (QA F-01). RLS is not loosened.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as unknown as AnyRow)
      .from("positions")
      .update({ status: "archived" })
      .eq("id", data.positionId)
      .eq("organization_id", data.orgId);
    if (error) {
      console.error("[archiveWorkspacePosition] update refused", error.message);
      throw new Error(
        knownLifecycleRefusal(error, "archive") ?? "We couldn't archive this role. Please try again.",
      );
    }
    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "client.position.archive",
      entity_type: "positions",
      entity_id: data.positionId,
      organization_id: data.orgId,
      before,
      after: { id: data.positionId, status: "archived" },
      trace_id,
    });
    return { ok: true as const, already: false as const, trace_id, previousStatus };
  });

/**
 * Restore an archived role (the Undo toast and the Restore buttons). Where it
 * goes is decided here from the role's own record, by the same rule the
 * database's lifecycle guard applies (restoreTargetStatus): never submitted
 * back to Draft, submitted but never approved back to Submitted, approved to
 * Closed. The status it had before the archive, when the caller knows it, is
 * used instead if the rule allows it. Same service-role path as the archive,
 * after assertEditor; never publishes anything.
 */
export const restoreWorkspacePosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { orgId: string; positionId: string; previousStatus?: string | null }) =>
      z
        .object({
          orgId: z.string().uuid(),
          positionId: z.string().uuid(),
          previousStatus: z.string().max(40).nullish(),
        })
        .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertEditor(context.supabase, context.userId, data.orgId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const s = supabaseAdmin as unknown as AnyRow;
    const { data: before } = await s
      .from("positions")
      .select("id, status, submitted_at, approved_at")
      .eq("id", data.positionId)
      .eq("organization_id", data.orgId)
      .maybeSingle();
    if (!before) throw new Error("We couldn't find that role in your workspace.");
    if ((before as AnyRow).status !== "archived")
      return { ok: true as const, status: String((before as AnyRow).status) };
    const toStatus = restoreTargetStatus({
      previousStatus: data.previousStatus ?? null,
      submittedAt: (before as AnyRow).submitted_at ?? null,
      approvedAt: (before as AnyRow).approved_at ?? null,
    });
    const { error } = await s
      .from("positions")
      .update({ status: toStatus })
      .eq("id", data.positionId)
      .eq("organization_id", data.orgId);
    if (error) {
      // Until the lifecycle guard allows it, the database refuses every move
      // out of archived ("invalid_position_transition: archived -> draft").
      // The reader gets a sentence, never the code.
      const known = knownLifecycleRefusal(error, "restore");
      console.error("[restoreWorkspacePosition] update refused", error.message);
      throw new Error(known ?? "We couldn't restore this role. Please try again.");
    }
    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "client.position.restore",
      entity_type: "positions",
      entity_id: data.positionId,
      organization_id: data.orgId,
      before,
      after: { id: data.positionId, status: toStatus },
      trace_id: crypto.randomUUID(),
    });
    return { ok: true as const, status: toStatus };
  });

/**
 * Permanently delete a role. A workspace editor may delete a draft, or an
 * archived role that never went live, as long as no candidates are attached
 * (hard_delete_position's client branch; the checks here mirror it so the
 * reader gets the reason before the database is asked). Anything a recruiter
 * or candidate has seen stays.
 */
export const deleteWorkspacePosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; positionId: string }) =>
    z.object({ orgId: z.string().uuid(), positionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const trace_id = crypto.randomUUID();
    // The permission check, the role read and the candidate probe are
    // independent reads, so they go out together. The probe asks for one row,
    // not an exact count over every match on the role.
    const [, beforeRes, matchRes] = await Promise.all([
      assertEditor(context.supabase, context.userId, data.orgId),
      context.supabase
        .from("positions")
        .select("id, title, status, submitted_at, approved_at")
        .eq("id", data.positionId)
        .eq("organization_id", data.orgId)
        .maybeSingle(),
      context.supabase
        .from("candidate_matches")
        .select("id")
        .eq("position_id", data.positionId)
        .limit(1),
    ]);
    const before = beforeRes.data as AnyRow | null;
    if (!before) throw new Error("We couldn't find that role in your workspace.");
    // submitted_at is re-read here, whatever the page that asked believed:
    // a role that was ever sent for review is never deleted by the workspace
    // (QA: an archived role that had been under review was deleted).
    const verdict = roleDeleteEligibility({
      status: before.status as string,
      submittedAt: (before.submitted_at as string | null) ?? null,
      approvedAt: (before.approved_at as string | null) ?? null,
      candidateCount: ((matchRes.data as AnyRow[] | null) ?? []).length,
    });
    if (verdict.kind !== "delete") throw new Error(verdict.explanation);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const runDelete = () =>
      supabaseAdmin.rpc("hard_delete_position", {
        _position_id: data.positionId,
        _actor_user_id: context.userId,
        _reason:
          before.status === "archived"
            ? "Deleted by the workspace from an archived role"
            : "Deleted by the workspace from the role editor",
      } as never);
    let { error } = await runDelete();
    // The delete runs in one transaction, so a statement timeout rolled it
    // back completely and it is safe to run once more before giving up.
    if (error && isStatementTimeout(error)) ({ error } = await runDelete());
    if (error) {
      console.error("[deleteWorkspacePosition] hard_delete_position refused", error.message);
      const known = knownLifecycleRefusal(error, "delete");
      if (known) throw new Error(known);
      // A refusal means the database found a reason: say so plainly, never
      // blame access.
      if (/forbidden|not allowed|permission/i.test(error.message)) {
        throw new Error(
          before.status === "archived"
            ? "Deleting isn't available yet for this role. Contact us and we'll remove it."
            : "This role can't be deleted any more. Archive it instead: it moves to Archived and you can restore it.",
        );
      }
      throw new Error("We couldn't delete this role. Please try again.");
    }
    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "client.position.delete",
      entity_type: "positions",
      entity_id: data.positionId,
      organization_id: data.orgId,
      before,
      after: null,
      trace_id,
    });
    return { ok: true as const, trace_id };
  });

/** Highest published score (video folded in) among candidates not declined. */
function bestPublishedScore(rows: readonly KpiRow[]): number | null {
  let best: number | null = null;
  for (const r of rows) {
    if (r.approved_score == null) continue;
    if (laneFor(r as never) === "not_moving_forward") continue;
    if (best == null || r.approved_score > best) best = r.approved_score;
  }
  return best;
}
