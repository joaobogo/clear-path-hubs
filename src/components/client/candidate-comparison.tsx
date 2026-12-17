import { formatEnumLabel } from "@/lib/human-labels";
import { vocabularyEntry } from "@/lib/vocabulary";
import { useMemo, useState } from "react";
import {
  getEvidenceCounts,
  getCoverageRatio,
  formatCoveragePct,
  coverageCountsShort,
} from "@/lib/client/evidence-counts";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Info } from "lucide-react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { Link, useSearch } from "@tanstack/react-router";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { VisibilityNote } from "@/components/client/visibility-note";
import { UnicornMarker } from "@/components/unicorn-marker";
import { ComparisonPdfExportButton } from "@/components/client/candidates/comparison-pdf-export";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  buildCompareMatrix,
  compareConcerns,
  compareEligibility,
  rubricGuard,
  STATUS_LABEL,
  type CompareStatus,
  type CompareMatrixRow,
} from "@/lib/client-compare";
import { humanizeConcernSentence } from "@/lib/client/validation-list";
import { verifiedStrengths } from "@/lib/client/score-breakdown";
import { renderQuote, humanizeSource } from "@/lib/evidence/quote-hygiene";
import { zoneDisplay } from "@/lib/time/zone-label";

const STATUS_META: Record<
  CompareStatus,
  { label: string; icon: string; className: string; cell: string }
> = {
  met: {
    label: STATUS_LABEL.met,
    icon: "✓",
    className: "text-success dark:text-success",
    cell: "bg-success/10 border-success/20",
  },
  partial: {
    label: STATUS_LABEL.partial,
    icon: "◐",
    className: "text-warning-foreground dark:text-warning-foreground",
    cell: "bg-warning/10 border-warning/20",
  },
  unknown: {
    label: STATUS_LABEL.unknown,
    icon: "○",
    className: "text-muted-foreground",
    cell: "bg-muted/40 border-border",
  },
  contradicted: {
    label: STATUS_LABEL.contradicted,
    icon: "✕",
    className: "text-destructive dark:text-destructive",
    cell: "bg-destructive/10 border-destructive/20",
  },
  not_applicable: {
    label: STATUS_LABEL.not_applicable,
    icon: "—",
    className: "text-muted-foreground",
    cell: "bg-muted/30 border-border",
  },
};

/**
 * Multi-axis observations WITHOUT declaring a single "winner".
 * Comparison cards ship one line per axis where candidates differ, and
 * deliberately avoid ranking by numerical score. Ranking questions are
 * left to the human reviewer.
 */
