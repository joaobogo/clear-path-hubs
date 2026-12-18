import { Link } from "@tanstack/react-router";
import { UnicornMarker } from "@/components/unicorn-marker";
import { DealbreakerWarnings } from "@/components/client/dealbreaker-warning";
import { CandidatePrimaryAction } from "@/components/client/candidate-primary-action";
import { clientStageLabel } from "@/lib/client-stage-labels";
import { candidateLineFor } from "@/lib/client-fit-presentation";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { ScoreRing, ringTone } from "./score-ring";
import { whyFitSnippet } from "./candidate-evidence-model";

/**
 * Round 3 · Candidates list rows, switch on (report 18 Dec: "list rows with
 * score ring and why-fit snippet"). One layout for every width: compare tick,
 * score ring, name, one-line headline, ONE "why fit" line from the
 * candidate's own evidence, stage and the same primary action the table had.
 * Rows keep data-candidate-row / data-candidate-link so J / K still work.
 */
export function MissionCandidateRows({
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
  return (
    <ul className="mc-cand-rows mb-16" aria-label="Candidates" data-mc-candidate-rows="true">
      {rows.map((c) => {
        const why = c.fit?.assessed === false ? null : whyFitSnippet(c);
        const headline = candidateLineFor({
          headline: c.candidate.headline,
          current_role: c.candidate.current_role,
          current_company: c.candidate.current_company,
          years_experience: c.candidate.years_experience,
          location: c.candidate.location,
        });
        const selected = compareIds.includes(c.match_id);
        return (
          <li key={c.match_id} className="mc-cand-row" data-candidate-row="" data-selected={selected ? "true" : undefined}>
            <label className="mc-tap mc-cand-row__tick">
              <input
                type="checkbox"
                checked={selected}
                disabled={compareIds.length >= 4 && !selected}
                onChange={() => onToggleCompare(c.match_id)}
                aria-label={`Compare ${c.candidate.display_name}`}
                className="h-5 w-5 shrink-0 cursor-pointer"
              />
            </label>
            <ScoreRing score={c.score} tone={ringTone(c.fit?.accent)} />
            <div className="mc-cand-row__main">
              <Link
                to="/client/candidates/$id"
                preload="intent"
                params={{ id: c.match_id }}
                search={orgSearch ? { org: orgSearch } : undefined}
                className="mc-cand-row__name"
                data-candidate-link=""
              >
                {c.candidate.display_name}
                <UnicornMarker unicorn={c.unicorn} className="ml-1" />
              </Link>
              <span className="mc-cand-row__sub">
                {[c.fit?.assessed === false ? "Assessment in review" : c.fit?.headline, headline, c.position?.title]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {why ? <span className="mc-cand-row__why">{why}</span> : null}
              <DealbreakerWarnings warnings={c.dealbreaker_warnings} score={c.score} />
            </div>
            <span className="mc-cand-row__stage">{clientStageLabel(c.stage)}</span>
            <div className="mc-cand-row__action">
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
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
