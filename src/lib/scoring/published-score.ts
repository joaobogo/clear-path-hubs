/**
 * THE published score of a candidate match.
 *
 * Before this module each surface resolved the number its own way: the admin
 * candidate index read `final_score ?? score`, the client DTO read `score`
 * only, and a few panels re-derived a band from a stored label. A human
 * adjustment (which writes `final_score` and leaves `raw`/`score` alone) then
 * showed one figure to the recruiter and another to the employer for the same
 * approved run.
 *
 * Every surface — admin list, client list, candidate detail, exports — must
 * resolve score and band through the functions here. Thresholds still come
 * from `./bands`; this module only decides WHICH number is the published one.
 */
import { classifyBand, type ScoreBandKey } from "./bands";

/** Columns a score-run select needs for the published number to be resolvable. */
export const PUBLISHED_SCORE_COLUMNS = "score, final_score, fit_label, fit_band";

export type PublishedScoreRun =
  | {
      score?: number | string | null;
      final_score?: number | string | null;
      fit_label?: string | null;
      fit_band?: string | null;
      /**
       * Present when the caller passes a MATCH row (with its run embedded) rather
       * than a bare run. When it is, the resolver can void the score itself — see
       * publishedScore.
       */
      processing_state?: string | null;
      processing_error_code?: string | null;
      /**
       * The post-bonus total BEFORE the ceiling was applied, set by
       * withVideoIntroBonus when the cap bit.
       *
       * A breakdown has to decompose the published number, and clamping destroys
       * the information needed to do that: the admin Score tab recovered the
       * evidence figure as `published - videoBonus`, which after capping turned a
       * genuine 98 + 10 into "Evidence 90 + intro video 10 = 100". The total added
       * up and the component was invented. Keeping the uncapped sum here lets a
       * surface show what the parts really were and label the difference honestly.
       */
      score_uncapped?: number | null;
      /** Points the video introduction actually contributed to this run. */
      video_bonus_awarded?: number | null;
    }
  | null
  | undefined;

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * The scale every published score is reported on. A candidate is scored out of
 * 100 and is never shown as more than 100.
 *
 * This used to be untrue on purpose: the video bonus was added after the engine
 * had already produced a 0-100 composite, and the note here read "the total may
 * exceed 100 (97 + video = 107); bands clamp for colour only". So a strong
 * candidate with an introduction video published as 107 — a figure that reads
 * as a bug to anyone who has been told the scale is out of 100, and which no
 * band could describe. Capping is now the rule.
 *
 * The cap does not silently swallow the difference. When it bites, the score
 * composition shows it as its own line, so the breakdown still adds up to the
 * number printed beside it.
 */
export const SCORE_MAX = 100;

/** Hold a score on the scale. Null passes through — absent is not zero. */
export function clampScore(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  return Math.min(SCORE_MAX, Math.max(0, value));
}

/**
 * Points a genuine Loom introduction adds on top of the three weighted
 * components. Awarded once per match, derived at read time from
 * `candidate_matches.intro_video_url`: present link → the bonus, removed link →
 * gone.
 *
 * Awarded only up to the headroom left beneath SCORE_MAX. Capping the TOTAL
 * instead meant a candidate on 95 was shown "+10" and then a second line taking
 * 5 back off, which is arithmetic nobody should have to follow to understand
 * their own score. Awarding what actually fits means the bonus line is the
 * points the candidate received, and no correction line is needed.
 */
export const VIDEO_INTRO_BONUS_PTS = 5;

/**
 * The highest figure the video bonus can lift a score to. A perfect 100 means
 * every requirement was fully met; the audit (14 Dec 2026, High #6) found a
 * candidate on 95 with two requirements only partly met published as
 * "100 Exceptional" because a video added the last 5 points. The bonus now
 * stops one point short, so 100 comes only from the evidence itself.
 */
export const VIDEO_BONUS_CEILING = SCORE_MAX - 1;

/** The bonus this run can actually receive, given how close it already is to the top. */
export function videoBonusFor(baseScore: number | null): number {
  if (baseScore === null || !Number.isFinite(baseScore)) return 0;
  return Math.max(0, Math.min(VIDEO_INTRO_BONUS_PTS, VIDEO_BONUS_CEILING - baseScore));
}

/**
 * Whole-number figure for a score. A score below 100 never rounds up to 100:
 * 99.6 shows as 99, so "100" always means nothing held the score back.
 */
export function roundScoreForDisplay(value: number): number {
  const rounded = Math.round(value);
  return value < SCORE_MAX && rounded >= SCORE_MAX ? SCORE_MAX - 1 : rounded;
}

/** True when the match carries a stored intro video link (validated at write). */
export function hasVideoIntro(row: { intro_video_url?: unknown } | null | undefined): boolean {
  return typeof row?.intro_video_url === "string" && row.intro_video_url.trim().length > 0;
}

