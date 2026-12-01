// Canonical scoring service. SERVER-ONLY.
//
// This is the ONLY entry point that may:
//   • read a candidate_match's evidence/context,
//   • invoke the scoring engine,
//   • insert a `score_runs` row,
//   • advance `candidate_matches.current_score_run_id` / `processing_state`.
//
// Anything else (pipeline runner, manual retry, admin drawer buttons, cron)
// MUST call `executeScoring(matchId, ...)` here. Direct writes to score_runs
// or fit_score/current_score_run_id from other code paths are forbidden.
//
// Guarantees per successful run:
//   • exact identity — score_run.candidate_match_id == matchId
//                      score_run.position_id == candidate_matches.position_id
//                      (DB trigger `score_runs_identity` also enforces this)
//   • readiness gate — precise blockers returned instead of "scoring failed"
//   • immutability   — completed runs are never mutated; rescore = new row
//                      (DB trigger `score_runs_immutable` also enforces this)
//   • reconciliation — category_breakdown x weights reproduce raw_score, and
//                      raw_score + applied caps reproduce final_score
//   • calibration    — every engine constant comes from a versioned calibration
//                      (scoring/engine-calibration.ts), stamped on the run
//   • provenance     — trace_id, blueprint_version, engine_version stamped

import {
  ENGINE_VERSION,
  combineCategories,
  scoreCandidate,
  type RequirementInput,
  type ScreeningAnswer,
  type ScoringResult,
} from "./scoring-engine.server";
import {
  EVALUATION_METHOD,
  parseCalibration,
  resolveCalibration,
  serialiseCalibration,
  type EngineCalibration,
} from "./scoring/engine-calibration";
import { buildReplaySnapshot } from "./scoring/replay";
import { buildProfileText, type ProfileTextInput } from "./scoring/profile-text";
import { SCREENING_BY_RECRUITER_NOTE } from "./candidate/answer-source";
import { roleContextOf } from "./scoring/evidence-sources";
import { classifyScoreBand } from "@/config/scoring-bands";
import type { Json } from "@/integrations/supabase/types";
import { randomUUID } from "crypto";
import { employmentHistorySource } from "./scoring/employment-history-gate";
import { ensureUnscoredReviewTask } from "./cv/unscored-review.server";
import { dealbreakerCondition } from "./scoring/eligibility";
import {
  ENGINE_CHECK_KEY_PREFIXES,
  engineCheckRows,
  resolveScoredEligibility,
  type StoredEligibilityCheck,
} from "./scoring/recruiter-review";


export const SCORING_BLUEPRINT_VERSION = "taasflow-blueprint-v1.0.0";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

export type ScoringBlockerCode =
  | "match_not_found"
  | "candidate_profile_not_found"
  | "position_not_found"
  | "tenant_mismatch"
  | "requirements_missing"
  | "position_status:archived"
  | "position_status:closed"
  | "cv_missing"
  | "cv_file_missing"
  | "cv_unparsed"
  | "evidence_missing"
  | "concurrent_scoring_lock";

export type ExecuteScoringOutcome =
  | { ok: true; run_id: string; match_id: string; trace_id: string; final_state: "scored" | "manual_review_required"; reused: boolean; score: number }
  | { ok: false; match_id: string; trace_id: string; final_state: "failed" | "manual_review_required"; blockers: string[]; code: string; message: string };

async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Any;
}

