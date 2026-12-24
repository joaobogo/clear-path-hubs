import { dedupeDecisions } from "@/lib/decisions/dedupe";
// Released candidate list and single candidate read.
// Thin server-function wrapper: helpers live in client-shared.server.ts.
import { createServerFn } from "@tanstack/react-start";
import { excludeTestRecords } from "@/lib/client/test-record-filter";
import { briefField } from "@/lib/position-info-requests";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { CLIENT_PERMISSIONS, type ClientPermission } from "@/lib/authz";
import { computeRoleLaunchState } from "@/lib/role-launch.server";
import { DECLINE_REASONS } from "@/lib/client-decision-reasons";
import { isStrongFitScore } from "@/lib/scoring/score-counts";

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
  type PipelineStatusInput,
} from "@/lib/client-pipeline-language";
import { computeRoleProgress } from "@/lib/client-role-progress";
import { computeClientRoleStatus } from "@/lib/client-role-status";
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

export const getClientCandidates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      orgId: string;
      filter?: CandidateFilter;
      positionId?: string;
      minScore?: number;
      fitBand?: string;
      location?: string;
      q?: string;
    }) =>
      z
        .object({
          orgId: z.string().uuid(),
          filter: z
            .enum(["all", "new", "top", "shortlisted", "interview", "hired", "not_moving_forward"])
            .optional(),
          positionId: z.string().uuid().optional(),
          minScore: z.number().optional(),
          fitBand: z.string().optional(),
          location: z.string().optional(),
          q: z.string().optional(),
        })
        .parse(input),
  )
  .handler(async ({ context, data }) => {
    // The access check and the list read go out together (round 3 speed pass:
    // they were two round trips back to back). The read runs on the caller's
    // own RLS-scoped client, and nothing is returned unless the check passes.
    const readRows = async () => {
      // One select shared with the detail view: a slimmer list select silently
      // dropped positions.requirements, which emptied requirement coverage on
      // every card.
      let q = excludeTestRecords(
        context.supabase
          .from("candidate_matches")
          .select(CLIENT_CANDIDATE_SELECT)
          .eq("organization_id", data.orgId)
          .eq("client_visibility", "visible"),
      );

      if (data.positionId) q = q.eq("position_id", data.positionId);
      if (data.q && data.q.trim()) {
        // Names, titles and headlines, not a tsvector: candidate_profiles has no
        // search column, so the old text search matched nothing at all. Profile
        // rows are resolved privileged (client RLS hides them until release) and
        // used only to intersect matches this caller can already see.
        const { orIlike } = await import("@/lib/search/postgrest-filter");
        const filter = orIlike(["full_name", "email", "headline", "summary"], data.q);
        if (filter) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: profiles } = await supabaseAdmin
            .from("candidate_profiles")
            .select("id")
            .or(filter)
            .limit(500);
          const ids = ((profiles as AnyRow[]) ?? []).map((p) => p.id as string);
          // No name/title match: filter to an impossible id so the caller gets a
          // genuine empty list rather than the unfiltered one.
          q = q.in(
            "candidate_profile_id",
            ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"],
          );
        }
      }
      return q.order("delivered_at", { ascending: false });
    };
    const [, { data: rawRows, error }] = await Promise.all([
      assertWorkspaceAccess(context.supabase, context.userId, data.orgId),
      readRows(),
    ]);
    if (error) throw new Error(error.message);
    // Verified, shareable evidence for the shortlist cards, what the client
    // has already answered, and which candidates hold a confirmed offer
    // record. The snapshot tiles count "awaiting your review" and "hired"
    // from these, so a tile can never read a different figure from the board
    // column beneath it or from Overview, Roles and Insights. The reads only
    // need the match ids, so they run together (audit 14 Dec, H3: 4-8 s).
    const matchIds = ((rawRows as AnyRow[]) ?? []).map((r) => r.id as string);
    // Screening facts (which scores rest on the CV alone, scoring/cv-only.ts)
    // only need position and application ids, so they join the same batch.
    const [
      { loadAnsweredMatchIds },
      { indexConfirmedHires, loadConfirmedHires },
      { loadScreeningFacts, screeningFactsFor },
    ] = await Promise.all([
      import("@/lib/client/waiting-on-you.server"),
      import("@/lib/hires/confirmed.server"),
      import("@/lib/scoring/cv-only.server"),
    ]);
    const listRows = ((rawRows as AnyRow[]) ?? []) as AnyRow[];
    const [rows, evidenceByMatch, answeredIds, hireRecords, screeningFacts] = await Promise.all([
      hydrateClientCandidateProfiles(listRows),
      loadClientEvidenceItems(context.supabase, matchIds),
      matchIds.length > 0
        ? loadAnsweredMatchIds(context.supabase, matchIds)
        : Promise.resolve(new Set<string>()),
      loadConfirmedHires(context.supabase, data.orgId),
      loadScreeningFacts(
        listRows.map((r) => r.position_id),
        listRows.map((r) => r.application_id),
      ),
    ]);
    const decidedMatches = new Set<string>(answeredIds);
    const confirmedHires = indexConfirmedHires(hireRecords);

    const rowsWithFacts = ((rows as AnyRow[]) ?? []).map((r) => ({
      ...r,
      screening_facts: screeningFactsFor(screeningFacts, r),
    }));

    // Map to sanitized client-safe DTOs first — filters below operate on those.
    let dtos = (rowsWithFacts as AnyRow[]).map((r) =>
      toClientCandidateDTO({
        ...r,
        client_decided: decidedMatches.has(r.id as string),
        hire_confirmed:
          confirmedHires.matchIds.has(String(r.id)) ||
          confirmedHires.pairs.has(`${r.position_id}:${r.candidate_profile_id}`),
        evidence_items: evidenceByMatch.get(r.id as string) ?? [],
      }),
    );

    if (data.filter && data.filter !== "all") {
      dtos = dtos.filter((d) => {
        if (data.filter === "new") return d.stage === "delivered";
        if (data.filter === "shortlisted") return d.stage === "shortlisted";
        if (data.filter === "hired") return d.stage === "hired";
        if (data.filter === "not_moving_forward") return d.stage === "not_moving_forward";
        if (data.filter === "interview")
          return d.stage === "interview_process" || d.stage === "offer";
        // "Top" matches the Overview tile and the card band: derived from the
        // run's score, with the stored label only as a fallback.
        if (data.filter === "top")
          return d.score != null
            ? isStrongFitScore(d.score)
            : d.fit_label != null && (TOP_FIT_LABELS as readonly string[]).includes(d.fit_label);
        return true;
      });
    }
    // Chip filter speaks the client-facing band shown on the card. The DTO's
    // fit.band is already derived from the score (or mapped from a legacy label),
    // so we never fall back to the raw fit_label here.
    if (data.fitBand) dtos = dtos.filter((d) => d.fit.band === data.fitBand);

    if (data.location) {
      const needle = data.location.toLowerCase();
      dtos = dtos.filter((d) => (d.candidate.location ?? "").toLowerCase().includes(needle));
    }

    return dtos;
  });