/**
 * A copy of the run with the video bonus folded into both score columns.
 * `final_score ?? score` then resolves to the post-bonus figure on every
 * surface, so admin and client can never print the pre-bonus number beside it.
 */
export function withVideoIntroBonus<T extends PublishedScoreRun>(run: T, hasVideo: boolean): T {
  if (!run || !hasVideo) return run as T;
  // One award for the run, sized to the headroom of the figure actually
  // published, so both score columns move by the same amount and the bonus line
  // in the breakdown is the points received.
  const base = num(run.final_score) ?? num(run.score);
  const awarded = videoBonusFor(base);
  const shift = (v: unknown) => {
    const n = num(v);
    return n === null ? v : clampScore(n + awarded);
  };
  return {
    ...run,
    score: shift(run.score),
    final_score: shift(run.final_score),
    // Equal to the published figure now that the award fits: kept so a
    // breakdown never has to infer a component by subtraction.
    score_uncapped: base === null ? null : base + awarded,
    video_bonus_awarded: awarded,
  } as T;
}

/**
 * The published score for a run: the human-reviewed `final_score` when the run
 * carries one, otherwise the engine `score`. Never averages or re-weights.
 */
export function publishedScore(run: PublishedScoreRun): number | null {
  if (!run) return null;
  // A score built on text that proved unreadable is not a score, and this is
  // the one place every surface passes through. Voiding here means a caller
  // that hands us a match row cannot forget: /admin/candidates showed
  // "41 · not recommended" for a candidate whose own detail page read
  // "No score — CV unreadable", because the void lived at the call sites and
  // that one had been missed (audit #8, TF8-01). Callers that pass a bare run
  // carry no processing_state and are unaffected; they must still check.
  if (scoreVoidedByUnreadableCv(run)) return null;
  // Every surface reads through here, so the ceiling holds even for a score
  // that arrived above it from somewhere this module does not control - a
  // stored final_score written by an older build, or a future adjustment.
  return clampScore(num(run.final_score) ?? num(run.score));
}

/** Whole-number figure for display. Same rounding on every surface. */
export function publishedScoreDisplay(run: PublishedScoreRun): number | null {
  const value = publishedScore(run);
  return value === null ? null : roundScoreForDisplay(value);
}

/** Canonical band for a run: the published number decides. */
export function publishedBand(run: PublishedScoreRun): ScoreBandKey | null {
  const value = publishedScore(run);
  return value === null ? null : classifyBand(value);
}

/**
 * Embed for a candidate_matches select that must resolve the published run.
 *
 * Admin surfaces used to embed the CURRENT run only, while the client DTO
 * embeds the APPROVED run: a match whose current run was superseded (a legacy
 * fill, a recompute) then showed one number to the recruiter and another to the
 * employer. Embedding both and preferring the approved one makes the two sides
 * read the same run by construction.
 */
export function publishedRunEmbed(extraColumns = ""): string {
  const cols = extraColumns
    ? `${PUBLISHED_SCORE_COLUMNS}, ${extraColumns}`
    : PUBLISHED_SCORE_COLUMNS;
  return (
    `approved_run:score_runs!candidate_matches_approved_score_run_id_fkey(${cols}),` +
    `current_run:score_runs!candidate_matches_current_score_run_id_fkey(${cols})`
  );
}

/** Collapses the two embedded runs into `score_runs` — approved wins, video bonus folded. */
export function withPublishedRun<T extends Record<string, unknown>>(row: T) {
  const { approved_run, current_run, ...rest } = row as Record<string, unknown>;
  // A score built on text that later proved unreadable is not a score, and the
  // void has to happen HERE rather than on each surface that renders one.
  // Applied per-surface, it reached the workspace header and the evidence
  // record while the candidate list, the work queue, the Score tab and the
  // client preview all went on showing "41 · Not recommended" for a CV nothing
  // could be read from (audit #6, A6-03).
  if (scoreVoidedByUnreadableCv(rest as { processing_state?: string | null })) {
    return { ...rest, score_runs: null } as T & { score_runs: Record<string, unknown> | null };
  }
  const run = (approved_run ?? current_run ?? null) as PublishedScoreRun;
  return { ...rest, score_runs: withVideoIntroBonus(run, hasVideoIntro(rest)) } as T & {
    score_runs: Record<string, unknown> | null;
  };
}

/**
 * A score built on text that later proved unreadable is not a score. When a
 * candidate sits in ocr_required, every surface must show "no score" instead
 * of the number the garbage text produced — the audit found a byte-soup CV
 * wearing "41 · Not recommended" while its state said unreadable (H1).
 */
export function scoreVoidedByUnreadableCv(
  match:
    { processing_state?: string | null; processing_error_code?: string | null } | null | undefined,
): boolean {
  return (
    String(match?.processing_state ?? "") === "ocr_required" ||
    ["cv_employment_history_missing", "cv_missing", "cv_file_missing", "cv_unparsed"].includes(
      match?.processing_error_code ?? "",
    )
  );
}

