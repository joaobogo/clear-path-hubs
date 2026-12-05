// Automatic CV pipeline runner. Server-only.
// Progresses a candidate_match through:
//   parse → hydrate → enrich → score
// Every step is idempotent, records a processing_jobs row, and updates
// candidate_matches.processing_state so the Admin dashboard reflects
// progress without any drawer being opened.

import { extractCvText, isFlattenedCvText } from "./cv-extractor.server";
import { hydrateProfileFromCv } from "./cv-hydration.server";
import { parseCvFacts, isGarbageCvText } from "./cv/parse-facts";
import {
  PROFILE_BACKFILL_COLUMNS,
  planProfileBackfill,
  writeProfileBackfill,
} from "./cv/profile-backfill";
import { decideStateAfterEnrichment } from "./scoring/enrichment-state-policy";
import { ENGINE_VERSION, type ScreeningAnswer } from "./scoring-engine.server";
import { executeScoring } from "./scoring-service.server";
import {
  briefingEmployer,
  generateCandidateInsights,
  type CandidateInsights,
} from "./candidate-insights.server";
import {
  carryForwardInsights,
  recruiterBriefingStillCurrent,
  type PriorEvidenceRow,
} from "./evidence/carry-forward-insights";
import { THIN_CV_CHARS, needsExtractionRetry, storedTextNeedsReread } from "./cv/unscored-review";
import { ensureUnscoredReviewTask } from "./cv/unscored-review.server";
import { isScreeningAnswersJob } from "./candidate/screening-invite";
import type { Json } from "@/integrations/supabase/types";