/** The candidate's current parsed CV text, or null (any failure is just "no completion"). */
async function loadCvTextForQuotes(candidateProfileId: unknown): Promise<string | null> {
  if (typeof candidateProfileId !== "string" || !candidateProfileId) return null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as AnyRow)
      .from("candidate_profiles")
      .select("files:current_cv_file_id(extracted_text)")
      .eq("id", candidateProfileId)
      .maybeSingle();
    const text = (data as AnyRow)?.files?.extracted_text;
    return typeof text === "string" && text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export const getClientCandidate = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; matchId: string; preview?: boolean }) =>
    z
      .object({
        orgId: z.string().uuid(),
        matchId: z.string().uuid(),
        preview: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    // Staff previewing a candidate before publish must see the exact sanitized
    // DTO the client will get. Clients themselves never escape the visibility
    // filter — that gate is what keeps unpublished work internal.
    const readMatch = (withoutVisibilityGate: boolean) => {
      let query = context.supabase
        .from("candidate_matches")
        .select(CLIENT_CANDIDATE_SELECT)

        .eq("organization_id", data.orgId)
        .eq("id", data.matchId);
      if (!withoutVisibilityGate) query = query.eq("client_visibility", "visible");
      return query.maybeSingle();
    };
    // Round 3 speed pass: an ordinary open (no preview) reads the match with
    // the visibility gate in place, so it can go out together with the access
    // check instead of after it. Only a preview waits for the check, because
    // whether the gate may be dropped depends on the caller being staff.
    let matchRes: { data: unknown; error: { message: string } | null };
    if (data.preview === true) {
      const access = await assertWorkspaceAccess(context.supabase, context.userId, data.orgId);
      matchRes = await readMatch(access.isStaff);
    } else {
      [, matchRes] = await Promise.all([
        assertWorkspaceAccess(context.supabase, context.userId, data.orgId),
        readMatch(false),
      ]);
    }
    const { data: match, error } = matchRes;
    if (error) throw new Error(error.message);
    if (!match) return null;

    const applicationId = (match as AnyRow).application_id;
    const candidateProfileId = (match as AnyRow).candidate_profile_id;
    const auditIds = [data.matchId, applicationId, candidateProfileId].filter(Boolean) as string[];
    const [{ indexConfirmedHires: indexHires, loadConfirmedHires: loadHires }, cvOnly] =
      await Promise.all([
        import("@/lib/hires/confirmed.server"),
        import("@/lib/scoring/cv-only.server"),
      ]);
    // Every read below needs only ids from the match row, so they all go out
    // in one batch (they used to run as five round trips back to back).
    const [
      [hydratedMatch],
      { data: decisions },
      answersRes,
      auditRes,
      evidenceByMatch,
      { data: snapshot },
      hireRecords,
      screeningFacts,
      cvText,
    ] = await Promise.all([
      hydrateClientCandidateProfiles([match as AnyRow]),
      context.supabase
        .from("client_decisions")
        .select("id, decision, feedback, reason_code, details, created_at")
        .eq("candidate_match_id", data.matchId)
        .order("created_at", { ascending: false }),
      applicationId
        ? context.supabase
            .from("application_answers")
            .select(
              "id, answer, answered_by, candidate_confirmed_at, screening_questions(question, display_order)",
            )
            .eq("application_id", applicationId)
        : Promise.resolve({ data: [] as AnyRow[] }),
      auditIds.length > 0
        ? context.supabase
            .from("audit_events")
            .select(
              "id, action, entity_type, entity_id, actor_user_id, before_state, after_state, created_at",
            )
            .eq("organization_id", data.orgId)
            .in("entity_id", auditIds)
            // Candidate history only — organisation-profile edits never qualify.
            .in("entity_type", [
              "candidate_matches",
              "applications",
              "candidate_profiles",
              "interviews",
              "client_decisions",
            ])
            .order("created_at", { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [] as AnyRow[] }),
      loadClientEvidenceItems(context.supabase, [data.matchId]),
      // Parsed CV facts, as a FALLBACK for profile fields nobody has filled.
      //
      // Enrichment backfills languages and skills onto the profile, but only
      // from the run that follows the backfill shipping — so a candidate
      // enriched before it showed "Languages — Not provided" on their client
      // page while the admin Enrichment tab, reading the snapshot directly,
      // listed "English: Fluent / Portuguese: Native" for the same person
      // (audit #7, 2.8). The client should not depend on when a backfill ran.
      context.supabase
        .from("candidate_evidence")
        .select("extracted")
        .eq("candidate_match_id", data.matchId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      // The same confirmed-hire read as the list, so the stage badge on this
      // page and the list row can never disagree about who is hired (F1).
      loadHires(context.supabase, data.orgId),
      cvOnly.loadScreeningFacts(
        [(match as AnyRow).position_id],
        [applicationId],
      ),
      // The parsed CV the run scored, read privileged (client RLS hides files
      // until contact release) and only after the caller's access to this
      // match is proven above. Used on the server to complete cut evidence
      // windows to the CV's own sentences; the text itself is never returned.
      loadCvTextForQuotes(candidateProfileId),
    ]);

    const answers = ((answersRes as AnyRow).data as AnyRow[]) ?? [];
    answers.sort(
      (a, b) =>
        (a.screening_questions?.display_order ?? 0) - (b.screening_questions?.display_order ?? 0),
    );
    const evidenceItems = evidenceByMatch.get(data.matchId) ?? [];
    const parsedFacts = ((snapshot as AnyRow)?.extracted ?? null) as AnyRow | null;

    const profile = (hydratedMatch as AnyRow).candidate_profiles as AnyRow | null;
    const hasList = (v: unknown) => Array.isArray(v) && v.length > 0;

    const detailHires = indexHires(hireRecords);
    const detailRow = hydratedMatch as AnyRow;
    const detailHireConfirmed =
      detailHires.matchIds.has(String(detailRow.id)) ||
      detailHires.pairs.has(`${detailRow.position_id}:${detailRow.candidate_profile_id}`);

    const matchWithAnswers = {
      ...(hydratedMatch as AnyRow),
      hire_confirmed: detailHireConfirmed,
      candidate_profiles: profile
        ? {
            ...profile,
            languages: hasList(profile.languages)
              ? profile.languages
              : (parsedFacts?.languages ?? profile.languages),
            skills: hasList(profile.skills)
              ? profile.skills
              : (parsedFacts?.skills ?? profile.skills),
          }
        : profile,
      evidence_items: evidenceItems,
      application_answers: answers,
      audit_events: ((auditRes as AnyRow).data as AnyRow[]) ?? [],
    };

    const matchWithFacts = {
      ...matchWithAnswers,
      screening_facts: cvOnly.screeningFactsFor(screeningFacts, matchWithAnswers),
    };

    return {
      candidate: toClientCandidateDTO(matchWithFacts, { cvText }),
      // One entry per real decision: a decision recorded more than once never
      // shows up as a repeating history.
      decisions: dedupeDecisions(((decisions as AnyRow[]) ?? []) as AnyRow[]),
    };
  });
