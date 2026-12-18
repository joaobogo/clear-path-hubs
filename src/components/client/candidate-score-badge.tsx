/* eslint-disable @typescript-eslint/no-explicit-any -- pre-existing evidence row shape */
/**
 * Canonical candidate fit presentation for employer surfaces.
 *
 * Employer-facing surfaces show a FIT BAND and the evidence behind it, never a
 * numeric score — a raw 0-100 invites false precision and leaks internal engine
 * calibration. The band comes from the single normaliser in
 * `client-fit-presentation`, whose thresholds come from `scoring/bands.ts`.
 *
 * Numeric scores belong on admin/staff surfaces only, and only next to their
 * confidence and scoring-model version (see `ScoreProvenance` in the admin
 * review).
 *
 * Standout candidates carry no extra chip on a client screen: the fit band
 * already says what the client needs to know.
 */
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toFitPresentation, type FitPresentation } from "@/lib/client-fit-presentation";
import { getEvidenceCounts } from "@/lib/client/evidence-counts";
import { CV_ONLY_EXPLANATION, CV_ONLY_LABEL } from "@/lib/scoring/cv-only";

type Props = {
  /** Fit score, 0-100. Optional: the evidenced ring carries the figure now. */
  score?: number | null | undefined;
  /** Raw engine/DB band label when available; takes precedence over score. */
  fitLabel?: string | null;
  /**
   * Requirements this assessment could evidence, out of those assessed. Shown
   * next to the band so the band is never a bare adjective. Omit when the
   * surface has no requirement rows loaded.
   */
  evidence?: { supported: number; total: number } | null;
  /**
   * True when the assessment's inputs changed after it was produced (role
   * requirements edited, screening questions changed, a newer CV attached).
   * The band still shows — hiding the candidate would be worse — but it is
   * marked as being re-checked so it is never presented as current.
   */
  rechecking?: boolean;
  /**
   * The specific reason and when it ends (recheckExplanation), for the
   * tooltip. Without it the generic sentence is shown.
   */
  recheckNote?: string | null;
  /**
   * A specialist reviewed this assessment by hand. We state the fact only —
   * the reviewer's internal note never reaches an employer surface.
   */
  humanReviewed?: boolean;
  /**
   * True when this surface cannot supply the criteria and evidence behind the
   * assessment. The band still shows, marked "Evidence pending" — we never
   * print a supported-count that we cannot back with snippets.
   */
  evidencePending?: boolean;
  /**
   * The role asks screening questions and this candidate has answered none:
   * the assessment rests on the CV alone, and says so beside the band.
   */
  cvOnly?: boolean;
  /**
   * Kept for call-site compatibility. Standout candidates are communicated by
   * the fit band alone — no internal "unicorn" label reaches a client.
   */
  unicorn?: boolean;
  className?: string;
  hideEvidenceChip?: boolean;
  hideScore?: boolean;
  hideBand?: boolean;
  /**
   * Narrow surfaces (the stage board): the pill stays on one line and the
   * longest band word is shortened (QA 18 Dec, finding 4). The full wording
   * stays in the title and the accessible name.
   */
  compact?: boolean;
};

/**
 * Band words for a narrow pill (the stage board). Only "Not recommended"
 * is shortened so the pill fits a column on one line (QA 18 Dec round 2,
 * item 11: "63 · Conside…"); every other band keeps its one word
 * (Exceptional / Top / Strong / Consider, src/lib/client-fit-presentation). The full band word and the
 * recommendation stay in the title and the accessible name. Pure, for tests.
 */
const COMPACT_BAND: Record<string, string> = {
  "Not recommended": "Low fit",
  // No "Excellent": one band vocabulary everywhere (round 3, #14). The
  // board's columns are wide enough for "100 · Exceptional" and scroll
  // sideways when they are not.
};
export function compactBandHeadline(headline: string): string {
  return COMPACT_BAND[headline] ?? headline;
}

// One badge style (fix brief B2): colour marks only the Exceptional/Top
// bands; every other band is neutral and told apart by its word and dot shape.
const NEUTRAL = "border-border bg-background text-foreground";
const ACCENT_CLASSES: Record<FitPresentation["accent"], string> = {
  emerald: "border-success/30 bg-success/10 text-success",
  sky: NEUTRAL,
  amber: NEUTRAL,
  slate: NEUTRAL,
  rose: NEUTRAL,
};