type State =
  | "queued"
  | "parsing"
  | "ocr_required"
  | "parsed"
  | "enriching"
  | "ready_to_score"
  | "scoring"
  | "scored"
  | "manual_review_required"
  | "provider_blocked"
  | "failed";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function newTraceId() {
  return `pl_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Any;
}

async function setState(
  s: Any,
  matchId: string,
  state: State,
  opts: { trace_id?: string; code?: string | null; message?: string | null } = {},
) {
  const { writeProcessingState } = await import("./processing-state.server");
  await writeProcessingState(s, matchId, state, opts);
}

async function recordJob(
  s: Any,
  matchId: string,
  jobType: string,
  status: "completed" | "failed",
  trace_id: string,
  err?: { code: string; message: string },
  attempt = 1,
) {
  await s.from("processing_jobs").insert({
    entity_type: "candidate_match",
    entity_id: matchId,
    job_type: jobType,
    status,
    attempts: attempt,
    error_code: err?.code ?? null,
    error_message: err?.message ?? null,
    trace_id,
    started_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  });
}

// Requirements are built inside the canonical scoring service now.
// This helper only remains to detect "no structured requirements" for the enrich gate.
function hasStructuredRequirements(pos: Any): boolean {
  const req = Array.isArray(pos?.requirements) ? pos.requirements : [];
  const pref = Array.isArray(pos?.preferred_requirements) ? pos.preferred_requirements : [];
  return req.length + pref.length > 0;
}

function buildScreening(rows: Any[]): ScreeningAnswer[] {
  return rows.map((r) => {
    const q = Array.isArray(r.screening_questions)
      ? r.screening_questions[0]
      : r.screening_questions;
    const value =
      r.answer && typeof r.answer === "object" && "value" in r.answer
        ? (r.answer as { value: unknown }).value
        : r.answer;
    return {
      question_id: r.question_id,
      question: q?.question ?? "",
      required: q?.required ?? false,
      answer_type: q?.answer_type ?? "text",
      value,
      disqualifying_condition: null,
    };
  });
}

// Requirements are stored either as plain strings or as objects.
const requirementText = (r: Any): string =>
  typeof r === "string"
    ? r.trim()
    : String(r?.text ?? r?.requirement ?? r?.title ?? r?.label ?? r?.name ?? "").trim();

// The briefing for this run. A recruiter-written briefing that still covers
// the role's requirements is kept without calling the AI; a failed generation
// keeps the match's previous briefing instead of writing null over it (see
// evidence/carry-forward-insights.ts).
async function resolveInsights(
  s: Any,
  matchId: string,
  position: Any,
  generate: () => Promise<{ insights: CandidateInsights | null; insights_error: string | null }>,
): Promise<{ insights: CandidateInsights | null; insights_error: string | null }> {
  const { data } = await s
    .from("candidate_evidence")
    .select("id,created_at,extracted")
    .eq("candidate_match_id", matchId)
    .order("created_at", { ascending: false })
    .limit(10);
  const previous = (data ?? []) as PriorEvidenceRow[];
  const requirementTexts = [
    ...(Array.isArray(position?.requirements) ? position.requirements : []),
    ...(Array.isArray(position?.preferred_requirements) ? position.preferred_requirements : []),
  ]
    .map(requirementText)
    .filter(Boolean);
  const kept = recruiterBriefingStillCurrent(previous, requirementTexts);
  if (kept)
    return { insights: kept.insights as unknown as CandidateInsights, insights_error: null };
  return carryForwardInsights(await generate(), previous);
}

// The confidential company a role hires for, when the client recruits on its
// behalf (position_hiring_company, staff only). Null when unset or unreadable:
// the briefing then names the client as the employer, as before.
async function loadHiringCompany(
  positionId: string | null | undefined,
): Promise<{ hiring_company_name: string; context_note: string | null } | null> {
  if (!positionId) return null;
  try {
    const s = await getAdmin();
    const { data } = await s
      .from("position_hiring_company")
      .select("hiring_company_name,context_note")
      .eq("position_id", positionId)
      .maybeSingle();
    return data?.hiring_company_name ? data : null;
  } catch {
    return null;
  }
}

// Best-effort LLM insights (narrative + per-requirement verdicts + screening
// analysis). Never throws — returns { insights, insights_error } so callers can
// merge into candidate_evidence.extracted.
async function buildInsights(args: {
  cvText: string;
  position: Any;
  organizationName: string;
  screening: ScreeningAnswer[];
}): Promise<{ insights: CandidateInsights | null; insights_error: string | null }> {
  const pos = args.position;
  if (!pos) return { insights: null, insights_error: "no_position" };
  // Requirements are stored either as plain strings ("5+ years of React") or as
  // objects. Both shapes must produce a requirement here, otherwise a role with
  // string requirements silently reports "no_requirements" and no evidence is
  // ever written up for its candidates.
  const reqs = [
    ...(Array.isArray(pos.requirements) ? pos.requirements : []).map((r: Any, i: number) => ({
      id: String((typeof r === "string" ? null : r?.id) ?? `must-${i}`),
      text: requirementText(r),
      required: true,
    })),
    ...(Array.isArray(pos.preferred_requirements) ? pos.preferred_requirements : []).map(
      (r: Any, i: number) => ({
        id: String((typeof r === "string" ? null : r?.id) ?? `pref-${i}`),
        text: requirementText(r),
        required: false,
      }),
    ),
  ].filter((r) => r.text);

  if (reqs.length === 0) return { insights: null, insights_error: "no_requirements" };

  const screening = args.screening.map((s) => ({
    question_id: s.question_id,
    question: s.question,
    required: s.required,
    answer_type: s.answer_type,
    answer:
      s.value == null
        ? ""
        : typeof s.value === "string"
          ? s.value
          : typeof s.value === "number" || typeof s.value === "boolean"
            ? String(s.value)
            : JSON.stringify(s.value).slice(0, 400),
  }));

  const hiringCompany = await loadHiringCompany(pos.id);

  try {
    const res = await generateCandidateInsights({
      cv_text: args.cvText,
      position: {
        title: pos.title ?? "",
        description: pos.description ?? null,
        ...briefingEmployer(args.organizationName, hiringCompany),
        requirements: reqs,
      },
      screening,
    });
    if (res.ok) return { insights: res.data, insights_error: null };
    return { insights: null, insights_error: res.reason };
  } catch (e) {
    return {
      insights: null,
      insights_error: (e as Error).message?.slice(0, 200) ?? "insights_failed",
    };
  }
}

export type PipelineOutcome = {
  match_id: string;
  trace_id: string;
  final_state: State;
  steps: Array<{ step: string; ok: boolean; note?: string }>;
};

async function loadCtx(s: Any, matchId: string) {
  const { data: match } = await s
    .from("candidate_matches")
    .select(
      "id,application_id,candidate_profile_id,position_id,organization_id,processing_state,processing_updated_at,current_score_run_id,organizations(name)",
    )
    .eq("id", matchId)
    .maybeSingle();
  if (!match) throw new Error(`match_not_found:${matchId}`);
  const [posRes, profRes, ansRes] = await Promise.all([
    s
      .from("positions")
      .select("id,status,requirements,preferred_requirements,title,description")
      .eq("id", match.position_id)
      .maybeSingle(),
    s
      .from("candidate_profiles")
      .select("id,current_cv_file_id,skills,experience,consent")
      .eq("id", match.candidate_profile_id)
      .maybeSingle(),
    s
      .from("application_answers")
      .select(
        "question_id,answer,screening_questions(question,answer_type,required,dealbreaker,preferred_answer)",
      )
      .eq("application_id", match.application_id),
  ]);
  const file = profRes.data?.current_cv_file_id
    ? (
        await s
          .from("files")
          .select(
            "id,storage_bucket,storage_path,mime_type,filename,extracted_text,ocr_used,extraction_attempts,parse_state",
          )
          .eq("id", profRes.data.current_cv_file_id)
          .maybeSingle()
      ).data
    : null;
  return {
    match,
    position: posRes.data,
    profile: profRes.data,
    file,
    answers: (ansRes.data ?? []) as Any[],
  };
}

const TRANSIENT_STATES = new Set(["parsing", "enriching", "scoring"]);

const MAX_ATTEMPTS = 3;

async function countRecentFailures(s: Any, matchId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await s
    .from("processing_jobs")
    .select("id", { count: "exact", head: true })
    .eq("entity_type", "candidate_match")
    .eq("entity_id", matchId)
    .eq("status", "failed")
    .gte("started_at", since);
  return count ?? 0;
}

/**
 * Terminal-state notification. Processing used to finish (or fail) in silence:
 * nothing ever emitted candidate_processing_completed or cv_parse_failed, so a
 * failed CV sat in the queue with no bell anywhere. One emit per match per
 * outcome — idempotency is by (event, scope).
 */
/**
 * "GGM.pdf, attempt 6" — the document, named the way the parse-failure desk
 * names it, so the feed and the queue describe one file the same way.
 */
async function parseFailureSubject(s: Any, match: Any): Promise<string | null> {
  const { attemptLabel } = await import("./notifications/subject-body");
  const cvFileId = match?.candidate_profiles?.current_cv_file_id as string | null | undefined;
  if (!cvFileId) return null;
  const { data: file } = await s
    .from("files")
    .select("filename,extraction_attempts")
    .eq("id", cvFileId)
    .maybeSingle();
  // No invented ceiling: the desk shows a bare attempt count, so this does too.
  return attemptLabel(
    (file?.filename as string | null) ?? null,
    (file?.extraction_attempts as number | null) ?? null,
    null,
  );
}

async function notifyPipelineOutcome(s: Any, outcome: PipelineOutcome) {
  const terminal =
    outcome.final_state === "scored"
      ? ("candidate_processing_completed" as const)
      : outcome.final_state === "failed" || outcome.final_state === "manual_review_required"
        ? ("cv_parse_failed" as const)
        : null;
  if (!terminal) return;
  try {
    const { data: match } = await s
      .from("candidate_matches")
      .select(
        "id, organization_id, position_id, application_id, candidate_profile_id, candidate_profiles(current_cv_file_id)",
      )
      .eq("id", outcome.match_id)
      .maybeSingle();
    // Name the document on the staff feed. Three unnamed "CV parsing failed"
    // items read as one problem repeated, and could not be reconciled against
    // a parse-failure queue of one (audit 1 Sep, F40). They were three
    // candidates: idempotency is per match, so the feed was accurate and
    // unreadable at the same time.
    //
    // The filename and the attempt count are read from `files` — the same row
    // and the same two columns /admin/parse-failures lists. Deriving a second
    // attempt counter here (countRecentFailures over processing_jobs is right
    // there and would have been easier) is how the feed and the desk would end
    // up reporting different numbers for one document, which is the defect
    // class this finding belongs to.
    const subject_label =
      terminal === "cv_parse_failed" ? await parseFailureSubject(s, match) : null;
    const { emitEventFromServer } = await import("./notifications.functions");
    await emitEventFromServer({
      event: terminal,
      scope: `pipeline:${outcome.match_id}:${terminal}`,
      organization_id: (match?.organization_id as string | null) ?? null,
      position_id: (match?.position_id as string | null) ?? null,
      application_id: (match?.application_id as string | null) ?? null,
      candidate_match_id: outcome.match_id,
      candidate_profile_id: (match?.candidate_profile_id as string | null) ?? null,
      link_path: `/admin/candidates/${outcome.match_id}`,
      subject_label,
    });
  } catch (e) {
    console.error("[pipeline] outcome notify failed", e);
  }
}

// Advisory-lock via checking transient state age: if another runner claimed
// this match <90s ago, skip to prevent duplicate concurrent work (retry storms).
export async function runPipelineForMatch(
  matchId: string,
  opts: { force?: boolean } = {},
): Promise<PipelineOutcome> {
  const outcome = await runPipelineForMatchInner(matchId, opts);
  const s = await getAdmin();
  await notifyPipelineOutcome(s, outcome);
  // A match the pipeline could not score always has one open admin task that
  // says why and what to do next (cv/unscored-review.server.ts).
  await ensureUnscoredReviewTask(s, outcome);
  return outcome;
}

async function runPipelineForMatchInner(
  matchId: string,
  opts: { force?: boolean } = {},
): Promise<PipelineOutcome> {
  const s = await getAdmin();
  const trace_id = newTraceId();
  const steps: PipelineOutcome["steps"] = [];
  let finalState: State = "queued";

  try {
    const ctx = await loadCtx(s, matchId);
    if (
      !opts.force &&
      (ctx.match.processing_state === "scored" ||
        ctx.match.processing_state === "manual_review_required")
    ) {
      return {
        match_id: matchId,
        trace_id,
        final_state: ctx.match.processing_state as State,
        steps: [{ step: "skip", ok: true, note: "already_terminal" }],
      };
    }
    // Duplicate-trigger guard: another worker holds this match.
    if (!opts.force && TRANSIENT_STATES.has(ctx.match.processing_state)) {
      const ageMs = ctx.match.processing_updated_at
        ? Date.now() - new Date(ctx.match.processing_updated_at).getTime()
        : Infinity;
      if (ageMs < 90_000) {
        return {
          match_id: matchId,
          trace_id,
          final_state: ctx.match.processing_state as State,
          steps: [{ step: "skip", ok: true, note: `locked_${Math.round(ageMs / 1000)}s` }],
        };
      }
    }
    // Retry-storm guard: too many recent failures → mark permanent, need admin.
    if (!opts.force) {
      const fails = await countRecentFailures(s, matchId);
      if (fails >= MAX_ATTEMPTS) {
        await setState(s, matchId, "manual_review_required", {
          trace_id,
          code: "max_attempts_exceeded",
          message: `Auto-processing failed ${fails} times in 24h — admin review required.`,
        });
        return {
          match_id: matchId,
          trace_id,
          final_state: "manual_review_required",
          steps: [{ step: "skip", ok: false, note: `max_attempts:${fails}` }],
        };
      }
    }

    // ─── PARSE ────────────────────────────────────────────────────────────────
    if (!ctx.file) {
      // No CV on file — nothing to retry. Mark for manual review and skip
      // recording a failed job (a new failed row on every retry pollutes the
      // Pipeline Health feed with the same unrecoverable error).
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "missing_usable_cv",
        message: "No CV on file — manual review required.",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [{ step: "parse", ok: false, note: "no_cv" }],
      };
    }

    await setState(s, matchId, "parsing", { trace_id });
    // File-level state machine: uploaded → queued → parsing → parsed |
    // review_required | failed. Retries are idempotent: re-running simply
    // re-enters `parsing` on the same canonical file, which is never mutated.
    const fileId = ctx.file.id;
    const setFile = async (patch: Record<string, unknown>) => {
      await s.from("files").update(patch).eq("id", fileId);
    };
    let cvText = ctx.file.extracted_text ?? "";
    // Stored text that is binary garbage must be re-extracted, not reused —
    // one CV's raw PDF bytes were scored 28.6 and quoted as evidence
    // (audit #3, finding 4).
    const hasScore = Boolean(ctx.match.current_score_run_id);
    if (
      !cvText ||
      cvText.length < 200 ||
      isGarbageCvText(cvText) ||
      isFlattenedCvText(cvText, ctx.file.ocr_used) ||
      // Thin text on a candidate never scored gets its one re-read.
      storedTextNeedsReread({
        chars: cvText.length,
        ocrUsed: Boolean(ctx.file.ocr_used),
        attempts: ctx.file.extraction_attempts ?? 0,
        hasScore,
      })
    ) {
      await setFile({
        parse_state: "parsing",
        parse_started_at: new Date().toISOString(),
        parse_error: null,
        parse_error_code: null,
      });
      const download = () =>
        s.storage.from(ctx.file.storage_bucket).download(ctx.file.storage_path);
      let dl = await download();
      // A failed read is retried once before anyone is asked to look at it.
      if (dl.error || !dl.data) dl = await download();
      if (dl.error || !dl.data) {
        const msg = dl.error?.message ?? "download_failed";
        await setFile({
          parse_state: "failed",
          parse_error_code: "storage_unreadable",
          parse_error: msg,
        });
        // A candidate never scored goes to a person (with a task); a scored
        // one keeps its score ("failed" + a live run is written as scored).
        const unreadState: State = hasScore ? "failed" : "manual_review_required";
        await setState(s, matchId, unreadState, {
          trace_id,
          code: "storage_unreadable",
          message: msg,
        });
        await recordJob(s, matchId, "parse", "failed", trace_id, {
          code: "cv_unreadable",
          message: msg,
        });
        return {
          match_id: matchId,
          trace_id,
          final_state: unreadState,
          steps: [{ step: "parse", ok: false, note: msg }],
        };
      }
      const bytes = new Uint8Array(await dl.data.arrayBuffer());
      const ext = await extractCvText(bytes, ctx.file.mime_type ?? "", ctx.file.filename ?? "");
      let ocrUsed = false;
      if (ext.needs_ocr && (ctx.file.extraction_attempts ?? 0) === 0) {
        try {
          const { readScannedCv } = await import("./cv-ocr.server");
          ext.text = await readScannedCv(bytes, ctx.file.filename ?? "cv.pdf");
          ext.chars = ext.text.length;
          ext.needs_ocr = false;
          ocrUsed = true;
          ext.reason = undefined;
        } catch (error) {
          ext.reason = error instanceof Error ? error.message : "Document reading failed.";
        }
      }
      // Thin or failed text is read once more, and only once: the count is the
      // file's extraction_attempts, and a retry is never a second OCR call.
      let attemptsThisRun = 1;
      const priorAttempts = ctx.file.extraction_attempts ?? 0;
      if (
        needsExtractionRetry({
          chars: (ext.text ?? "").length,
          needsOcr: ext.needs_ocr,
          garbage: (ext.text ?? "").length >= 60 && isGarbageCvText(ext.text ?? ""),
          ocrUsed,
          priorAttempts,
        })
      ) {
        attemptsThisRun = 2;
        const again = await download();
        if (!again.error && again.data) {
          const second = await extractCvText(
            new Uint8Array(await again.data.arrayBuffer()),
            ctx.file.mime_type ?? "",
            ctx.file.filename ?? "",
          );
          if (!second.needs_ocr && (second.text ?? "").length > (ext.text ?? "").length) {
            Object.assign(ext, second);
          }
        }
        steps.push({ step: "parse_retry", ok: true, note: `${(ext.text ?? "").length} chars` });
      }
      const linkedIn = ext.links?.find((link) =>
        /^https:\/\/(?:[a-z]+\.)?linkedin\.com\/in\//i.test(link),
      );
      if (linkedIn)
        await s
          .from("candidate_profiles")
          .update({ linkedin_url: linkedIn })
          .eq("id", ctx.match.candidate_profile_id)
          .is("linkedin_url", null);
      // Provenance: which extractor produced this text, when, and how many tries.
      await setFile({
        extracted_text: ext.text,
        extraction_completed_at: new Date().toISOString(),
        extraction_attempts: priorAttempts + attemptsThisRun,
        parser: ocrUsed ? "pdf_ocr" : ext.extractor,
        ocr_used: ocrUsed,
        parser_version: ENGINE_VERSION,
        page_count: ext.page_count ?? null,
      });
      cvText = ext.text;

      if (ext.needs_ocr) {
        const isUnreadable = ext.reason === "cv_unreadable" || ext.chars === 0;
        await setFile({
          parse_state: "review_required",
          parse_error_code: isUnreadable ? "cv_unreadable" : "text_layer_missing",
          parse_error:
            ext.reason ??
            (isUnreadable ? "Unreadable CV — OCR needed." : "Text layer missing — OCR needed."),
        });
        await setState(s, matchId, "ocr_required", {
          trace_id,
          code: isUnreadable ? "cv_unreadable" : "text_layer_missing",
          message:
            ext.reason ??
            (isUnreadable ? "Unreadable CV — OCR needed." : "Text layer missing — OCR needed."),
        });
        await recordJob(s, matchId, "parse", "completed", trace_id);
        return {
          match_id: matchId,
          trace_id,
          final_state: "ocr_required",
          steps: [{ step: "parse", ok: true, note: "ocr_required" }],
        };
      }
      // Fresh extraction that produced byte soup routes to OCR/manual review
      // — it must never reach scoring, let alone a client card.
      if (cvText.length >= 60 && isGarbageCvText(cvText)) {
        await setFile({
          parse_state: "review_required",
          parse_error_code: "cv_unreadable",
          parse_error: "Extracted text is unreadable (binary or encoding damage) — OCR needed.",
        });
        await setState(s, matchId, "ocr_required", {
          trace_id,
          code: "cv_unreadable",
          message: "Extracted text is unreadable (binary or encoding damage) — OCR needed.",
        });
        await recordJob(s, matchId, "parse", "completed", trace_id);
        return {
          match_id: matchId,
          trace_id,
          final_state: "ocr_required",
          steps: [{ step: "parse", ok: true, note: "garbage_text_ocr_required" }],
        };
      }
      if (!cvText || cvText.length < 60) {
        await setFile({
          parse_state: "failed",
          parse_error_code: "extract_empty",
          parse_error: ext.reason ?? `Unable to extract text (${ext.extractor}).`,
        });
        // Read twice and still empty: a person decides (an admin task is
        // opened by runPipelineForMatch). Not "failed": nothing will retry it.
        const emptyState: State = hasScore ? "failed" : "manual_review_required";
        await setState(s, matchId, emptyState, {
          trace_id,
          code: hasScore ? "cv_unreadable" : "extract_empty",
          message: ext.reason ?? `Unable to extract text (${ext.extractor}).`,
        });
        await recordJob(s, matchId, "parse", "failed", trace_id, {
          code: "cv_unreadable",
          message: ext.reason ?? "extract_empty",
        });
        return {
          match_id: matchId,
          trace_id,
          final_state: emptyState,
          steps: [...steps, { step: "parse", ok: false, note: ext.reason }],
        };
      }
      // Still thin after its one retry, on a candidate never scored: too
      // little to score fairly. A person looks (admin task); the file is on
      // the parse-failure desk with a drafted re-upload request, unsent.
      if (cvText.length < THIN_CV_CHARS && !hasScore) {
        const message = `Only ${cvText.length} characters could be read from the CV after ${priorAttempts + attemptsThisRun} attempts.`;
        await setFile({
          parse_state: "review_required",
          parse_error_code: "cv_text_thin",
          parse_error: message,
        });
        await setState(s, matchId, "manual_review_required", {
          trace_id,
          code: "cv_text_thin",
          message,
        });
        await recordJob(s, matchId, "parse", "completed", trace_id);
        return {
          match_id: matchId,
          trace_id,
          final_state: "manual_review_required",
          steps: [...steps, { step: "parse", ok: false, note: "cv_text_thin" }],
        };
      }
      await setFile({ parse_state: "parsed", parse_error: null, parse_error_code: null });
    } else if (ctx.file.parse_state !== "parsed") {
      await setFile({ parse_state: "parsed", parse_error: null, parse_error_code: null });
    }
    await setState(s, matchId, "parsed", { trace_id });
    await recordJob(s, matchId, "parse", "completed", trace_id);

    steps.push({ step: "parse", ok: true, note: `${cvText.length} chars` });

    // ─── HYDRATE ──────────────────────────────────────────────────────────────
    await setState(s, matchId, "enriching", { trace_id });
    const hydration = await hydrateProfileFromCv({
      candidate_profile_id: ctx.match.candidate_profile_id,
      cv_text: cvText,
      trace_id,
      source_surface: "auto_pipeline",
    });
    await recordJob(
      s,
      matchId,
      "hydrate",
      hydration.ok ? "completed" : "failed",
      trace_id,
      hydration.ok
        ? undefined
        : { code: "hydration_failed", message: hydration.reason ?? "unknown" },
    );
    steps.push({
      step: "hydrate",
      ok: hydration.ok,
      note: hydration.ok ? `applied:${hydration.applied.length}` : hydration.reason,
    });

    // ─── EVIDENCE + ENRICH STATE ──────────────────────────────────────────────
    // Reload profile to snapshot post-hydration state.
    const { data: freshProfile } = await s
      .from("candidate_profiles")
      .select(`id,experience,headline,location,${PROFILE_BACKFILL_COLUMNS}`)
      .eq("id", ctx.match.candidate_profile_id)
      .maybeSingle();
    const screening = buildScreening(ctx.answers);
    const { insights, insights_error } = await resolveInsights(s, matchId, ctx.position, () =>
      buildInsights({
        cvText,
        position: ctx.position,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        organizationName: (ctx.match.organizations as any)?.name ?? "the organization",
        screening,
      }),
    );
    // Deterministic fallback facts — PT/EN section parsing fills what the
    // hydration model missed, so "Parsed facts" never shows "—" for a fact
    // that is plainly in the CV (audit S-20).
    const cvFacts = parseCvFacts(cvText);
    await s.from("candidate_evidence").upsert(
      {
        candidate_match_id: matchId,
        candidate_profile_id: ctx.match.candidate_profile_id,
        cv_file_id: ctx.file.id ?? null,
        engine_version: ENGINE_VERSION,
        extracted: {
          cv_length: cvText.length,
          skills: (((freshProfile?.skills as string[] | null)?.length
            ? freshProfile?.skills
            : cvFacts.skills) ?? []) as Json,
          experience: (freshProfile?.experience ?? []) as Json,
          headline: freshProfile?.headline ?? null,
          location: freshProfile?.location ?? null,
          years_experience: cvFacts.years_experience,
          languages: cvFacts.languages as unknown as Json,
          linkedin_url: cvFacts.linkedin_url,
          hydration: {
            applied: hydration.applied,
            skipped: hydration.skipped,
            ok: hydration.ok,
            reason: hydration.reason ?? null,
          },
          insights: insights as unknown as Json,
          insights_error,
        } as unknown as Json,
        screening_normalized: {
          answers: screening.map((s2) => ({
            question_id: s2.question_id,
            question: s2.question,
            value: s2.value as Json,
            answer_type: s2.answer_type,
            required: s2.required,
          })),
        } as unknown as Json,
        raw_text_sample: cvText.slice(0, 800),
      },
      { onConflict: "candidate_match_id,engine_version" },
    );
    steps.push({
      step: "insights",
      ok: !!insights,
      note: insights
        ? `verdicts:${insights.requirement_verdicts.length}`
        : (insights_error ?? "skipped"),
    });

    // Additive profile backfill: fill ONLY fields the profile does not have.
    // "LinkedIn Not provided" rendered for a candidate whose CV printed the
    // URL (audit S-20), and certifications hydration parsed stayed in
    // consent.extracted where no client page reads them (Hughes item 5). The
    // plan never overwrites hydrated, recruiter- or candidate-entered values,
    // and each write only lands if the field still holds what was read above
    // (the insights model call sits in between).
    await writeProfileBackfill(
      s,
      ctx.match.candidate_profile_id,
      planProfileBackfill(freshProfile, cvFacts),
      freshProfile,
      { source: "auto_pipeline" },
    );

    const pos = ctx.position;
    if (!pos || pos.status !== "active") {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "position_inactive",
        message: `Position is ${pos?.status ?? "missing"} — manual review required.`,
      });
      return { match_id: matchId, trace_id, final_state: "manual_review_required", steps };
    }
    if (!hasStructuredRequirements(pos)) {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "requirements_missing",
        message: "Position has no structured requirements to score against.",
      });
      return { match_id: matchId, trace_id, final_state: "manual_review_required", steps };
    }
    await setState(s, matchId, "ready_to_score", { trace_id });
    steps.push({ step: "enrich", ok: true });

    // ─── SCORE (delegated to canonical service) ──────────────────────────────
    // No `force` here on purpose: an active run with identical inputs is unique
    // per match at DB level, so re-running the same inputs must reuse it.
    const scoring = await executeScoring(matchId, {
      trace_id,
      reason: "auto_pipeline",
    });

    if (!scoring.ok) {
      // service already recorded processing_jobs + state; just surface here.
      return {
        match_id: matchId,
        trace_id,
        final_state: scoring.final_state,
        steps: [...steps, { step: "score", ok: false, note: scoring.code }],
      };
    }
    finalState = scoring.final_state;
    steps.push({
      step: "score",
      ok: true,
      note: scoring.reused ? "reused" : `${scoring.score.toFixed(1)}`,
    });

    return { match_id: matchId, trace_id, final_state: finalState, steps };
  } catch (err) {
    const msg = (err as Error).message ?? "pipeline_error";
    try {
      await setState(s, matchId, "failed", { trace_id, code: "engine_error", message: msg });
      await recordJob(s, matchId, "pipeline", "failed", trace_id, {
        code: "engine_error",
        message: msg,
      });
    } catch {
      /* swallow */
    }
    return {
      match_id: matchId,
      trace_id,
      final_state: "failed",
      steps: [...steps, { step: "pipeline", ok: false, note: msg }],
    };
  }
}

// ─── Narrow re-runnable steps (used by Admin drawer actions) ─────────────────

/**
 * Re-run hydration + evidence snapshot for a single match without re-parsing
 * the CV. Respects locked_fields / admin_corrected / user_confirmed via
 * hydrateProfileFromCv. Ends in ready_to_score (or manual_review_required if
 * requirements/position gates fail).
 */
export async function runHydrationOnly(matchId: string): Promise<PipelineOutcome> {
  const s = await getAdmin();
  const trace_id = newTraceId();
  const steps: PipelineOutcome["steps"] = [];
  try {
    const ctx = await loadCtx(s, matchId);
    if (!ctx.file) {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "missing_usable_cv",
        message: "No CV on file — manual review required.",
      });
      await recordJob(s, matchId, "hydrate", "failed", trace_id, {
        code: "missing_usable_cv",
        message: "no_cv",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [{ step: "hydrate", ok: false, note: "no_cv" }],
      };
    }
    const cvText = ctx.file.extracted_text ?? "";
    if (!cvText || cvText.length < 60) {
      await setState(s, matchId, "failed", {
        trace_id,
        code: "cv_unreadable",
        message: "CV text not yet extracted — run Retry Parse first.",
      });
      await recordJob(s, matchId, "hydrate", "failed", trace_id, {
        code: "cv_unreadable",
        message: "no_text",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "failed",
        steps: [{ step: "hydrate", ok: false, note: "no_text" }],
      };
    }
    if (isGarbageCvText(cvText)) {
      await setState(s, matchId, "ocr_required", {
        trace_id,
        code: "cv_unreadable",
        message:
          "Extracted text is unreadable (binary or encoding damage) — run OCR / Retry parse.",
      });
      await recordJob(s, matchId, "hydrate", "failed", trace_id, {
        code: "cv_unreadable",
        message: "garbage_text",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "ocr_required",
        steps: [{ step: "hydrate", ok: false, note: "garbage_text" }],
      };
    }
    await setState(s, matchId, "enriching", { trace_id });
    const hydration = await hydrateProfileFromCv({
      candidate_profile_id: ctx.match.candidate_profile_id,
      cv_text: cvText,
      trace_id,
      source_surface: "admin_retry_hydration",
    });
    await recordJob(
      s,
      matchId,
      "hydrate",
      hydration.ok ? "completed" : "failed",
      trace_id,
      hydration.ok
        ? undefined
        : { code: "hydration_failed", message: hydration.reason ?? "unknown" },
    );
    steps.push({
      step: "hydrate",
      ok: hydration.ok,
      note: hydration.ok ? `applied:${hydration.applied.length}` : hydration.reason,
    });
    // Refresh evidence + advance readiness.
    return await runEnrichmentOnly(matchId, { trace_id, previousSteps: steps });
  } catch (err) {
    const msg = (err as Error).message ?? "hydrate_error";
    await setState(s, matchId, "failed", { trace_id, code: "engine_error", message: msg }).catch(
      () => undefined,
    );
    await recordJob(s, matchId, "hydrate", "failed", trace_id, {
      code: "engine_error",
      message: msg,
    }).catch(() => undefined);
    return {
      match_id: matchId,
      trace_id,
      final_state: "failed",
      steps: [{ step: "hydrate", ok: false, note: msg }],
    };
  }
}

/**
 * Refresh evidence graph from the current profile + CV without invoking the
 * LLM. Marks match as ready_to_score (or manual_review_required if gates fail).
 */
export async function runEnrichmentOnly(
  matchId: string,
  opts: { trace_id?: string; previousSteps?: PipelineOutcome["steps"] } = {},
): Promise<PipelineOutcome> {
  const s = await getAdmin();
  const trace_id = opts.trace_id ?? newTraceId();
  const steps: PipelineOutcome["steps"] = [...(opts.previousSteps ?? [])];
  try {
    const ctx = await loadCtx(s, matchId);
    if (!ctx.file) {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "missing_usable_cv",
        message: "No CV on file — manual review required.",
      });
      await recordJob(s, matchId, "enrich", "failed", trace_id, {
        code: "missing_usable_cv",
        message: "no_cv",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [...steps, { step: "enrich", ok: false, note: "no_cv" }],
      };
    }
    const cvText = ctx.file.extracted_text ?? "";
    if (!cvText) {
      await setState(s, matchId, "failed", {
        trace_id,
        code: "cv_unreadable",
        message: "No extracted CV text.",
      });
      await recordJob(s, matchId, "enrich", "failed", trace_id, {
        code: "cv_unreadable",
        message: "no_text",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "failed",
        steps: [...steps, { step: "enrich", ok: false, note: "no_text" }],
      };
    }
    if (isGarbageCvText(cvText)) {
      await setState(s, matchId, "ocr_required", {
        trace_id,
        code: "cv_unreadable",
        message:
          "Extracted text is unreadable (binary or encoding damage) — run OCR / Retry parse.",
      });
      await recordJob(s, matchId, "enrich", "failed", trace_id, {
        code: "cv_unreadable",
        message: "garbage_text",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "ocr_required",
        steps: [...steps, { step: "enrich", ok: false, note: "garbage_text" }],
      };
    }
    const { data: freshProfile } = await s
      .from("candidate_profiles")
      .select(`id,experience,headline,location,${PROFILE_BACKFILL_COLUMNS}`)
      .eq("id", ctx.match.candidate_profile_id)
      .maybeSingle();
    const screening = buildScreening(ctx.answers);
    const { insights, insights_error } = await resolveInsights(s, matchId, ctx.position, () =>
      buildInsights({
        cvText,
        position: ctx.position,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        organizationName: (ctx.match.organizations as any)?.name ?? "the organization",
        screening,
      }),
    );
    const cvFacts = parseCvFacts(cvText);
    await s.from("candidate_evidence").upsert(
      {
        candidate_match_id: matchId,
        candidate_profile_id: ctx.match.candidate_profile_id,
        cv_file_id: ctx.file.id ?? null,
        engine_version: ENGINE_VERSION,
        extracted: {
          cv_length: cvText.length,
          skills: (((freshProfile?.skills as string[] | null)?.length
            ? freshProfile?.skills
            : cvFacts.skills) ?? []) as Json,
          experience: (freshProfile?.experience ?? []) as Json,
          headline: freshProfile?.headline ?? null,
          location: freshProfile?.location ?? null,
          years_experience: cvFacts.years_experience,
          languages: cvFacts.languages as unknown as Json,
          linkedin_url: cvFacts.linkedin_url,
          refreshed_at: new Date().toISOString(),
          insights: insights as unknown as Json,
          insights_error,
        } as unknown as Json,
        screening_normalized: {
          answers: screening.map((s2) => ({
            question_id: s2.question_id,
            question: s2.question,
            value: s2.value as Json,
            answer_type: s2.answer_type,
            required: s2.required,
          })),
        } as unknown as Json,
        raw_text_sample: cvText.slice(0, 800),
      },
      { onConflict: "candidate_match_id,engine_version" },
    );

    // Backfill facts the CV gave us onto the PROFILE, which is what the client
    // workspace reads. Without this the parsed languages lived only in the
    // enrichment snapshot: a client page said "Languages — Not provided" while
    // quoting "Languages: Spanish (Native) English…" from the same CV three
    // lines below (audit #6, 2.9i).
    //
    // Only ever fills a gap. A profile field a human or the candidate has set
    // is never overwritten by the parser. Certifications come from what
    // hydration parsed earlier (consent.extracted), so refreshing evidence
    // repairs a profile without another model call. Each write only lands if
    // the field still holds what was read before the insights call.
    await writeProfileBackfill(
      s,
      ctx.match.candidate_profile_id,
      planProfileBackfill(freshProfile, cvFacts),
      freshProfile,
      { source: "evidence_refresh" },
    );

    await recordJob(s, matchId, "enrich", "completed", trace_id);
    const pos = ctx.position;
    if (!pos || pos.status !== "active") {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "position_inactive",
        message: `Position is ${pos?.status ?? "missing"} — manual review required.`,
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [...steps, { step: "enrich", ok: true }],
      };
    }
    if (!hasStructuredRequirements(pos)) {
      await setState(s, matchId, "manual_review_required", {
        trace_id,
        code: "requirements_missing",
        message: "Position has no structured requirements to score against.",
      });
      return {
        match_id: matchId,
        trace_id,
        final_state: "manual_review_required",
        steps: [...steps, { step: "enrich", ok: true }],
      };
    }
    // Refreshing evidence must not walk an already-scored candidate backwards
    // (audit #4, L15). See `decideStateAfterEnrichment` for the rule.
    const decision = decideStateAfterEnrichment(ctx.match.processing_state);
    if (decision.keepState) {
      await s
        .rpc("mark_matches_score_stale", { _match_ids: [matchId], _reason: "evidence_refreshed" })
        .then(
          () => undefined,
          (e: unknown) => console.error("[enrich] could not flag score as stale", e),
        );
      return {
        match_id: matchId,
        trace_id,
        final_state: String(ctx.match.processing_state) as PipelineOutcome["final_state"],
        steps: [...steps, { step: "enrich", ok: true, note: "evidence_refreshed_score_kept" }],
      };
    }

    await setState(s, matchId, decision.nextState, { trace_id });
    return {
      match_id: matchId,
      trace_id,
      final_state: "ready_to_score",
      steps: [...steps, { step: "enrich", ok: true }],
    };
  } catch (err) {
    const msg = (err as Error).message ?? "enrich_error";
    await setState(s, matchId, "failed", { trace_id, code: "engine_error", message: msg }).catch(
      () => undefined,
    );
    await recordJob(s, matchId, "enrich", "failed", trace_id, {
      code: "engine_error",
      message: msg,
    }).catch(() => undefined);
    return {
      match_id: matchId,
      trace_id,
      final_state: "failed",
      steps: [...steps, { step: "enrich", ok: false, note: msg }],
    };
  }
}

/**
 * Force a match into manual_review_required. Records an audit-visible job row
 * with the supplied reason. Does not touch scoring or profile fields.
 */
export async function forceManualReview(matchId: string, reason: string): Promise<PipelineOutcome> {
  const s = await getAdmin();
  const trace_id = newTraceId();
  await setState(s, matchId, "manual_review_required", {
    trace_id,
    code: "admin_manual_review",
    message: reason,
  });
  await recordJob(s, matchId, "manual_review", "completed", trace_id);
  return {
    match_id: matchId,
    trace_id,
    final_state: "manual_review_required",
    steps: [{ step: "manual_review", ok: true, note: reason.slice(0, 80) }],
  };
}

// Drain queued/stuck matches. Used by cron + fire-and-forget.
export async function drainQueue(opts: { limit?: number } = {}): Promise<{
  processed: number;
  results: PipelineOutcome[];
  jobs: ApplicationJobOutcome[];
  reaped: { job_id: string; job_type: string; entity_type: string }[];
}> {
  const s = await getAdmin();
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 25);
  const staleBefore = new Date(Date.now() - 15 * 60 * 1000).toISOString();

  // 1. Consume queued/stuck `parse_and_score` jobs (entity_type='application').
  //    These are the durable enqueue written at apply time; before this they
  //    had no consumer at all and sat queued forever.
  const jobs = await drainApplicationJobs({ limit });

  // 2. Sweep candidate_matches whose processing_state stalled.
  const { data: rows } = await s
    .from("candidate_matches")
    .select("id,processing_state,updated_at")
    .in("processing_state", [
      "queued",
      "parsing",
      "enriching",
      "scoring",
      "ready_to_score",
      "parsed",
    ])
    .or(`processing_state.eq.queued,updated_at.lt.${staleBefore}`)
    .order("updated_at", { ascending: true })
    .limit(limit);
  const results: PipelineOutcome[] = [];
  for (const r of (rows ?? []) as Any[]) {
    // Force through stuck non-queued rows.
    results.push(await runPipelineForMatch(r.id, { force: r.processing_state !== "queued" }));
  }

  // 3. Close out anything queued that this worker structurally cannot consume,
  //    whatever wrote it. Without this, a job of an unhandled type (or one
  //    aimed at an entity the worker does not read) stays `queued` forever and
  //    silently ages off the 7-day exception board.
  const reaped = await reapUnconsumableJobs();
  return { processed: results.length + jobs.length, results, jobs, reaped };
}

/** Queued rows older than this with no possible consumer are closed out. */
const JOB_ORPHAN_MS = 30 * 60_000;

/**
 * Terminate queued jobs the worker cannot claim.
 *
 * `drainApplicationJobs` only consumes (job_type='parse_and_score',
 * entity_type='application'). Any other queued combination has no consumer, so
 * it is cancelled with `no_worker` rather than left pending indefinitely — the
 * exception board then shows a job with a stated reason instead of a phantom
 * queue entry. Kept generous (30 minutes) so a newly added worker/job type is
 * never raced.
 */
export async function reapUnconsumableJobs(): Promise<
  { job_id: string; job_type: string; entity_type: string }[]
> {
  const s = await getAdmin();
  const before = new Date(Date.now() - JOB_ORPHAN_MS).toISOString();
  const { data } = await (s as Any)
    .from("processing_jobs")
    .select("id,job_type,entity_type")
    .eq("status", "queued")
    .lt("created_at", before)
    .or("job_type.neq.parse_and_score,entity_type.neq.application")
    .limit(50);

  const reaped: { job_id: string; job_type: string; entity_type: string }[] = [];
  for (const row of (data ?? []) as Any[]) {
    const { data: closed } = await (s as Any)
      .from("processing_jobs")
      .update({
        status: "cancelled",
        error_code: "no_worker",
        error_message: `No worker consumes ${row.job_type} jobs for ${row.entity_type} entities; closed after ${JOB_ORPHAN_MS / 60000} minutes queued.`,
        completed_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("status", "queued")
      .select("id")
      .maybeSingle();
    if (closed)
      reaped.push({ job_id: row.id, job_type: row.job_type, entity_type: row.entity_type });
  }
  return reaped;
}

// ---------------------------------------------------------------------------
// parse_and_score job worker
// ---------------------------------------------------------------------------

export type ApplicationJobOutcome = {
  job_id: string;
  application_id: string;
  status: "completed" | "failed" | "cancelled" | "skipped";
  attempts: number;
  error_code?: string | null;
  error_message?: string | null;
  final_state?: State;
};

const JOB_MAX_ATTEMPTS = 3;
/** Exponential-ish backoff between retries, keyed on attempts already made. */
const JOB_BACKOFF_MS = [0, 2 * 60_000, 10 * 60_000, 30 * 60_000];
/** A `running` job whose worker died is reclaimable after this long. */
const JOB_RECLAIM_MS = 15 * 60_000;

function backoffReady(row: Any): boolean {
  const waited = JOB_BACKOFF_MS[Math.min(row.attempts ?? 0, JOB_BACKOFF_MS.length - 1)];
  if (!waited) return true;
  const last = row.started_at ?? row.created_at;
  return Date.now() - new Date(last).getTime() >= waited;
}

async function finishJob(
  s: Any,
  jobId: string,
  // "queued" re-arms the job for a backed-off retry; the others are terminal.
  status: "completed" | "failed" | "cancelled" | "queued",
  err?: { code: string; message: string },
) {
  await s
    .from("processing_jobs")
    .update({
      status,
      error_code: err?.code ?? null,
      error_message: err?.message ? String(err.message).slice(0, 1000) : null,
      completed_at: status === "queued" ? null : new Date().toISOString(),
    })
    .eq("id", jobId);
}

/**
 * Claim and run queued/stale `parse_and_score` jobs.
 *
 * Semantics per job: claim (status=running, attempts+1, started_at=now) →
 * resolve the application's candidate_match → run the pipeline → write a
 * terminal status with error_code/error_message. Jobs whose entity row was
 * deleted become `cancelled` (terminal), not pending forever. Jobs that
 * exhaust JOB_MAX_ATTEMPTS become `failed`, which is what the admin incident
 * and processing-SLA surfaces read.
 */
export async function drainApplicationJobs(
  opts: { limit?: number } = {},
): Promise<ApplicationJobOutcome[]> {
  const s = await getAdmin();
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 25);
  const reclaimBefore = new Date(Date.now() - JOB_RECLAIM_MS).toISOString();

  const { data: candidates } = await s
    .from("processing_jobs")
    .select("id,entity_id,entity_type,status,attempts,started_at,created_at,trace_id")
    .eq("job_type", "parse_and_score")
    .eq("entity_type", "application")
    .in("status", ["queued", "running"])
    .order("created_at", { ascending: true })
    .limit(limit * 4);

  const out: ApplicationJobOutcome[] = [];
  for (const row of (candidates ?? []) as Any[]) {
    if (out.length >= limit) break;
    if (row.status === "running" && (row.started_at ?? row.created_at) > reclaimBefore) continue;
    if (row.status === "queued" && !backoffReady(row)) continue;

    const attempts = (row.attempts ?? 0) + 1;
    // Optimistic claim: only one worker wins the transition from this status.
    const { data: claimed } = await s
      .from("processing_jobs")
      .update({ status: "running", attempts, started_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", row.status)
      .select("id")
      .maybeSingle();
    if (!claimed) continue;

    const base = { job_id: row.id as string, application_id: row.entity_id as string, attempts };

    try {
      const { data: app } = await s
        .from("applications")
        .select("id")
        .eq("id", row.entity_id)
        .maybeSingle();
      if (!app) {
        await finishJob(s, row.id, "cancelled", {
          code: "entity_deleted",
          message: `Application ${row.entity_id} no longer exists — nothing left to process.`,
        });
        out.push({ ...base, status: "cancelled", error_code: "entity_deleted" });
        continue;
      }

      const { data: match } = await s
        .from("candidate_matches")
        .select("id,processing_state,processing_error_code,processing_error_message")
        .eq("application_id", row.entity_id)
        .maybeSingle();
      if (!match) {
        // No worker pass can conjure a candidate_match — the candidate record
        // is gone. Landing on `failed` parked the job in /admin/health "Jobs in
        // trouble" permanently, behind a Retry that resets attempts to 0 and
        // re-queues it to fail again (audit TF-A-034). The attempts still run,
        // because a match created moments after the application is a real
        // race, but the TERMINAL state is `cancelled` — the same verdict the
        // deleted-application branch above reaches — not a failure someone is
        // expected to repair.
        const terminal = attempts >= JOB_MAX_ATTEMPTS;
        await finishJob(s, row.id, terminal ? "cancelled" : "queued", {
          code: "match_missing",
          message: `No candidate_match exists for application ${row.entity_id} — nothing left to process.`,
        });
        out.push({
          ...base,
          status: terminal ? "cancelled" : "skipped",
          error_code: "match_missing",
        });
        continue;
      }

      // A rescore queued by late screening answers runs only if the score is
      // still unreviewed NOW: staff may have adjusted or approved it since the
      // answers arrived, and a forced machine run would supersede the reviewed
      // run and silently replace the published score. Held jobs are cancelled
      // and staff get the re-review task; a failed check throws (retry), so a
      // blind rescore never happens. Other parse_and_score jobs are unchanged.
      if (isScreeningAnswersJob(row.trace_id)) {
        const { holdScreeningRescoreIfReviewed } =
          await import("./candidate/screening-rereview.server");
        const held = await holdScreeningRescoreIfReviewed(s, {
          applicationId: row.entity_id as string,
          jobId: row.id as string,
        });
        if (held) {
          await finishJob(s, row.id, "cancelled", {
            code: "reviewed_score_kept",
            message: held.message,
          });
          out.push({
            ...base,
            status: "cancelled",
            error_code: "reviewed_score_kept",
            error_message: held.message,
          });
          continue;
        }
      }

      const outcome = await runPipelineForMatch(match.id as string, {
        force: match.processing_state !== "queued",
      });
      const ok =
        outcome.final_state === "scored" || outcome.final_state === "manual_review_required";
      if (ok) {
        await finishJob(s, row.id, "completed");
        out.push({ ...base, status: "completed", final_state: outcome.final_state });
        continue;
      }

      const { data: after } = await s
        .from("candidate_matches")
        .select("processing_error_code,processing_error_message")
        .eq("id", match.id)
        .maybeSingle();
      const code = (after?.processing_error_code as string) ?? `incomplete_${outcome.final_state}`;
      const message =
        (after?.processing_error_message as string) ??
        `Pipeline stopped at ${outcome.final_state} (trace ${outcome.trace_id}).`;
      const terminal = attempts >= JOB_MAX_ATTEMPTS;
      await finishJob(s, row.id, terminal ? "failed" : "queued", { code, message });
      out.push({
        ...base,
        status: terminal ? "failed" : "skipped",
        error_code: code,
        error_message: message,
        final_state: outcome.final_state,
      });
    } catch (e) {
      const message = (e as Error).message ?? "worker_error";
      const terminal = attempts >= JOB_MAX_ATTEMPTS;
      await finishJob(s, row.id, terminal ? "failed" : "queued", { code: "worker_error", message });
      out.push({
        ...base,
        status: terminal ? "failed" : "skipped",
        error_code: "worker_error",
        error_message: message,
      });
    }
  }
  return out;
}
