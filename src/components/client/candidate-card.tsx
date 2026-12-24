import { Link, useSearch } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { DealbreakerWarnings } from "@/components/client/dealbreaker-warning";
import { UnicornMarker } from "@/components/unicorn-marker";
import { CandidatePrimaryAction } from "@/components/client/candidate-primary-action";
import { clientStageLabel } from "@/lib/client-stage-labels";
import { candidateLineFor } from "@/lib/client-fit-presentation";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";

function cardHeadline(c: ClientCandidateDTO): string {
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
 * Decision-first candidate card for client surfaces.
 *
 * Demoted from this card to the candidate detail page:
 * - full evidence bullets
 * - practical-fit chips (availability, compensation, location)
 * - review timeline strip
 * - one-click CV download
 * - undo window / next-step note
 *
 * The card now shows exactly: name, score band chip, one-line headline,
 * stage, and one primary action. Tapping the name or action opens the detail
 * page where everything above is still one click away.
 */
export function CandidateCard({
  candidate,
  orgId: orgIdProp,
  compareSelected,
  compareDisabled,
  onToggleCompare,
}: {
  candidate: ClientCandidateDTO;
  /** Active workspace id. Falls back to the ?org search param when omitted. */
  orgId?: string | null;
  compareSelected?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (id: string) => void;
}) {
  const search = useSearch({ strict: false }) as { org?: string };
  const c = candidate;
  const orgId = orgIdProp ?? search.org ?? null;

  return (
    <div
      data-candidate-card=""
      className={`group relative min-w-0 max-w-full overflow-hidden rounded-xl border bg-card p-4 transition hover:shadow-md hover:border-primary/40 ${
        compareSelected ? "ring-2 ring-primary/40" : ""
      }`}
    >
      {onToggleCompare && (
        // The label is the touch target; the box itself stays a fixed 20x20
        // (fix brief C: it rendered as a tall stretched pill on a phone).
        <label className="absolute right-1 top-1 flex min-h-11 items-center gap-1.5 px-2 text-xs text-muted-foreground cursor-pointer select-none">
          <Checkbox
            checked={!!compareSelected}
            disabled={compareDisabled && !compareSelected}
            onCheckedChange={() => onToggleCompare(c.match_id)}
            aria-label={`Compare ${c.candidate.display_name}`}
            className="h-5 w-5 shrink-0"
          />
          Compare
        </label>
      )}

      <div className="min-w-0 pr-20">
        <Link
          to="/client/candidates/$id"
          params={{ id: c.match_id }}
          search={search.org ? { org: search.org } : undefined}
          className="block text-sm font-semibold hover:underline truncate"
          data-candidate-link=""
        >
          {c.candidate.display_name}
          <UnicornMarker unicorn={c.unicorn} className="ml-1" />
        </Link>
        <p className="mt-0.5 text-xs text-muted-foreground truncate">{cardHeadline(c)}</p>
      </div>

      {/* One row: score · stage (fix brief C). */}
      <div className="mt-2 flex min-w-0 items-center gap-2">
        <CandidateScoreBadge
          score={c.score}
          fitLabel={c.fit_label}
          evidence={c.evidence_support}
          unicorn={c.unicorn}
          cvOnly={c.cv_only}
          hideEvidenceChip
          className="shrink-0 flex-nowrap"
        />
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          <span aria-hidden>· </span>
          {clientStageLabel(c.stage)}
        </span>
      </div>

      <div className="mt-3">
        <DealbreakerWarnings warnings={c.dealbreaker_warnings} score={c.score} />
        {orgId ? (
          <CandidatePrimaryAction
            orgId={orgId}
            matchId={c.match_id}
            stage={c.stage}
            candidateName={c.candidate.display_name}
            fitLabel={c.fit_label}
            score={c.score}
          />
        ) : (
          <Link
            to="/client/candidates/$id"
            params={{ id: c.match_id }}
            search={search.org ? { org: search.org } : undefined}
            className="inline-flex items-center rounded-md bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80"
          >
            Review
          </Link>
        )}
      </div>
    </div>
  );
}