/** Non-color shape indicator for each band. Must be paired with the band text. */
const BAND_DOT: Record<FitPresentation["accent"], string> = {
  emerald: "rounded-full bg-current",
  sky: "rounded-full bg-current",
  amber: "rounded-sm bg-current",
  slate: "rounded-full border border-current bg-transparent",
  rose: "rounded-none border-b-2 border-current bg-transparent",
};

export function CandidateScoreBadge({
  score = null,
  fitLabel = null,
  evidence = null,
  rechecking = false,
  recheckNote: recheckNoteProp = null,
  humanReviewed = false,
  evidencePending = false,
  cvOnly = false,
  className = "",
  hideEvidenceChip = false,
  hideScore = false,
  hideBand = false,
  compact = false,
}: Props) {
  const hasBand = fitLabel != null || score != null;
  if (!hasBand) return null;
  const fit = hasBand ? toFitPresentation(fitLabel, score) : null;
  const counts =
    evidence && (evidence as any).rows ? getEvidenceCounts((evidence as any).rows) : null;
  const support = counts
    ? `${counts.evidenced}/${counts.total} evidenced`
    : evidence && evidence.total > 0 && !hideEvidenceChip
      ? `${evidence.supported}/${evidence.total} evidenced`
      : null;
  const recheckNote =
    recheckNoteProp?.trim() ||
    "This assessment is being re-checked because the role details or the candidate's CV changed after it was produced.";
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      {(() => {
        // Number and word in one pill: "92 · Top".
        const showScore = score != null && !evidencePending && !hideScore;
        const showBand = !!fit && !hideBand;
        if (!showScore && !showBand) return null;
        const tone = fit ? ACCENT_CLASSES[fit.accent] : NEUTRAL;
        return (
          <span
            className={`inline-flex items-center rounded-full border py-0.5 font-medium ${compact ? "gap-1 px-2 text-[11px] whitespace-nowrap" : "gap-1.5 px-2.5 text-[12px]"} ${tone} ${rechecking ? "opacity-70" : ""}`}
            title={
              fit
                ? compact && compactBandHeadline(fit.headline) !== fit.headline
                  ? `${fit.headline} · ${fit.recommendation}`
                  : rechecking
                  ? `${fit.recommendation} · ${recheckNote}`
                  : support
                    ? `${fit.recommendation} · ${support}`
                    : fit.recommendation
                : "Fit score"
            }
            aria-label={[
              showScore ? `Fit score ${Math.round(score!)}` : null,
              showBand
                ? compact
                  ? `Fit band: ${fit!.headline}, ${fit!.recommendation}`
                  : `Fit band: ${fit!.recommendation}`
                : null,
            ]
              .filter(Boolean)
              .join(", ")}
          >
            {showBand && (
              <span className={`inline-block size-2 ${BAND_DOT[fit!.accent]}`} aria-hidden="true" />
            )}
            {showScore && <span className="font-semibold tabular-nums">{Math.round(score!)}</span>}
            {showScore && showBand && (
              <span aria-hidden="true" className="opacity-50">
                ·
              </span>
            )}
            {showBand && (compact ? compactBandHeadline(fit!.headline) : fit!.headline)}
            {showBand && support && <span className="ml-0.5 opacity-70">· {support}</span>}
          </span>
        );
      })()}
      {rechecking && (
        // "Being re-checked", never "Reviewed by our team": rechecking means
        // the assessment is STALE — something behind it changed. This chip used
        // to render the same words as the genuine human-review chip below, so
        // every stale candidate carried a fabricated specialist endorsement,
        // strongest exactly when the number was least reliable.
        // A tooltip on a focusable chip, not a bare title attribute: the
        // re-test found the pill unexplained, since a title only shows on a
        // slow mouse hover and never on touch or keyboard.
        <TooltipProvider delayDuration={120}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                aria-label={`Being re-checked. ${recheckNote}`}
                // The badge also sits inside row links: explaining the chip
                // must not open the candidate.
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                Being re-checked
                <Info className="h-3 w-3" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">{recheckNote}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {evidencePending && !rechecking && (
        <span
          className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          title="The criteria and evidence behind this assessment are not available on this view yet."
        >
          Evidence pending
        </span>
      )}
      {support && !rechecking && !evidencePending && !fit && (
        <span className="text-[11px] text-muted-foreground" title={support}>
          {support}
        </span>
      )}
      {cvOnly && (
        <span
          className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          title={CV_ONLY_EXPLANATION}
        >
          {CV_ONLY_LABEL}
        </span>
      )}
      {humanReviewed && (
        <span
          className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
          title="A TaaSFlow specialist reviewed this assessment by hand."
        >
          Reviewed by our team
        </span>
      )}
    </span>
  );
}
