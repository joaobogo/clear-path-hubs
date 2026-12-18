import { Link } from "@tanstack/react-router";
import { UnicornMarker } from "@/components/unicorn-marker";
import { ButtonLink } from "./buttons";
import type { WaitingStripModel } from "./overview-model";

/**
 * Round 3 · Overview "Waiting on you" strip (report 18 Dec, item 6): the top
 * three candidates waiting for the client's answer as chips (initials, name,
 * score, role), the count and ONE "Review N" button. Sits right under the
 * briefing so a phone shows names and scores on its first screen.
 */
export function WaitingStrip({
  model,
  positionId,
}: {
  model: WaitingStripModel;
  /** Set while the Overview is filtered to one role. */
  positionId?: string | null;
}) {
  if (model.count <= 0) return null;
  const search: Record<string, unknown> = { review: "awaiting" };
  if (positionId) search.position = positionId;
  return (
    <section className="mc-card mc-waiting-strip p-4 sm:px-5" aria-labelledby="mc-waiting-heading" data-waiting-strip="true">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <h2 id="mc-waiting-heading" className="flex shrink-0 items-baseline gap-2 text-sm font-semibold">
          <span className="mc-num text-2xl leading-none" style={{ color: "var(--mc-text)" }}>
            {model.count}
          </span>
          <span style={{ color: "var(--mc-text-2)" }}>waiting on you</span>
        </h2>
        {model.people.length > 0 ? (
          <ul className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap" aria-label="Top candidates waiting on you">
            {model.people.map((p) => (
              <li key={p.match_id} className="min-w-0">
                <Link
                  to="/client/candidates/$id"
                  params={{ id: p.match_id }}
                  className="mc-chip-person"
                  data-candidate-chip="true"
                >
                  <span className="mc-chip-person__avatar" aria-hidden="true">
                    {p.initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium" style={{ color: "var(--mc-text)" }}>
                      {p.name}
                      <UnicornMarker unicorn={p.unicorn} />
                    </span>
                    {p.role ? (
                      <span className="block truncate text-xs" style={{ color: "var(--mc-muted)" }}>
                        {p.role}
                      </span>
                    ) : null}
                  </span>
                  {p.score != null ? (
                    <span className="mc-score-pill" aria-label={`Fit score ${p.score}`}>
                      {p.score}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <span className="flex-1" />
        )}
        <div className="shrink-0">
          <ButtonLink variant="primary" to="/client/candidates" search={search} block>
            Review {model.count}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