export function newScoringTraceId() {
  return `sc_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** Public: check whether a match is ready to score. Returns precise blockers. */
export async function checkScoringReadiness(matchId: string) {
  const s = await getAdmin();
  const { data, error } = await s.rpc("scoring_readiness", { _match_id: matchId });
  if (error) throw new Error(`readiness_rpc:${error.message}`);
  return data as {
    ok: boolean;
    blockers: string[];
    match_id: string;
    application_id: string;
    candidate_profile_id: string;
    position_id: string;
    organization_id: string;
    processing_state: string;
    screening_answer_count: number;
  };
}

const ANSWER_QUESTION_COLUMNS =
  "screening_questions(question,answer_type,required,dealbreaker,preferred_answer,must_have,scoring_dimension,options)";

/**
 * The application's screening answers with who gave each one
 * (application_answers.answered_by). A database that does not have the column
 * yet is read without it, and every answer is then the candidate's: the
 * answers themselves are never dropped for want of the label.
 */
async function loadAnswers(s: Any, applicationId: string): Promise<{ data: Any[] | null }> {
  const withSource = await s.from("application_answers")
    .select(`question_id,answer,answered_by,${ANSWER_QUESTION_COLUMNS}`)
    .eq("application_id", applicationId);
  if (!withSource?.error) return withSource;
  return s.from("application_answers")
    .select(`question_id,answer,${ANSWER_QUESTION_COLUMNS}`)
    .eq("application_id", applicationId);
}

/** Build engine inputs strictly from the match's own position + application. */
async function loadInputs(matchId: string) {
  const s = await getAdmin();
  const { data: match } = await s
    .from("candidate_matches")
    .select("id,application_id,candidate_profile_id,position_id,organization_id,processing_state,current_score_run_id,eligibility_status,score_stale")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) throw new Error("match_not_found");

  const [posRes, profRes, ansRes, orgRes, checksRes] = await Promise.all([
    s.from("positions")
      .select("id,status,requirements,preferred_requirements,title,organization_id,scoring_mode")
      .eq("id", match.position_id).maybeSingle(),
    // headline, summary, experience and consent: the profile text a person
    // wrote is read beside the CV (scoring/profile-text.ts).
    s.from("candidate_profiles")
      .select("id,current_cv_file_id,location,city,country,headline,summary,experience,consent")
      .eq("id", match.candidate_profile_id).maybeSingle(),
    loadAnswers(s, match.application_id),
    // The client's own name is not evidence (scoring/evidence-sources.ts).
    s.from("organizations")
      .select("name,brand_display_name")
      .eq("id", match.organization_id).maybeSingle(),
    // Recruiter decisions (recruiter_review:*) feed the engine and win over
    // the answers.
    s.from("eligibility_checks")
      .select("qualifier_key,status,evidence")
      .eq("candidate_match_id", matchId),
  ]);
  if (checksRes.error) throw new Error(`eligibility_check_read_failed: ${checksRes.error.message}`);
  const eligibilityChecks = (checksRes.data ?? []) as StoredEligibilityCheck[];

  const cvFile = profRes.data?.current_cv_file_id
    ? (await s.from("files")
        .select("id,extracted_text,storage_bucket,storage_path,mime_type,filename")
        .eq("id", profRes.data.current_cv_file_id).maybeSingle()).data
    : null;

  const reqToText = (r: unknown): string | null => {
    if (typeof r === "string") return r.trim() || null;
    if (r && typeof r === "object") {
      const o = r as { label?: unknown; text?: unknown; name?: unknown; requirement?: unknown };
      const v = o.label ?? o.text ?? o.name ?? o.requirement;
      return typeof v === "string" && v.trim() ? v.trim() : null;
    }
    return null;
  };
  const mapReqs = (arr: unknown, prefix: string, required: boolean): RequirementInput[] => {
    if (!Array.isArray(arr)) return [];
    const out: RequirementInput[] = [];
    arr.forEach((t, i) => {
      const text = reqToText(t);
      if (text) out.push({ id: `${prefix}-${i}`, text, required, keywords: [] });
    });
    return out;
  };
  const requirements: RequirementInput[] = [
    ...mapReqs(posRes.data?.requirements, "req", true),
    ...mapReqs(posRes.data?.preferred_requirements, "pref", false),
  ];

  const screening: ScreeningAnswer[] = (ansRes.data ?? []).map((r: Any) => {
    const q = Array.isArray(r.screening_questions) ? r.screening_questions[0] : r.screening_questions;
    const value = r.answer && typeof r.answer === "object" && "value" in r.answer
      ? (r.answer as { value: unknown }).value
      : r.answer;
    return {
      question_id: r.question_id,
      question: q?.question ?? "",
      required: q?.required ?? false,
      answer_type: q?.answer_type ?? "text",
      value,
      disqualifying_condition: dealbreakerCondition(q),
      must_have: q?.must_have ?? null,
      ...(q?.scoring_dimension ? { scoring_dimension: q.scoring_dimension, options: q?.options ?? null } : {}),
      // Only when a recruiter entered it, so the candidate's own answers keep
      // the shape (and the input hash) they always had.
      ...(r.answered_by === "recruiter_on_behalf" ? { answered_by: "recruiter_on_behalf" as const } : {}),
    };
  });

  // Structured screening pilot (screening/structured.ts): answers given on a
  // pilot job's form, one yes or no per must-have they check. Read whatever
  // the job's switch says now, so answers already given keep counting after
  // it is turned off. Only pilot applications have any.
  if (match.application_id) {
    const { loadStructuredAnswers, loadStructuredQuestions } = await import(
      "./screening/structured.server"
    );
    const structuredAnswers = await loadStructuredAnswers(match.application_id, s);
    if (structuredAnswers.some((a) => a.status === "answered")) {
      const { toEngineAnswers } = await import("./screening/structured");
      const structuredQuestions = await loadStructuredQuestions(match.position_id, s);
      screening.push(...toEngineAnswers(structuredQuestions, structuredAnswers));
    }
  }

  const roleContext = roleContextOf({
    organisation_name: orgRes.data?.name ?? null,
    brand_display_name: orgRes.data?.brand_display_name ?? null,
    role_title: posRes.data?.title ?? null,
  });

  // What a person wrote on the profile, beside the CV: a recruiter's rewrite
  // and corrected dates, or the candidate's own entries. The parser's copy of
  // the CV is left out (scoring/profile-text.ts).
  const profileText = buildProfileText(
    profRes.data as ProfileTextInput | null,
    (cvFile?.extracted_text as string | null) ?? "",
  );

  return {
    match,
    position: posRes.data,
    profile: profRes.data,
    cvFile,
    requirements,
    screening,
    roleContext,
    eligibilityChecks,
    profileText,
  };
}

/**
 * Reconcile the stored triple. The engine now reports raw_score and the caps it
 * applied, so this proves three separate things instead of restating one
 * (audit finding 11):
 *   1. category_breakdown x category_weights reproduces raw_score,
 *   2. applying the recorded caps to raw_score reproduces the final score,
 *   3. raw_score >= final_score, with a cap present whenever they differ.
 */
export function reconcile(result: ScoringResult): {
  reconciled: boolean;
  raw: number;
  computed: number;
  applied_cap: number | null;
  applied_caps: Array<{ reason: string; cap: number; before: number }>;
  mismatch?: string;
} {
  // Use the run's own weights so absent categories stay excluded.
  const raw01 = combineCategories(result.category_breakdown, result.category_weights);
  const raw = Math.round(raw01 * 1000) / 10;
  const applied_caps = result.applied_caps ?? [];
  let capped01 = raw01;
  for (const cap of applied_caps) capped01 = Math.min(capped01, cap.cap);
  const computed = Math.round(capped01 * 1000) / 10;
  // The lowest cap in force, expressed on the 0-100 scale. Null when the score
  // was never clamped — an honest "no cap applied" rather than a mirror value.
  const applied_cap = applied_caps.length
    ? Math.round(Math.min(...applied_caps.map((c) => c.cap)) * 1000) / 10
    : null;

  const mismatches: string[] = [];
  if (Math.abs(raw - result.raw_score) >= 0.15) {
    mismatches.push(`raw:computed=${raw} declared=${result.raw_score}`);
  }
  if (Math.abs(computed - result.score) >= 0.15) {
    mismatches.push(`final:computed=${computed} declared=${result.score}`);
  }
  if (result.raw_score < result.score - 0.15) {
    mismatches.push(`raw_below_final:${result.raw_score}<${result.score}`);
  }
  if (Math.abs(result.raw_score - result.score) >= 0.15 && applied_caps.length === 0) {
    mismatches.push("uncapped_drop_without_reason");
  }
  return {
    reconciled: mismatches.length === 0,
    raw,
    computed,
    applied_cap,
    applied_caps,
    mismatch: mismatches.join("; ") || undefined,
  };
}

/**
 * The rubric version that governs this position. Every run must name one, so
 * when a position has no governing version yet we mint one from its current
 * requirements and stamp it approved — a score with no criteria list behind it
 * is unauditable (audit finding 1).
 */
/**
 * The position's governing rubric version, read only. A published rubric
 * version is immutable, so its stored calibration — not today's defaults —
 * governs every run that names it.
 */
async function findGoverningRubric(
  s: Any,
  positionId: string,
): Promise<{ id: string; calibration: EngineCalibration } | null> {
  const { data: existing } = await s
    .from("rubric_versions")
    .select("id,version_number,status,calibration")
    .eq("position_id", positionId)
    .in("status", ["approved", "active"])
    .is("superseded_at", null)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  return existing?.id ? { id: existing.id as string, calibration: parseCalibration(existing.calibration) } : null;
}

async function ensureRubricVersion(
  s: Any,
  position: {
    id: string;
    organization_id: string;
    title?: string | null;
    requirements?: unknown;
    preferred_requirements?: unknown;
  },
  /** Calibration written onto a NEWLY minted version. Existing versions keep theirs. */
  defaultCalibration: EngineCalibration,
): Promise<{ id: string; calibration: EngineCalibration }> {
  const existing = await findGoverningRubric(s, position.id);
  if (existing) return existing;

  const { data: latest } = await s
    .from("rubric_versions")
    .select("version_number")
    .eq("position_id", position.id)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVersion = Number(latest?.version_number ?? 0) + 1;

  const requirements = Array.isArray(position.requirements) ? position.requirements : [];
  const preferred = Array.isArray(position.preferred_requirements)
    ? position.preferred_requirements
    : [];

  const { data: created, error } = await s
    .from("rubric_versions")
    .insert({
      position_id: position.id,
      organization_id: position.organization_id,
      version_number: nextVersion,
      status: "approved",
      label: `auto-v${nextVersion}`,
      dimensions: requirements,
      weights: {},
      anchors: {},
      qualifiers: preferred,
      calibration: serialiseCalibration(defaultCalibration),
      engine_version: defaultCalibration.engine_version,
      snapshot: {
        origin: "auto-from-position-requirements",
        position_title: position.title ?? null,
        requirements,
        preferred_requirements: preferred,
        captured_at: new Date().toISOString(),
      },
      approved_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !created?.id) {
    // Losing the race against a concurrent run is fine — re-read.
    const { data: retry } = await s
      .from("rubric_versions")
      .select("id,calibration")
      .eq("position_id", position.id)
      .in("status", ["approved", "active"])
      .is("superseded_at", null)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (retry?.id) {
      return { id: retry.id as string, calibration: parseCalibration(retry.calibration) };
    }
    throw new Error(`rubric_version_unavailable:${error?.message ?? "insert_failed"}`);
  }
  return { id: created.id as string, calibration: defaultCalibration };
}



/**
 * Role family for calibration lookup. Uses the same SQL classifier the rest of
 * the platform uses so the family recorded on a run matches reporting.
 */
async function resolveRoleFamily(s: Any, title: string | null): Promise<string | null> {
  if (!title) return null;
  try {
    const { data, error } = await s.rpc("role_family_of", { _title: title });
    if (error) return null;
    return typeof data === "string" && data.trim() ? data.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

async function acquireLock(s: Any, matchId: string, trace_id: string): Promise<boolean> {
  // Atomic "acquire" — transition the state to `scoring` only if not already there.
  // Prevents two concurrent scoring runs on the same match.
  const { data, error } = await s
    .from("candidate_matches")
    .update({ processing_state: "scoring", last_processing_trace_id: trace_id })
    .eq("id", matchId)
    .neq("processing_state", "scoring")
    .select("id")
    .maybeSingle();
  return !error && !!data?.id;
}

async function releaseLock(s: Any, matchId: string, nextState: string, trace_id: string, err?: { code: string; message: string }) {
  const { writeProcessingState } = await import("./processing-state.server");
  await writeProcessingState(s, matchId, nextState, {
    trace_id,
    code: err?.code ?? null,
    message: err?.message ?? null,
  });
}

async function recordJob(
  s: Any, matchId: string, status: "completed" | "failed", trace_id: string,
  attempt: number, err?: { code: string; message: string },
) {
  await s.from("processing_jobs").insert({
    entity_type: "candidate_match",
    entity_id: matchId,
    job_type: "score",
    status,
    attempts: attempt,
    error_code: err?.code ?? null,
    error_message: err?.message ?? null,
    trace_id,
    started_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  });
}

/**
 * The engine's eligibility_checks rows for one result, and the eligibility
 * they decide. Shared by a scored run and the no-dated-roles path (which
 * writes no run but still records the dealbreaker checks and the
 * unverified-claim flags, and still honours the recruiter's decisions).
 *
 * F-008: eligibility comes from dealbreaker answers only. A "no" to any other
 * question is weighed by the scorer, never a gate: reading every misaligned
 * yes/no answer here marked candidates ineligible for a nice-to-have (no
 * Arabic on a role where Arabic is preferred).
 *
 * A recruiter decision (recruiter_review:*) always wins: 'failed' is
 * not_eligible whatever the answers, 'excepted' or 'passed' lifts that
 * dealbreaker answer. Those rows are read here, never written or deleted. The
 * engine's own rows are disq:* (a dealbreaker that disqualifies) and
 * screening_claim_unverified:* (a "yes" the CV does not back: a flag for
 * review with status 'unknown', never a gate).
 */
async function writeEngineChecks(
  s: Any,
  matchId: string,
  ctx: Awaited<ReturnType<typeof loadInputs>>,
  raw: ScoringResult,
) {
  const decision = resolveScoredEligibility({
    disqualifying_answers: raw.disqualifying_answers,
    eligibility_checks: ctx.eligibilityChecks,
  });
  const checks = engineCheckRows(raw).map((c) => ({
    ...c,
    candidate_match_id: matchId,
    organization_id: ctx.match.organization_id,
    position_id: ctx.match.position_id,
    updated_at: new Date().toISOString(),
  }));
  if (checks.length > 0) {
    const { error: checkErr } = await s
      .from("eligibility_checks")
      .upsert(checks, { onConflict: "candidate_match_id,qualifier_key" });
    if (checkErr) throw new Error(`eligibility_check_write_failed: ${checkErr.message}`);
  }
  // A dealbreaker answer that no longer disqualifies (the question was
  // changed, the answer corrected, or a recruiter lifted it) and a claim the
  // CV now backs (or a recruiter decided on) must not leave their rows behind.
  const keep = checks.map((c) => c.qualifier_key);
  for (const prefix of ENGINE_CHECK_KEY_PREFIXES) {
    let stale = s
      .from("eligibility_checks")
      .delete()
      .eq("candidate_match_id", matchId)
      .like("qualifier_key", `${prefix}%`);
    if (keep.length > 0) stale = stale.not("qualifier_key", "in", `(${keep.map((k) => `"${k}"`).join(",")})`);
    await stale;
  }
  return decision;
}

async function auditEligibilityChange(
  s: Any,
  matchId: string,
  ctx: Awaited<ReturnType<typeof loadInputs>>,
  decision: ReturnType<typeof resolveScoredEligibility>,
  trace_id: string,
) {
  if ((ctx.match as Any).eligibility_status === decision.status) return;
  await s.from("audit_events").insert({
    organization_id: ctx.match.organization_id,
    entity_type: "candidate_match",
    entity_id: matchId,
    action: "scoring.eligibility_changed",
    before_state: { eligibility_status: (ctx.match as Any).eligibility_status ?? null } as unknown as Json,
    after_state: { eligibility_status: decision.status, position_id: ctx.match.position_id, checks: decision.decided_by } as unknown as Json,
    trace_id,
  });
}


export type ScoringPreview =
  | { ok: false; match_id: string; reason: string }
  | {
      ok: true;
      match_id: string;
      engine_version: string;
      /** True when a completed run already has exactly these inputs under this rubric. */
      inputs_unchanged: boolean;
      machine: { score: number; fit_label: string; statuses: Record<string, string> };
      /** Present when a recruiter's review is on record: what the match would show. */
      reviewed: { score: number; statuses: Record<string, string>; kept: number; followed_machine: number } | null;
      /** The score every list would show after a re-score. */
      shown_score: number;
      eligibility: string;
    };

/**
 * What a re-score would say today, without writing anything.
 *
 * The same inputs executeScoring loads, the same engine call and the same
 * reconciliation, under the rubric version that governs the role now; then the
 * recruiter's review on record, put back by the same plan a real re-score
 * uses. No run, lock, check, audit row or rubric version is written, so a
 * whole role can be previewed before anyone decides to re-score it.
 */
export async function previewScoring(matchId: string): Promise<ScoringPreview> {
  const s = await getAdmin();
  let ctx: Awaited<ReturnType<typeof loadInputs>>;
  try {
    ctx = await loadInputs(matchId);
  } catch (e) {
    return { ok: false, match_id: matchId, reason: (e as Error)?.message ?? "inputs_unreadable" };
  }
  if (!ctx.position) return { ok: false, match_id: matchId, reason: "position_not_found" };
  if (!ctx.cvFile) return { ok: false, match_id: matchId, reason: "cv_file_missing" };
  if (ctx.requirements.length === 0) return { ok: false, match_id: matchId, reason: "requirements_missing" };
  const cvText: string = ctx.cvFile.extracted_text ?? "";
  if (cvText.length < 60) return { ok: false, match_id: matchId, reason: "cv_unparsed" };
  const scoringMode = ((ctx.position as Any).scoring_mode as string | null) ?? "standard";
  if (scoringMode !== "relocation_volume" && !employmentHistorySource(cvText, ctx.profile)) {
    return { ok: false, match_id: matchId, reason: "cv_employment_history_missing" };
  }

  const roleFamily = await resolveRoleFamily(s, ctx.position.title ?? null);
  // Read-only: the governing version as it stands, or the defaults a first
  // score would mint. Nothing is minted here.
  const governing = await findGoverningRubric(s, ctx.match.position_id);
  const calibration = governing?.calibration ?? resolveCalibration(roleFamily);
  const raw = scoreCandidate({
    cv_text: cvText,
    requirements: ctx.requirements,
    screening: ctx.screening,
    candidate_location:
      [ctx.profile?.location, ctx.profile?.city, ctx.profile?.country].filter(Boolean).join(", ") ||
      null,
    role_context: ctx.roleContext,
    calibration,
    eligibility_checks: ctx.eligibilityChecks,
    scoring_mode: scoringMode,
    profile_text: ctx.profileText,
  });
  const rec = reconcile(raw);
  if (!rec.reconciled) {
    return { ok: false, match_id: matchId, reason: `reconciliation_failed:${rec.mismatch}` };
  }

  let inputsUnchanged = false;
  if (governing?.id) {
    const { data: same } = await s
      .from("score_runs")
      .select("id")
      .eq("candidate_match_id", matchId)
      .eq("input_hash", raw.input_hash)
      .eq("rubric_version_id", governing.id)
      .eq("status", "completed")
      .limit(1)
      .maybeSingle();
    inputsUnchanged = Boolean(same?.id);
  }

  const statusesOf = (rows: ReadonlyArray<{ id: string; status: string }>) =>
    Object.fromEntries(rows.map((r) => [r.id, r.status]));
  const { previewReviewOnResult } = await import("./scoring/human-adjusted-run.server");
  const review = await previewReviewOnResult({
    matchId,
    result: {
      ...raw,
      calibration: serialiseCalibration(calibration),
      applied_caps: rec.applied_caps,
    },
    fitLabel: raw.fit_label,
    db: s,
  });
  const decision = resolveScoredEligibility({
    disqualifying_answers: raw.disqualifying_answers,
    eligibility_checks: ctx.eligibilityChecks,
  });
  return {
    ok: true,
    match_id: matchId,
    engine_version: raw.engine_version,
    inputs_unchanged: inputsUnchanged,
    machine: {
      score: raw.score,
      fit_label: raw.fit_label,
      statuses: statusesOf(raw.requirement_assessment),
    },
    reviewed: review.reviewed
      ? {
          score: review.final_score,
          statuses: statusesOf(review.assessment),
          kept: review.kept,
          followed_machine: review.followed_machine,
        }
      : null,
    shown_score: review.reviewed ? review.final_score : raw.score,
    eligibility: decision.status,
  };
}

/**
 * Canonical scoring entry point.
 *
 * @param matchId the specific candidate_match to score (identity = matchId).
 * @param opts.force  ignore the "already-terminal" short-circuit.
 * @param opts.reason human/system reason recorded on the trace.
 * @param opts.actor_user_id logged in processing_jobs when triggered by staff.
 */
export async function executeScoring(
  matchId: string,
  opts: { force?: boolean; reason?: string; actor_user_id?: string | null; trace_id?: string } = {},
): Promise<ExecuteScoringOutcome> {
  const s = await getAdmin();
  const trace_id = opts.trace_id ?? newScoringTraceId();

  // 1) Readiness — one round-trip, precise blockers.
  const readiness = await checkScoringReadiness(matchId);
  if (!readiness.ok) {
    if (readiness.blockers.some((code) => ["cv_missing", "cv_file_missing", "cv_unparsed"].includes(code))) {
      await s.from("candidate_matches").update({ current_score_run_id: null }).eq("id", matchId);
    }
    await releaseLock(s, matchId, "manual_review_required", trace_id, {
      code: "readiness_blocked",
      message: readiness.blockers.join(","),
    });
    await recordJob(s, matchId, "failed", trace_id, 1, {
      code: "readiness_blocked", message: readiness.blockers.join(","),
    });
    return {
      ok: false, match_id: matchId, trace_id,
      final_state: "manual_review_required",
      blockers: readiness.blockers,
      code: "readiness_blocked",
      message: `Blocked: ${readiness.blockers.join(", ")}`,
    };
  }

  // 2) Idempotency short-circuit.
  const { data: current } = await s
    .from("candidate_matches")
    .select("processing_state,current_score_run_id,position_id")
    .eq("id", matchId).maybeSingle();
  if (!opts.force && current?.processing_state === "scored" && current.current_score_run_id) {
    return {
      ok: true, run_id: current.current_score_run_id, match_id: matchId, trace_id,
      final_state: "scored", reused: true, score: -1,
    };
  }

  // 3) Concurrency lock.
  const locked = await acquireLock(s, matchId, trace_id);
  if (!locked) {
    return {
      ok: false, match_id: matchId, trace_id,
      final_state: "manual_review_required",
      blockers: ["concurrent_scoring_lock"],
      code: "concurrent_scoring_lock",
      message: "Another scoring run is already in progress for this match.",
    };
  }

  try {
    // 4) Load inputs strictly from the match's own IDs.
    const ctx = await loadInputs(matchId);
    if (!ctx.position || !ctx.cvFile) {
      throw new Error(!ctx.position ? "position_not_found" : "cv_file_missing");
    }
    if (ctx.position.organization_id !== ctx.match.organization_id) {
      throw new Error("tenant_mismatch");
    }
    if (ctx.requirements.length === 0) throw new Error("requirements_missing");

    const cvText: string = ctx.cvFile.extracted_text ?? "";
    if (cvText.length < 60) throw new Error("cv_unparsed");
    const scoringMode = ((ctx.position as Any).scoring_mode as string | null) ?? "standard";
    // Relocation-first roles score from the screening answers, so a CV with
    // no dated jobs is still assessed (positions.scoring_mode).
    const employmentSource = employmentHistorySource(cvText, ctx.profile);
    if (scoringMode !== "relocation_volume" && !employmentSource) {
      // No score run without dated roles, but the screening answers and the
      // recruiter's decisions still decide eligibility, and a dealbreaker
      // "yes" the CV gives no evidence for is still flagged for the
      // recruiter. Read-only on the rubric: nothing is minted here.
      try {
        const roleFamily = await resolveRoleFamily(s, ctx.position.title ?? null);
        const governing = await findGoverningRubric(s, ctx.match.position_id);
        const flagsOnly = scoreCandidate({
          cv_text: cvText,
          requirements: ctx.requirements,
          screening: ctx.screening,
          candidate_location: [ctx.profile?.location, ctx.profile?.city, ctx.profile?.country].filter(Boolean).join(", ") || null,
          calibration: governing?.calibration ?? resolveCalibration(roleFamily),
          eligibility_checks: ctx.eligibilityChecks,
          profile_text: ctx.profileText,
        });
        const decision = await writeEngineChecks(s, matchId, ctx, flagsOnly);
        await s
          .from("candidate_matches")
          .update({ eligibility_status: decision.status, eligibility_updated_at: new Date().toISOString() })
          .eq("id", matchId);
        await auditEligibilityChange(s, matchId, ctx, decision, trace_id);
      } catch (e) {
        // The document is still incomplete; the outcome below stands.
        console.error("[scoring] no_dated_roles eligibility write failed", matchId, (e as Error)?.message);
      }
      await s.from("candidate_matches").update({ current_score_run_id: null }).eq("id", matchId);
      await releaseLock(s, matchId, "manual_review_required", trace_id, {
        code: "cv_employment_history_missing",
        message: "Manual review required - incomplete document. The CV has no dated employment history.",
      });
      // Parked here, not only in the pipeline: a rescore from the review
      // center or a bulk recompute must leave the same admin task.
      await ensureUnscoredReviewTask(s, {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [{ step: "score", ok: false }],
      });
      return { ok: false, match_id: matchId, trace_id, final_state: "manual_review_required",
        blockers: ["cv_employment_history_missing"], code: "cv_employment_history_missing",
        message: "A complete CV with dated roles is required before assessment." };
    }

    // 5) Resolve the governing rubric version FIRST: it owns the calibration,
    //    so every constant behind the number is stored alongside the criteria
    //    and a run replays from its rubric version plus its inputs. Role-family
    //    defaults only apply when a brand-new version is minted here.
    const roleFamily = await resolveRoleFamily(s, ctx.position.title ?? null);
    const rubric = await ensureRubricVersion(
      s,
      {
        id: ctx.match.position_id,
        organization_id: ctx.match.organization_id,
        title: ctx.position.title ?? null,
        requirements: (ctx.position as Any).requirements,
        preferred_requirements: (ctx.position as Any).preferred_requirements,
      },
      resolveCalibration(roleFamily),
    );
    const rubricVersionId = rubric.id;
    const calibration = rubric.calibration;

    // 6) Score with the rubric's own calibration.
    const raw = scoreCandidate({
      cv_text: cvText,
      requirements: ctx.requirements,
      screening: ctx.screening,
      candidate_location: [ctx.profile?.location, ctx.profile?.city, ctx.profile?.country].filter(Boolean).join(", ") || null,
      role_context: ctx.roleContext,
      calibration,
      eligibility_checks: ctx.eligibilityChecks,
      scoring_mode: scoringMode,
      profile_text: ctx.profileText,
    });

    // 7) Reconcile caps.
    const rec = reconcile(raw);
    if (!rec.reconciled) {
      throw new Error(`reconciliation_failed:${rec.mismatch}`);
    }

    // 8) Reuse: identical inputs AND the same governing rubric version means the
    //    answer cannot differ, so we point at the existing run instead of
    //    inserting a duplicate.
    const { data: activeDup } = await s.from("score_runs")
      .select("id,score,fit_label")
      .eq("candidate_match_id", matchId)
      .eq("input_hash", raw.input_hash)
      .eq("rubric_version_id", rubricVersionId)
      .eq("status", "completed")
      .is("superseded_at", null)
      // Earliest wins, so the reused run stays stable across repeat calls.
      .order("completed_at", { ascending: true })
      .limit(1).maybeSingle();
    // The machine run under the current reviewed run counts too: a recruiter's
    // review superseded it, not a change of inputs. Without this, every
    // re-score of a reviewed candidate would write a new pair of runs.
    let dup = activeDup as { id: string } | null;
    if (!dup?.id && (ctx.match as Any).current_score_run_id) {
      const { data: currentRun } = await s.from("score_runs")
        .select("id,evaluation_method,result")
        .eq("id", (ctx.match as Any).current_score_run_id)
        .maybeSingle();
      const underReview =
        currentRun?.evaluation_method === "human_adjusted"
          ? ((currentRun.result as Any)?.human_adjustment?.derived_from_run_id as string | undefined)
          : undefined;
      if (underReview) {
        const { data: machineUnder } = await s.from("score_runs")
          .select("id")
          .eq("id", underReview)
          .eq("candidate_match_id", matchId)
          .eq("input_hash", raw.input_hash)
          .eq("rubric_version_id", rubricVersionId)
          .eq("status", "completed")
          .maybeSingle();
        if (machineUnder?.id) dup = machineUnder as { id: string };
      }
    }

    let runId: string;
    let reused = false;
    if (dup?.id && !opts.force) {
      runId = dup.id;
      reused = true;
    } else {
      const explanation = buildExplanation(raw, rec.applied_caps);
      const enrichedResult = {
        ...raw,
        ...(employmentSource === "recruiter_verified_profile" ? {
          employment_history_source: employmentSource,
          employment_history_note: "employment dates: recruiter-verified profile",
        } : {}),
        blueprint_version: SCORING_BLUEPRINT_VERSION,
        rubric_version_id: rubricVersionId,
        calibration_version: calibration.calibration_version,
        calibration: serialiseCalibration(calibration),
        role_family: roleFamily,
        // Inputs are stored verbatim so `replayScoreRun` can recompute this
        // exact score from the run alone. Runs are staff-only by RLS.
        inputs: buildReplaySnapshot({
          cv_text: cvText,
          requirements: ctx.requirements,
          screening: ctx.screening,
          role_family: roleFamily,
          role_context: ctx.roleContext,
          recruiter_exceptions: raw.recruiter_exceptions.map((x) => x.question_id),
          reviewed_claims: raw.reviewed_screening_claims,
          scoring_mode: scoringMode,
          profile_text: ctx.profileText,
          candidate_location: [ctx.profile?.location, ctx.profile?.city, ctx.profile?.country].filter(Boolean).join(", ") || null,
        }),
        evaluation_method: EVALUATION_METHOD,
        applied_caps: rec.applied_caps,
        reconciliation: {
          raw_computed: rec.raw,
          raw_declared: raw.raw_score,
          final_computed: rec.computed,
          final_declared: raw.score,
          applied_cap: rec.applied_cap,
          cap_reasons: rec.applied_caps.map((c) => c.reason),
          ok: true,
        },
        actor_user_id: opts.actor_user_id ?? null,
        reason: opts.reason ?? null,
        identity: {
          match_id: matchId,
          position_id: ctx.match.position_id,
          candidate_profile_id: ctx.match.candidate_profile_id,
          application_id: ctx.match.application_id,
          organization_id: ctx.match.organization_id,
        },
      };
      runId = randomUUID();

      // Supersede any existing active run for this match before inserting the
      // new one. The partial unique indexes on score_runs only allow one active
      // completed run per match, so we must flip the old row to inactive first.
      // The immutability trigger only permits the superseded_at column to change,
      // so superseded_by_run_id / reason are left null.
      const { data: activeRuns } = await s
        .from("score_runs")
        .select("id")
        .eq("candidate_match_id", matchId)
        .eq("status", "completed")
        .is("superseded_at", null);
      if (activeRuns && activeRuns.length > 0) {
        const { error: supErr } = await s
          .from("score_runs")
          .update({ superseded_at: new Date().toISOString() })
          .in("id", activeRuns.map((r: { id: string }) => r.id));
        if (supErr) throw new Error(`score_supersede_failed: ${supErr.message}`);
      }

      const { data: run, error: runErr } = await s.from("score_runs").insert({
        id: runId,
        candidate_match_id: matchId,
        position_id: ctx.match.position_id,
        application_id: ctx.match.application_id,
        candidate_profile_id: ctx.match.candidate_profile_id,
        candidate_submission_id: ctx.match.application_id,
        organization_id: ctx.match.organization_id,
        blueprint_version: SCORING_BLUEPRINT_VERSION,
        rubric_version_id: rubricVersionId,
        raw_score: raw.raw_score,
        applied_cap: rec.applied_cap,
        cap_reason: rec.applied_caps.length
          ? rec.applied_caps.map((c) => c.reason).join(" | ")
          : null,
        final_score: raw.score,
        evaluation_method: EVALUATION_METHOD,
        fit_band: raw.fit_label,
        engine_version: ENGINE_VERSION,
        score: raw.score,
        confidence: raw.overall_confidence,
        evidence_confidence: raw.evidence_confidence,
        status: "completed",
        explanation,
        evidence: raw.evidence as unknown as Json,
        requirement_coverage: {
          must_have: raw.category_breakdown.must_have,
          preferred: raw.category_breakdown.preferred,
          screening_alignment: raw.category_breakdown.screening_alignment,
          category_weights: raw.category_weights,
          requirement_assessment: raw.requirement_assessment,
        } as unknown as Json,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        trace_id,
        result: enrichedResult as unknown as Json,
        fit_label: raw.fit_label,
        must_have_coverage: raw.must_have_coverage,
        preferred_coverage: raw.preferred_coverage,
        contradiction_status: raw.contradiction_status,
        input_hash: raw.input_hash,
      }).select("id").single();

      if (runErr || !run) throw new Error(runErr?.message ?? "score_insert_failed");
    }


    // A recruiter's review survives the re-score. The stored verdicts go back
    // on top of this machine run here, in the same job, and the match is only
    // ever pointed at the reviewed run: no surface shows the bare machine
    // score in between. If putting the review back fails, the previous
    // reviewed run stays current and the match is flagged for staff; the
    // machine score is never the silent fallback.
    let currentRunId: string | null = runId;
    // The score the match now shows: the reviewed run's when a review is on
    // record, the machine's otherwise. Callers quote this number back to
    // staff, so it has to be the one every list and card reads.
    let currentScore: number = raw.score;
    let reapplyError: string | null = null;
    try {
      const { reapplyHumanReview } = await import("./scoring/human-adjusted-run.server");
      const review = await reapplyHumanReview({ matchId, machineRunId: runId, traceId: trace_id, db: s });
      if (review.status !== "none") {
        currentRunId = review.run_id;
        currentScore = review.final_score;
      }
    } catch (e) {
      reapplyError = (e as Error)?.message ?? "human_reapply_failed";
      currentRunId = null;
      console.error("[scoring] review re-apply failed", matchId, reapplyError);
    }

    // F-008: eligibility comes from dealbreaker answers and recruiter
    // decisions only (writeEngineChecks).
    const decision = await writeEngineChecks(s, matchId, ctx, raw);
    await s
      .from("candidate_matches")
      .update({
        ...(currentRunId ? { current_score_run_id: currentRunId } : {}),
        eligibility_status: decision.status,
        eligibility_updated_at: new Date().toISOString(),
        ...(reused ? {} : { evidence_confidence: raw.evidence_confidence }),
      })
      .eq("id", matchId);
    await auditEligibilityChange(s, matchId, ctx, decision, trace_id);

    if (reapplyError) {
      await releaseLock(s, matchId, "manual_review_required", trace_id, {
        code: "human_reapply_failed",
        message: `The recruiter's review could not be put back after a re-score (${reapplyError}). The previous reviewed score is still shown.`,
      });
      await recordJob(s, matchId, "failed", trace_id, 1, {
        code: "human_reapply_failed", message: reapplyError,
      });
      return {
        ok: false, match_id: matchId, trace_id,
        final_state: "manual_review_required", blockers: ["human_reapply_failed"],
        code: "human_reapply_failed", message: reapplyError,
      };
    }

    if ((ctx.match as Any).score_stale) {
      await notifyRescoreBatchIfDone(s, ctx.match.position_id, ctx.match.organization_id, matchId).catch((e) =>
        console.error("[scoring] rescore batch notify failed", (e as Error)?.message),
      );
    }

    const finalState: "scored" | "manual_review_required" =
      raw.contradiction_status === "disqualifying_answer" ||
      raw.overall_confidence < calibration.manual_review_confidence
        ? "manual_review_required"
        : "scored";

    await releaseLock(s, matchId, finalState, trace_id);
    await recordJob(s, matchId, "completed", trace_id, 1);

    // A completed run describes today's facts: the staleness record is cleared
    // so no surface keeps warning about a change that has now been accounted
    // for.
    //
    // This covers the `reused` branch as well, and must. Reuse is only taken
    // when input_hash AND rubric_version_id both match an active completed run
    // — and computeInputHash covers engine_version, calibration_version,
    // cv_text, requirements and screening. Identical on all of those plus the
    // same governing rubric means the stored number IS the current answer.
    //
    // Skipping the clear here is why a match flagged stale for a reason that
    // does not move input_hash — `evidence_changed`
    // (evidence/completeness.functions.ts) or `evidence_refreshed`
    // (pipeline-runner.server.ts) — could never leave the stale set: the
    // nightly reconciler re-queued it, the drain re-ran it, scoring reused the
    // run, the flag survived, and the loop repeated every 6h forever
    // (TF-A-025).
    const { clearScoreStaleness } = await import("./scoring/freshness-reconcile.server");
    await clearScoreStaleness(matchId);

    return {
      ok: true, run_id: currentRunId ?? runId, match_id: matchId, trace_id,
      final_state: finalState, reused, score: currentScore,
    };
  } catch (err) {
    const msg = (err as Error).message ?? "engine_error";
    await releaseLock(s, matchId, "failed", trace_id, { code: "engine_error", message: msg });
    await recordJob(s, matchId, "failed", trace_id, 1, { code: "engine_error", message: msg });
    return {
      ok: false, match_id: matchId, trace_id,
      final_state: "failed", blockers: [msg], code: "engine_error", message: msg,
    };
  }
}

