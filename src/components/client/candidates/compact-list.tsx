import { useIsMobile } from "@/hooks/use-mobile";
import { Link } from "@tanstack/react-router";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { DealbreakerWarnings } from "@/components/client/dealbreaker-warning";
import { UnicornMarker } from "@/components/unicorn-marker";
import { CandidateCard } from "@/components/client/candidate-card";
import { CandidatePrimaryAction } from "@/components/client/candidate-primary-action";
import { clientStageLabel } from "@/lib/client-stage-labels";
import { candidateLineFor } from "@/lib/client-fit-presentation";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";

function candidateHeadline(c: ClientCandidateDTO): string {
  // One resolver, shared with the compact list and the pipeline board — this
  // copy also used ?? on a field that is "" when nothing is known, so its own
  // fallback could never run (audit 1 Sep, F38).
  return candidateLineFor({
    headline: c.candidate.headline,
    current_role: c.candidate.current_role,
    current_company: c.candidate.current_company,
    years_experience: c.candidate.years_experience,
    location: c.candidate.location,
  });
}

/**
 * Decision-first list for the client candidates page.
 *
 * Demoted from the desktop row to the candidate detail page:
 * - coverage bar (must-haves / nice-to-haves counts)
 * - experience and location as standalone columns (now in the one-line headline)
 * - review timeline strip
 * - per-row CV download
 * - "Open" action link
 *
 * The row/card now shows exactly: name, score band chip, one-line headline,
 * stage, and one primary action. The checkbox used for "Compare side by side"
 * stays exactly where it is.
 */
export function CompactList({
  rows,
  orgId,
  orgSearch,
  compareIds,
  onToggleCompare,
}: {
  rows: ClientCandidateDTO[];
  orgId?: string | null;
  orgSearch?: string;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
}) {
  // Render exactly one layout for the current breakpoint. Rendering both and
  // hiding one with CSS put every row in the DOM (and the tab order) twice.
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="grid gap-3">
        {rows.map((c) => (
          <CandidateCard
            key={c.match_id}
            candidate={c}
            orgId={orgId}
            compareSelected={compareIds.includes(c.match_id)}
            compareDisabled={compareIds.length >= 4 && !compareIds.includes(c.match_id)}
            onToggleCompare={onToggleCompare}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-auto rounded-xl border bg-card mb-16">
      {/* taas-stack-table: rows stack into labelled blocks below 640px. */}
      {/* Fixed columns (fix brief B3): name and title take what is left; score,
            stage and action keep their width, so nothing is cut at 968px. */}
      <table className="taas-stack-table w-full table-fixed text-sm">
        <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="w-11 py-2 px-3">
              <span className="sr-only">Compare</span>
            </th>
            <th className="text-left py-2 px-3">Candidate</th>
            <th className="w-[12rem] text-left py-2 px-3">Fit</th>
            <th className="w-[11rem] text-left py-2 px-3">Stage</th>
            <th className="w-[11rem] text-right py-2 px-3">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((c) => (
            <tr key={c.match_id} className="hover:bg-muted/20" data-candidate-row="">
              <td data-label="Compare" className="py-3 px-3 align-middle">
                {/* The label is the hit area (40px on a phone with the
                    switch on, QA L5); the box keeps its size. */}
                <label className="mc-tap">
                  <input
                    type="checkbox"
                    checked={compareIds.includes(c.match_id)}
                    disabled={compareIds.length >= 4 && !compareIds.includes(c.match_id)}
                    onChange={() => onToggleCompare(c.match_id)}
                    aria-label={`Compare ${c.candidate.display_name}`}
                    className="h-5 w-5 shrink-0 cursor-pointer"
                  />
                </label>
              </td>
              <td data-label="Candidate" className="min-w-0 py-3 px-3 align-middle">
                <Link
                  to="/client/candidates/$id"
                  preload="intent"
                  params={{ id: c.match_id }}
                  search={orgSearch ? { org: orgSearch } : undefined}
                  className="block truncate font-medium hover:underline"
                  data-candidate-link=""
                >
                  {c.candidate.display_name}
                  <UnicornMarker unicorn={c.unicorn} className="ml-1" />
                </Link>
                <div className="truncate text-xs text-muted-foreground">{candidateHeadline(c)}</div>
              </td>
              <td data-label="Fit" className="py-3 px-3 align-middle md:whitespace-nowrap">
                <CandidateScoreBadge
                  score={c.score}
                  fitLabel={c.fit_label}
                  evidence={c.evidence_support}
                  unicorn={c.unicorn}
                  cvOnly={c.cv_only}
                  hideEvidenceChip
                />
                <DealbreakerWarnings warnings={c.dealbreaker_warnings} score={c.score} />
              </td>
              <td
                data-label="Stage"
                className="py-3 px-3 text-muted-foreground align-middle md:whitespace-nowrap"
              >
                {clientStageLabel(c.stage)}
              </td>
              <td data-label="Action" className="py-3 px-3 text-right align-middle">
                {orgId ? (
                  <CandidatePrimaryAction
                    orgId={orgId}
                    matchId={c.match_id}
                    stage={c.stage}
                    candidateName={c.candidate.display_name}
                    fitLabel={c.fit_label}
                    score={c.score}
                    size="sm"
                  />
                ) : (
                  <Link
                    to="/client/candidates/$id"
                    preload="intent"
                    params={{ id: c.match_id }}
                    search={orgSearch ? { org: orgSearch } : undefined}
                    className="inline-flex items-center rounded-md bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80"
                    data-row-action=""
                  >
                    Review
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