function buildObservations(cands: ClientCandidateDTO[]): string[] {
  if (cands.length < 2) return [];
  const notes: string[] = [];

  // Coverage observation reads the exact strings the "Requirement coverage" row
  // above prints, so the note can never quote a different figure — and it only
  // fires when those displayed figures actually differ.
  const coverShown = cands.map((c) => ({
    name: c.candidate.display_name,
    ratio: getCoverageRatio(c.requirement_rows),
    shown: formatCoveragePct(getCoverageRatio(c.requirement_rows)),
  }));
  const distinctShown = new Set(coverShown.map((x) => x.shown));
  if (distinctShown.size > 1) {
    const ranked = [...coverShown].sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1));
    const leaders = ranked.filter((x) => x.shown === ranked[0].shown);
    notes.push(
      leaders.length === 1
        ? `Requirement coverage differs — ${leaders[0].name} has the highest coverage (${leaders[0].shown}).`
        : `Requirement coverage differs — ${leaders.map((l) => l.name).join(" and ")} share the highest coverage (${ranked[0].shown}).`,
    );
  }

  const exp = [...cands]
    .filter((c) => c.candidate.years_experience != null)
    .sort((a, b) => (b.candidate.years_experience ?? 0) - (a.candidate.years_experience ?? 0));
  if (
    exp.length >= 2 &&
    exp[0].candidate.years_experience !== exp[exp.length - 1].candidate.years_experience
  ) {
    notes.push(
      `Experience depth differs — ${exp[0].candidate.display_name} reports the most years of experience (${exp[0].candidate.years_experience}+).`,
    );
  }

  // SAME counter as the strength board's "Areas to validate" axis — this
  // observation once counted the concerns array while the table counted
  // partial-evidence rows, so the sentence said 3 above a column reading 2
  // (audit S-19). One number, one source.
  const concerns = cands.map((c) => ({
    n: c.candidate.display_name,
    k: getEvidenceCounts(c.requirement_rows ?? []).partial,
  }));
  const maxConcerns = Math.max(...concerns.map((x) => x.k));
  const minConcerns = Math.min(...concerns.map((x) => x.k));
  if (maxConcerns !== minConcerns) {
    // `.find` named only the first candidate on the tie, so the note read
    // "Vasco Santos has 4 areas to validate" beside a table showing Catarina
    // Ribeiro with 4 as well (audit #7, A6-29). The coverage note above
    // already handles ties; this one now does too.
    const most = concerns.filter((x) => x.k === maxConcerns);
    const who =
      most.length === 1
        ? most[0]!.n
        : `${most
            .slice(0, -1)
            .map((m) => m.n)
            .join(", ")} and ${most[most.length - 1]!.n}`;
    notes.push(
      `Validation load differs — ${who} ${most.length === 1 ? "has" : "each have"} ${maxConcerns} area${
        maxConcerns === 1 ? "" : "s"
      } to validate before decision.`,
    );
  }

  notes.push(
    "Use these observations as inputs, not conclusions — final selection should reflect team fit, interview signal, and business context, not raw score.",
  );

  return notes;
}

export function CompareTray({
  selected,
  onClear,
  onOpen,
  disabledReason,
}: {
  selected: ClientCandidateDTO[];
  onClear: () => void;
  onOpen: () => void;
  disabledReason?: string | null;
}) {
  if (selected.length === 0) return null;
  return (
    <div
      data-consent-offset
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] rounded-xl border bg-card shadow-lg px-4 py-3 flex items-center gap-3 max-w-[calc(100vw-2rem)]"
    >
      <div className="text-sm">
        <span className="font-medium">{selected.length} selected</span>
        <span className="hidden sm:inline text-muted-foreground ml-2">
          {selected.map((c) => c.candidate.display_name).join(", ")}
        </span>
      </div>
      {disabledReason && (
        <span className="text-xs text-warning-foreground dark:text-warning-foreground">
          {disabledReason}
        </span>
      )}
      <Button size="sm" onClick={onOpen} disabled={selected.length < 2 || !!disabledReason}>
        Compare
      </Button>
      <Button size="sm" variant="ghost" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}