export { SCREENING_BY_RECRUITER_NOTE };

export function buildExplanation(r: ScoringResult, caps: Array<{ reason: string; cap: number }>): string {
  // The engine's fit_label uses its own vocabulary (strong_fit /
  // worth_considering / not_a_fit) while every surface bands the NUMBER
  // through the canonical table. Leading with the raw label produced
  // "worth considering — score 82.9/100" under a header reading
  // "83 · Strong" (audit #4, M3). One band table, one word.
  const parts = [
    // The header shows a whole number, so the sentence beneath it must too:
    // "Strong — score 82.9/100" sat under a header reading "83", and
    // "Not recommended — score 45.7/100" under "46" (audit #6, A6-25). The
    // engine keeps its precision; only the sentence rounds.
    `${classifyScoreBand(r.score).label} — score ${Math.round(r.score)}/100`,
    `must-have coverage ${(r.must_have_coverage * 100).toFixed(0)}%`,
    `preferred coverage ${(r.preferred_coverage * 100).toFixed(0)}%`,
  ];
  if (caps.length) parts.push(`caps: ${caps.map((c) => `${c.reason}→${(c.cap * 100).toFixed(0)}`).join(", ")}`);
  if (r.strengths[0]) parts.push(`+ ${r.strengths[0]}`);
  if (r.concerns[0]) parts.push(`− ${r.concerns[0]}`);
  // Who gave the answers, and whose dates were used (v1.8.0).
  if ((r.screening_source?.recruiter_on_behalf ?? 0) > 0) {
    parts.push(SCREENING_BY_RECRUITER_NOTE);
  }
  if (r.profile_evidence?.note) parts.push(r.profile_evidence.note);
  return parts.join(" · ");
}