/**
 * Recorded decisions override only the same run; they never approve or mutate it.
 *
 * A decision records the EVIDENCE figure (runs never carry the video bonus,
 * and apply_reviewed_verdicts writes an 'override' equal to its run for every
 * reviewed candidate). When the run handed in was already folded by
 * withVideoIntroBonus, replacing its score with the bare decision dropped the
 * bonus: the admin header read "68 · Consider" beside a Score tab and list
 * reading "73 · Strong" for the same candidate. Re-fold so the header agrees.
 */
export function withRecordedOverride<
  T extends { id?: unknown; score?: unknown; final_score?: unknown },
>(
  run: T | null | undefined,
  decisions: readonly {
    decision_type?: string;
    score_run_id?: string;
    approved_score?: number | string | null;
  }[],
): T | null | undefined {
  if (!run) return run;
  const decision = decisions.find(
    (item) =>
      item.decision_type === "override" &&
      item.score_run_id === run.id &&
      item.approved_score != null,
  );
  if (!decision || decision.approved_score == null) return run;
  const next = { ...run, score: decision.approved_score, final_score: decision.approved_score };
  const folded = typeof (run as { video_bonus_awarded?: unknown }).video_bonus_awarded === "number";
  return folded ? (withVideoIntroBonus(next as PublishedScoreRun, true) as unknown as T) : next;
}

/**
 * The evidence figure of a run: what the requirement verdicts scored, before
 * the intro-video bonus. For a run folded by withVideoIntroBonus this undoes
 * the fold exactly (the award is sized to the headroom, so nothing was lost to
 * the cap); for a bare run it is the published column as stored.
 */
export function evidenceScoreOf(run: PublishedScoreRun): number | null {
  if (!run) return null;
  if (typeof run.video_bonus_awarded === "number" && typeof run.score_uncapped === "number") {
    return run.score_uncapped - run.video_bonus_awarded;
  }
  return num(run.final_score) ?? num(run.score);
}

// Terms print at the stored precision (numeric(6,2)) so they stay additive
// near the ceiling; the total is the whole published figure every other
// surface prints (publishedScoreDisplay, the Score tab line).
function fmtPoints(value: number): string {
  return String(Number(value.toFixed(2)));
}

/**
 * How a recorded evidence figure reads beside the published one:
 * "67.5 + video 5 = 72.5" when an intro video adds points, otherwise just
 * "67.5". Used wherever a surface prints a run's evidence score (the
 * human-verification toast, the decision history) so it never reads as the
 * candidate's published total when a video lifts it.
 */
export function evidenceWithVideoLabel(
  evidence: number | string | null | undefined,
  hasVideo: boolean,
): string | null {
  const base = num(evidence);
  if (base === null) return null;
  const bonus = hasVideo ? videoBonusFor(base) : 0;
  if (bonus <= 0) return fmtPoints(base);
  return `${fmtPoints(base)} + video ${fmtPoints(bonus)} = ${roundScoreForDisplay(clampScore(base + bonus) ?? 0)}`;
}

/**
 * True for the 'override' decision apply_reviewed_verdicts records: one whose
 * amount IS its run's evidence figure. It records the reviewed evidence score,
 * not a human overriding the number, and must not be printed as
 * "override @ 67.50" beside a published 73. Legacy overrides whose amount
 * differs from their run stay what they were.
 */
export function isReviewedEvidenceDecision(
  decision:
    | {
        decision_type?: string | null;
        score_run_id?: unknown;
        approved_score?: number | string | null;
      }
    | null
    | undefined,
  run: (NonNullable<PublishedScoreRun> & { id?: unknown }) | null | undefined,
): boolean {
  if (!decision || !run || decision.decision_type !== "override") return false;
  if (decision.score_run_id == null || String(decision.score_run_id) !== String(run.id ?? ""))
    return false;
  const approved = num(decision.approved_score);
  const evidence = evidenceScoreOf(run);
  return approved !== null && evidence !== null && Math.abs(approved - evidence) < 0.005;
}

/**
 * Pick the published run out of a full run history: the approved run wins,
 * then the current pointer, then the newest run. This is the run-array twin of
 * `withPublishedRun` for surfaces that load every run (candidate workspace,
 * evidence record) instead of embedding one. Headlines must come from this
 * run — `runs[0]` is the latest ENGINE OPINION, which after a rescore can be
 * a number no human has approved and no client has seen.
 */
export function resolvePublishedRun<T extends { id?: unknown }>(
  runs: readonly T[] | null | undefined,
  match:
    | { approved_score_run_id?: string | null; current_score_run_id?: string | null }
    | null
    | undefined,
): T | null {
  const list = runs ?? [];
  for (const wanted of [match?.approved_score_run_id, match?.current_score_run_id]) {
    if (!wanted) continue;
    const hit = list.find((r) => String(r.id) === String(wanted));
    if (hit) return hit;
  }
  return list[0] ?? null;
}