export function CompareSheet({
  open,
  onOpenChange,
  candidates,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidates: ClientCandidateDTO[];
}) {
  const search = useSearch({ strict: false }) as { org?: string };
  const [diffOnly, setDiffOnly] = useState(false);
  // Client experience switch: the drawer is portalled outside the workspace's
  // .tf-mc scope, so it carries the scope itself to take the mission control
  // look. Presentation only.
  const experienceV2 = useClientExperienceV2();

  // Guard: 2–4 candidates, single position.
  const eligibility = compareEligibility(candidates);
  const positionSafe = eligibility.ok;

  // Requirement grid — the lead surface of the comparison.
  const matrix = useMemo(() => buildCompareMatrix(candidates), [candidates]);

  const observations = buildObservations(candidates);
  const cols = Math.max(1, candidates.length);
  const positionTitle = candidates[0]?.position?.title;

  // Rubric identity must match for the same requirement to mean the same thing.
  const guard = rubricGuard(candidates);

  // Helper: are values across candidates identical? (for "differences only")
  const allSame = (vals: (string | number | null | undefined)[]) => {
    const first = vals[0];
    return vals.every((v) => (v ?? "") === (first ?? ""));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={`flex w-full flex-col overflow-hidden sm:max-w-5xl print:!block print:!max-w-none print:!w-full print:!overflow-visible${
          experienceV2 ? " tf-mc mc-compare-sheet" : ""
        }`}
        data-mc-surface={experienceV2 ? "compare" : undefined}
      >
        <SheetHeader>
          {experienceV2 ? <p className="mc-eyebrow">Deep Search Radar · side by side</p> : null}
          <SheetTitle className={experienceV2 ? "text-2xl" : undefined}>Candidate comparison</SheetTitle>
        </SheetHeader>
        {/* One close control: the sheet's own X (fix brief A7). Only the body
            below scrolls, so the X stays in view (audit 14 Dec, L18). */}
        <div className="-mx-6 -mb-6 min-h-0 flex-1 overflow-y-auto px-6 pb-6 print:!overflow-visible">
          <VisibilityNote className="mt-3" variant="card" />

          {!positionSafe ? (
            <div className="mt-4 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
              {eligibility.reason ??
                "Comparison is only available for candidates on the same role."}
            </div>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-xs text-muted-foreground">
                  {positionTitle && (
                    <>
                      Role: <span className="font-medium text-foreground">{positionTitle}</span> ·{" "}
                      {candidates.length} candidates
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 print:hidden">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={diffOnly}
                      onChange={(e) => setDiffOnly(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-input"
                    />
                    Show only differences
                  </label>
                  <ComparisonPdfExportButton
                    candidates={candidates}
                    matrix={matrix}
                    observations={observations}
                    positionTitle={positionTitle ?? null}
                  />
                </div>
              </div>

              {guard.mismatched && (
                // A one-line badge; the explanation sits in the tooltip (fix brief A7).
                <TooltipProvider delayDuration={120}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        role="status"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning-foreground"
                      >
                        <Info className="h-3 w-3" aria-hidden />
                        Requirements changed between reviews
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs space-y-1 text-xs">
                      <p>{guard.warning}</p>
                      {guard.detail?.map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {/* Requirement grid — met / partially met / unknown, evidence on hover */}
              <RequirementGrid
                candidates={candidates}
                matrix={matrix}
                diffOnly={diffOnly}
                orgSearch={search.org ? { org: search.org } : undefined}
              />

              {/* Visual ranking bands — relative strength per axis, not a single winner. */}
              <RelativeStrengthBoard candidates={candidates} />

              {observations.length > 0 && (
                <div className="mt-3 rounded-lg border bg-muted/30 p-3 text-sm space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Observations
                  </div>
                  {observations.map((o, i) => (
                    <p key={i} className="text-foreground/90">
                      {o}
                    </p>
                  ))}
                </div>
              )}

              {/* Headers */}
              <div
                className="mt-4 grid gap-3 sticky top-0 bg-background/95 backdrop-blur py-3 border-b z-10"
                style={{ gridTemplateColumns: `160px repeat(${cols}, minmax(0, 1fr))` }}
              >
                <div className="text-xs font-medium text-muted-foreground">Candidate</div>
                {candidates.map((c) => (
                  <div key={c.match_id} className="min-w-0">
                    <div className="font-semibold truncate">
                      {c.candidate.display_name}
                      <UnicornMarker unicorn={c.unicorn} className="ml-1" />
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {c.candidate.headline ?? c.position?.title}
                    </div>
                    {/* The number belongs in the header — the audit found the
                      comparison showed only band words while every decision
                      turns on the score (S-19). */}
                    <div className="mt-1 text-xs text-muted-foreground">
                      {typeof c.score === "number" ? (
                        <span className="font-semibold tabular-nums text-foreground">
                          {Math.round(c.score)}
                        </span>
                      ) : null}
                      {typeof c.score === "number" ? " · " : ""}
                      {c.fit.headline}
                    </div>
                    <Link
                      to="/client/candidates/$id"
                      params={{ id: c.match_id }}
                      search={search.org ? { org: search.org } : undefined}
                      className="text-xs text-primary hover:underline"
                    >
                      Open profile →
                    </Link>
                  </div>
                ))}
              </div>

              {/* Fit recommendation row. A decided candidate gets the decision,
                not stale advice — "Prioritise for interview" rendered for a
                HIRED candidate because the band table knows nothing about
                stage (audit S-19). */}
              <ComparisonRow
                label="Recommendation"
                cols={cols}
                hide={
                  diffOnly &&
                  allSame(
                    candidates.map((c) =>
                      c.stage === "hired" || c.stage === "not_moving_forward"
                        ? c.stage
                        : c.fit.recommendation,
                    ),
                  )
                }
              >
                {candidates.map((c) => (
                  <div key={c.match_id} className="text-xs text-foreground/90">
                    {c.stage === "hired"
                      ? "Hired — decision made"
                      : c.stage === "not_moving_forward"
                        ? "Not moving forward — decision made"
                        : c.fit.recommendation}
                  </div>
                ))}
              </ComparisonRow>

              {/* Stage */}
              <ComparisonRow
                label="Stage"
                cols={cols}
                hide={diffOnly && allSame(candidates.map((c) => c.stage))}
              >
                {candidates.map((c) => (
                  <div key={c.match_id} className="text-xs">
                    {/* The CLIENT stage word — the list next door says
                      "Awaiting your review" while this said "Delivered"
                      (audit X-01/C-08). One vocabulary, one audience. */}
                    {vocabularyEntry(c.stage)?.client ?? formatEnumLabel(c.stage)}
                  </div>
                ))}
              </ComparisonRow>

              {/* Availability. Collapses to one line when every candidate says
                the same thing, exactly like Logistics below — printing
                "Available" three times across a comparison row tells the
                reader nothing, and is not a comparison (audit #4, L8). */}
              {allSame(candidates.map((c) => c.candidate.availability ?? "")) ? (
                !diffOnly && (
                  <ComparisonRow label="Availability" cols={1}>
                    <div className="text-xs text-muted-foreground">
                      Same for all candidates:{" "}
                      {candidates[0]?.candidate.availability || "Not provided"}
                    </div>
                  </ComparisonRow>
                )
              ) : (
                <ComparisonRow label="Availability" cols={cols}>
                  {candidates.map((c) => (
                    <div key={c.match_id} className="text-xs">
                      {c.candidate.availability || (
                        <span className="text-muted-foreground">Not provided</span>
                      )}
                    </div>
                  ))}
                </ComparisonRow>
              )}

              {/* Logistics — location + timezone + work authorization. When the
                values are identical for every candidate they collapse to one
                line: the same authorization sentence printed three times told
                the reader nothing (audit S-19). */}
              {allSame(
                candidates.map(
                  (c) =>
                    `${c.candidate.location ?? ""}|${c.candidate.timezone ?? ""}|${c.work_authorization ?? ""}`,
                ),
              ) ? (
                !diffOnly && (
                  <ComparisonRow label="Logistics" cols={1}>
                    <div className="text-xs text-muted-foreground">
                      Same for all candidates:{" "}
                      {candidates[0]?.candidate.location ?? "Location not provided"}
                      {candidates[0]?.candidate.timezone
                        ? ` · TZ ${zoneDisplay(candidates[0].candidate.timezone)}`
                        : ""}
                      {` · Auth: ${candidates[0]?.work_authorization ?? "Not provided"}`}
                    </div>
                  </ComparisonRow>
                )
              ) : (
                <ComparisonRow label="Logistics" cols={cols}>
                  {candidates.map((c) => (
                    <div key={c.match_id} className="text-xs">
                      <div>
                        {c.candidate.location ?? (
                          <span className="text-muted-foreground">Not provided</span>
                        )}
                      </div>
                      {c.candidate.timezone && (
                        <div className="text-muted-foreground">
                          TZ {zoneDisplay(c.candidate.timezone)}
                        </div>
                      )}
                      <div className="text-muted-foreground">
                        Auth: {c.work_authorization ?? "Not provided"}
                      </div>
                    </div>
                  ))}
                </ComparisonRow>
              )}

              {/* Compensation alignment */}
              <ComparisonRow
                label="Compensation"
                cols={cols}
                hide={
                  diffOnly &&
                  allSame(
                    candidates.map(
                      (c) =>
                        `${c.compensation_alignment.verdict}|${c.compensation_alignment.candidate_expectation ?? ""}`,
                    ),
                  )
                }
              >
                {candidates.map((c) => {
                  const comp = c.compensation_alignment;
                  const tone: Record<typeof comp.verdict, string> = {
                    aligned: "taas-bg-success-soft taas-fg-success",
                    over: "taas-bg-warning-soft taas-fg-warning",
                    under: "taas-bg-info-soft taas-fg-info",
                    unknown: "taas-bg-neutral-soft taas-fg-neutral",
                  };
                  const labels: Record<typeof comp.verdict, string> = {
                    aligned: "In range",
                    over: "Above range",
                    under: "Below range",
                    unknown: "Not provided",
                  };
                  return (
                    <div key={c.match_id} className="text-xs space-y-1">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone[comp.verdict]}`}
                      >
                        {labels[comp.verdict]}
                      </span>
                      <div>
                        {comp.candidate_expectation ?? (
                          <span className="text-muted-foreground">Not provided</span>
                        )}
                      </div>
                      {comp.role_range && (
                        <div className="text-muted-foreground">Role: {comp.role_range}</div>
                      )}
                    </div>
                  );
                })}
              </ComparisonRow>

              {/* Experience */}
              <ComparisonRow
                label="Experience"
                cols={cols}
                hide={
                  diffOnly && allSame(candidates.map((c) => c.candidate.years_experience ?? -1))
                }
              >
                {candidates.map((c) => (
                  <div key={c.match_id} className="text-xs">
                    {c.candidate.years_experience != null ? (
                      <span>{c.candidate.years_experience}+ yrs</span>
                    ) : (
                      <span className="text-muted-foreground">Not provided</span>
                    )}
                    {c.candidate.current_role && (
                      <div className="text-muted-foreground truncate">
                        {c.candidate.current_role}
                        {c.candidate.current_company ? ` · ${c.candidate.current_company}` : ""}
                      </div>
                    )}
                  </div>
                ))}
              </ComparisonRow>

              <ComparisonRow
                label="Requirement coverage"
                cols={cols}
                hide={
                  diffOnly &&
                  allSame(candidates.map((c) => getCoverageRatio(c.requirement_rows) ?? -1))
                }
              >
                {candidates.map((c) => {
                  const counts = getEvidenceCounts(c.requirement_rows);
                  const ratio = getCoverageRatio(c.requirement_rows);
                  return (
                    <div key={c.match_id} className="text-xs">
                      <span className="font-medium">{formatCoveragePct(ratio)}</span>
                      {counts.total > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          ({coverageCountsShort(counts)} of {counts.total})
                        </span>
                      )}
                    </div>
                  );
                })}
              </ComparisonRow>

              {/* Strengths */}
              <ComparisonRow label="Strengths" cols={cols}>
                {candidates.map((c) => (
                  <ul key={c.match_id} className="text-xs list-disc pl-4 space-y-0.5">
                    {strengthBullets(c).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                    {strengthBullets(c).length === 0 && (
                      <li className="list-none text-muted-foreground">None recorded.</li>
                    )}
                  </ul>
                ))}
              </ComparisonRow>

              {/* Concerns / validation areas */}
              <ComparisonRow label="Concerns" cols={cols}>
                {candidates.map((candidate) => {
                  // Flagged concerns plus every requirement the grid marks as
                  // not fully met, so "None flagged" never sits beside a
                  // partly-met requirement.
                  const c = { ...candidate, concerns: compareConcerns(candidate, matrix) };
                  return (
                    <ul key={c.match_id} className="text-xs list-disc pl-4 space-y-0.5">
                      {c.concerns.slice(0, 4).map((s, i) => (
                        <li key={i}>{humanizeConcernSentence(s)}</li>
                      ))}
                      {/* A comparison that hides concerns unevenly is worse than
                      no comparison: a candidate with nine flagged concerns and
                      one with four both showed four, side by side, with
                      nothing to distinguish them. Skills below already counted
                      its overflow; this did not. */}
                      {c.concerns.length > 4 && (
                        <li className="list-none text-muted-foreground">
                          +{c.concerns.length - 4} more — open the candidate to read them all
                        </li>
                      )}
                      {c.concerns.length === 0 && (
                        <li className="list-none text-muted-foreground">None flagged.</li>
                      )}
                    </ul>
                  );
                })}
              </ComparisonRow>

              {/* Skills */}
              <ComparisonRow label="Skills" cols={cols}>
                {candidates.map((c) => (
                  <div key={c.match_id} className="text-xs">
                    {c.skills.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {c.skills.slice(0, 12).map((s, i) => (
                          <span key={i} className="rounded bg-muted px-1.5 py-0.5">
                            {s}
                          </span>
                        ))}
                        {c.skills.length > 12 && (
                          <span className="text-muted-foreground">+{c.skills.length - 12}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Not provided</span>
                    )}
                  </div>
                ))}
              </ComparisonRow>

              {/* Education */}
              <ComparisonRow label="Education" cols={cols}>
                {candidates.map((c) => (
                  <ul key={c.match_id} className="text-xs space-y-1">
                    {c.education.slice(0, 3).map((e, i) => (
                      <li key={i}>
                        <div className="font-medium">{e.degree ?? "Not provided"}</div>
                        {e.institution && (
                          <div className="text-muted-foreground truncate">{e.institution}</div>
                        )}
                      </li>
                    ))}
                    {c.education.length > 3 && (
                      <li className="text-muted-foreground">+{c.education.length - 3} more</li>
                    )}
                    {c.education.length === 0 && (
                      <li className="text-muted-foreground">Not provided</li>
                    )}
                  </ul>
                ))}
              </ComparisonRow>

              {/* Interview focus */}
              <div className="mt-6">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                  Suggested interview focus
                </div>
                <div
                  className="grid gap-3"
                  style={{ gridTemplateColumns: `160px repeat(${cols}, minmax(0, 1fr))` }}
                >
                  <div />
                  {candidates.map((c) => (
                    <ul key={c.match_id} className="text-xs space-y-1 list-disc pl-4">
                      {/* Interview questions for a decided candidate are stale
                        advice (audit S-19). */}
                      {c.stage === "hired" || c.stage === "not_moving_forward" ? (
                        <li className="list-none text-muted-foreground">
                          Decision already made — no interview needed.
                        </li>
                      ) : (
                        <>
                          {c.interview_guide.slice(0, 3).map((q, i) => (
                            <li key={i}>{q.question}</li>
                          ))}
                          {c.interview_guide.length > 3 && (
                            <li className="list-none text-muted-foreground">
                              +{c.interview_guide.length - 3} more on the candidate page
                            </li>
                          )}
                          {c.interview_guide.length === 0 && (
                            <li className="list-none text-muted-foreground">
                              No suggestions available.
                            </li>
                          )}
                        </>
                      )}
                    </ul>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Side-by-side requirement grid: one row per requirement, one column per
 * candidate, met / partially met / unknown per cell. Hovering (or focusing)
 * a cell reveals the evidence snippet behind that judgement — never a score.
 */
function RequirementGrid({
  candidates,
  matrix,
  diffOnly,
  orgSearch,
}: {
  candidates: ClientCandidateDTO[];
  matrix: CompareMatrixRow[];
  diffOnly: boolean;
  orgSearch?: { org: string };
}) {
  const cols = Math.max(1, candidates.length);
  const rows = diffOnly ? matrix.filter((r) => !r.uniform) : matrix;
  const template = { gridTemplateColumns: `minmax(150px, 1.2fr) repeat(${cols}, minmax(0, 1fr))` };

  // Counted over the whole matrix, never the "differences only" subset, so
  // ticking that box cannot appear to change how a candidate did.
  const mustHaveRows = matrix.filter((r) => r.importance === "must_have");
  const tallyFor = (matchId: string) => {
    const mine = mustHaveRows.map((r) => r.cells.find((c) => c.match_id === matchId));
    return {
      met: mine.filter((c) => c?.status === "met").length,
      partial: mine.filter((c) => c?.status === "partial").length,
      total: mustHaveRows.length,
    };
  };

  return (
    <section className="mt-4" aria-label="Requirement comparison grid">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Requirement grid
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          {(["met", "partial", "unknown"] as CompareStatus[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1">
              <span aria-hidden className={STATUS_META[k].className}>
                {STATUS_META[k].icon}
              </span>
              {STATUS_META[k].label}
            </span>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">
          {matrix.length === 0
            ? "No structured requirements are recorded for this role yet."
            : "These candidates land identically on every requirement."}
        </p>
      ) : (
        <TooltipProvider delayDuration={120}>
          <div className="mt-2 overflow-x-auto">
            <div className="min-w-[36rem]">
              <div
                className="sticky top-0 z-10 grid gap-2 border-b bg-background/95 py-2 backdrop-blur"
                style={template}
              >
                <div className="text-xs font-medium text-muted-foreground">Requirement</div>
                {candidates.map((c) => {
                  // The headline the grid never gave: how each candidate did on
                  // the requirements that actually filter, without reading every
                  // cell in the column.
                  const t = tallyFor(c.match_id);
                  const complete = t.total > 0 && t.met === t.total;
                  return (
                    <div key={c.match_id} className="min-w-0">
                      <div className="truncate text-sm font-semibold">
                        {c.candidate.display_name}
                        <UnicornMarker unicorn={c.unicorn} className="ml-1" />
                      </div>
                      {t.total > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          <span
                            className={
                              complete
                                ? "font-semibold text-success dark:text-success"
                                : "font-semibold text-foreground"
                            }
                          >
                            {t.met}/{t.total}
                          </span>{" "}
                          must-haves
                          {t.partial > 0 ? ` · ${t.partial} partial` : ""}
                        </div>
                      )}
                      <Link
                        to="/client/candidates/$id"
                        params={{ id: c.match_id }}
                        search={orgSearch}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Review →
                      </Link>
                    </div>
                  );
                })}
              </div>

              {rows.map((r) => (
                <div
                  key={r.key}
                  className="grid items-stretch gap-2 border-b py-2"
                  style={template}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-sm leading-snug">{r.label}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {r.importance === "must_have" ? "Must-have" : "Preferred"}
                    </div>
                  </div>
                  {r.cells.map((cell) => {
                    const meta = STATUS_META[cell.status];
                    return (
                      <Tooltip key={cell.match_id}>
                        <TooltipTrigger asChild>
                          <div
                            tabIndex={0}
                            className={`rounded-md border px-2 py-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring ${meta.cell}`}
                          >
                            <span className={`font-medium ${meta.className}`}>
                              <span aria-hidden className="mr-1">
                                {meta.icon}
                              </span>
                              {meta.label}
                            </span>
                            {/* The quote used to sit here, clamped to two lines
                                in every cell. Across four candidates and ten
                                requirements that is forty truncated fragments
                                competing with the statuses, and the same quote
                                is already one hover away. The verdict stays,
                                the wall of text goes. */}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-xs">
                          {cell.status === "met" || cell.status === "partial" || cell.evidence ? (
                            <>
                              {/* Cleaned, like every other CV-derived line we
                                  render — raw slices open mid-word. */}
                              <p>{renderQuote(cell.evidence) || "Direct evidence confirmed."}</p>
                              {cell.source && (
                                <p className="mt-1 text-muted-foreground">
                                  {/* "cv:435-590" is an offset, not a source
                                      a client can read (audit S-22). */}
                                  Source: {humanizeSource(cell.source)}
                                </p>
                              )}
                            </>
                          ) : (
                            <p>No direct evidence found for this requirement.</p>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </TooltipProvider>
      )}
    </section>
  );
}

function ComparisonRow({
  label,
  cols,
  hide = false,
  children,
}: {
  label: string;
  cols: number;
  hide?: boolean;
  children: React.ReactNode;
}) {
  if (hide) return null;
  return (
    <div
      className="grid gap-3 py-2 border-b"
      style={{ gridTemplateColumns: `160px repeat(${cols}, minmax(0, 1fr))` }}
    >
      <div className="text-xs text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

/**
 * Strengths bullets shown in the comparison — the same list the candidate's own
 * page prints under "What lifts the score", so the "Verified strengths" number
 * always equals the bullets a reader finds there. Reading the raw strengths
 * array with a cap of four made three different candidates all show "4".
 */
function strengthBullets(c: ClientCandidateDTO): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of verifiedStrengths(c)) {
    const text = typeof raw === "string" ? raw.trim() : String(raw ?? "").trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

/**
 * Visual ranking board — shows relative strength per axis using dots (●○○).
 * Never picks a single winner; every axis is independent, and score is only
 * one axis among many.
 */
function RelativeStrengthBoard({ candidates }: { candidates: ClientCandidateDTO[] }) {
  if (candidates.length < 2) return null;

  type Axis = { key: string; label: string; values: number[]; format?: (n: number) => string };
  const axes: Axis[] = [
    {
      key: "coverage",
      label: "Requirements evidenced",
      values: candidates.map((c) => getCoverageRatio(c.requirement_rows) ?? 0),
      format: (n) => formatCoveragePct(n),
    },
    {
      key: "experience",
      label: "Experience",
      values: candidates.map((c) => c.candidate.years_experience ?? 0),
      format: (n) => (n ? `${n}+ yrs` : "—"),
    },
    {
      key: "strengths",
      label: "Verified strengths",
      // Same list the Strengths row prints, so number == bullet count.
      values: candidates.map((c) => strengthBullets(c).length),
      format: (n) => `${n}`,
    },
    {
      key: "validation",
      label: "Areas to validate",
      values: candidates.map((c) => {
        const counts = getEvidenceCounts(c.requirement_rows);
        return -counts.partial; // inverse: fewer partial matches = stronger
      }),
      format: (n) => `${Math.abs(n)}`,
    },
  ];

  return (
    <div className="mt-4 rounded-xl border bg-gradient-to-br from-primary/[0.03] to-transparent p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Relative strength — axis by axis
        </div>
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
          ● Strongest · ◐ Mid · ○ Weakest
        </div>
      </div>
      <div className="space-y-2.5">
        {axes.map((axis) => {
          // Ranked by DISTINCT value, not by position on a continuous scale.
          // The old `(v - min) / span > 0.66` test handed the same "strongest"
          // dot to two candidates with different numbers — one area to validate
          // and two both read as ● whenever a third candidate sat far enough
          // below them (audit #4, L8). Equal values share a dot; different
          // values never do.
          const distinct = [...new Set(axis.values)].sort((a, b) => b - a);
          const dotFor = (v: number): { dot: string; cls: string } => {
            if (distinct.length < 2) {
              // Everyone is level. Nobody is the strongest.
              return { dot: "◐", cls: "text-warning-foreground dark:text-warning-foreground" };
            }
            const rank = distinct.indexOf(v);
            if (rank === 0) return { dot: "●", cls: "text-success" };
            if (rank === distinct.length - 1) return { dot: "○", cls: "text-muted-foreground" };
            return { dot: "◐", cls: "text-warning-foreground dark:text-warning-foreground" };
          };
          return (
            <div key={axis.key} className="grid gap-3 sm:grid-cols-[9rem_1fr] items-center">
              <div className="text-xs font-medium text-foreground/80">{axis.label}</div>
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: `repeat(${candidates.length}, minmax(0, 1fr))` }}
              >
                {candidates.map((c, i) => {
                  const v = axis.values[i];
                  const { dot, cls } = dotFor(v);
                  return (
                    <div
                      key={c.match_id}
                      className="flex items-center gap-2 rounded-md border bg-card px-2 py-1.5"
                    >
                      <span className={`text-lg leading-none ${cls}`} aria-hidden>
                        {dot}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[11px] text-muted-foreground">
                          {c.candidate.display_name}
                        </div>
                        <div className="text-xs font-semibold tabular-nums">
                          {axis.format ? axis.format(v) : String(v)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Ranking is per axis. No single candidate is the winner across all dimensions — weigh these
        signals against your team fit and interview evidence.
      </p>
    </div>
  );
}