/** Publish gate. Called before flipping approved_score_run_id / client_visibility. */
export async function assertPublishGate(matchId: string, runId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const s = await getAdmin();
  const [{ data: match }, { data: run }] = await Promise.all([
    s.from("candidate_matches").select("id,position_id,organization_id").eq("id", matchId).maybeSingle(),
    s.from("score_runs").select("id,candidate_match_id,position_id,status,evidence,contradiction_status").eq("id", runId).maybeSingle(),
  ]);
  if (!match) return { ok: false, reason: "match_not_found" };
  if (!run) return { ok: false, reason: "run_not_found" };
  if (run.candidate_match_id !== match.id) return { ok: false, reason: "run_belongs_to_other_match" };
  if (run.position_id !== match.position_id) return { ok: false, reason: "run_position_mismatch" };
  if (run.status !== "completed") return { ok: false, reason: `run_status:${run.status}` };
  // Evidence array may be empty when extraction returned nothing structured;
  // admin is exercising manual judgement here, so we don't block on it.
  void run.evidence;
  if (run.contradiction_status === "disqualifying_answer") {
    const { data: excepted, error } = await s.rpc("has_capped_publication_exception", { _match_id: matchId, _run_id: runId });
    if (error || excepted !== true) return { ok: false, reason: "disqualifying_contradiction" };
  }
  return { ok: true };
}


/**
 * B2: once the last queued match of a requirement-change batch is rescored,
 * tell platform staff "N rescored, M changed eligibility". One notice per batch.
 */
async function notifyRescoreBatchIfDone(s: Any, positionId: string, orgId: string, justScored: string) {
  const { data: batch } = await s.from("audit_events").select("id,created_at")
    .eq("entity_type", "position").eq("entity_id", positionId)
    .eq("action", "scoring.requirements_rescore_batch")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!batch) return;
  const { count: pending } = await s.from("candidate_matches").select("id", { count: "exact", head: true })
    .eq("position_id", positionId).neq("id", justScored)
    .in("processing_state", ["queued", "parsing", "enriching", "scoring", "ready_to_score"]);
  if ((pending ?? 0) > 0) return;
  const { data: already } = await s.from("audit_events").select("id")
    .eq("entity_type", "position").eq("entity_id", positionId)
    .eq("action", "scoring.requirements_rescore_notified").gte("created_at", batch.created_at).limit(1);
  if (already && already.length) return;
  const { count: rescored } = await s.from("score_runs").select("id", { count: "exact", head: true })
    .eq("position_id", positionId).gte("created_at", batch.created_at);
  const { count: changed } = await s.from("audit_events").select("id", { count: "exact", head: true })
    .eq("action", "scoring.eligibility_changed").contains("after_state", { position_id: positionId })
    .gte("created_at", batch.created_at);
  await s.from("audit_events").insert({
    organization_id: orgId, entity_type: "position", entity_id: positionId,
    action: "scoring.requirements_rescore_notified",
    after_state: { rescored: rescored ?? 0, eligibility_changed: changed ?? 0, batch_id: batch.id },
  });
  await s.rpc("notify_platform_staff", {
    _organization_id: orgId,
    _event_type: "scoring_completed",
    _title: "Candidates rescored after a criteria change",
    _body: `${rescored ?? 0} rescored, ${changed ?? 0} changed eligibility.`,
    _link_path: `/admin/positions/${positionId}`,
  });
}
