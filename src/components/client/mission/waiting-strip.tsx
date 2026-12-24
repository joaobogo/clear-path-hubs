import { Link } from "@tanstack/react-router";
import { UnicornMarker } from "@/components/unicorn-marker";
import { ButtonLink } from "./buttons";
import { buildInProps, useCountUp } from "./build-in";
import type { WaitingStripModel } from "./overview-model";
import { waitingParts } from "@/lib/kpis/waiting-on-you";

/**
 * Round 3 · Overview "Waiting on you" strip (report 18 Dec, item 6): the top
 * three candidates waiting for the client's answer as chips (initials, name,
 * score, role), the count and ONE "Review N" button. Sits right under the
 * briefing so a phone shows names and scores on its first screen.
 *
 * The heading is everything waiting (to review + interview feedback) with its
 * two parts beside it; "Review N" is only the candidates to review, the length
 * of the list it opens (src/lib/kpis/waiting-on-you.ts). Interview feedback
 * gets its own "Give feedback" button, without a number.
 */
export function WaitingStrip({
  model,
  positionId,
  animate = false,
}: {
  model: WaitingStripModel;
  /** Set while the Overview is filtered to one role. */
  positionId?: string | null;
  /** First build of the session: the count counts up and the chips arrive one by one. */
  animate?: boolean;
}) {
  const feedback = model.feedback ?? 0;
  const total = model.total ?? model.count + feedback;
  const shown = useCountUp(total, animate);
  if (total <= 0) return null;
  const search: Record<string, unknown> = { review: "awaiting" };
  if (positionId) search.position = positionId;
  const feedbackSearch: Record<string, unknown> = { view: "board", stage: "interview_process" };
  if (positionId) feedbackSearch.position = positionId;
  const parts = waitingParts({ to_review: model.count, feedback, total });
  return (
    <section className="mc-card mc-waiting-strip p-4 sm:px-5" aria-labelledby="mc-waiting-heading" data-waiting-strip="true">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <h2
          id="mc-waiting-heading"
          className={["flex shrink-0 items-baseline gap-2 text-sm font-semibold", buildInProps(animate, 0).className]
            .filter(Boolean)
            .join(" ")}
          style={buildInProps(animate, 0).style}
        >
          <span
            className="mc-num text-2xl leading-none"
            // Holds the final width while it counts up, so the words beside it stay put.
            style={{ color: "var(--mc-text)", minWidth: `${String(total).length}ch`, fontVariantNumeric: "tabular-nums" }}
          >
            {shown}
          </span>
          <span className="flex flex-col">
            <span style={{ color: "var(--mc-text-2)" }}>waiting on you</span>
            {/* Only when there are two kinds: "6 waiting on you" next to
                "Review 3" needs the other 3 named. */}
            {feedback > 0 ? (
              <span className="text-xs font-normal" style={{ color: "var(--mc-muted)" }} data-waiting-parts="true">
                {parts.join(" · ")}
              </span>
            ) : null}
          </span>
        </h2>
        {model.people.length > 0 ? (
          <ul className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap" aria-label="Top candidates waiting on you">
            {model.people.map((p, i) => (
              <li
                key={p.match_id}
                className={["min-w-0", buildInProps(animate, i + 1).className].filter(Boolean).join(" ")}
                style={buildInProps(animate, i + 1).style}
              >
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
        <div
          className={["flex shrink-0 flex-col gap-2 sm:flex-row", buildInProps(animate, model.people.length + 1).className]
            .filter(Boolean)
            .join(" ")}
          style={buildInProps(animate, model.people.length + 1).style}
        >
          {model.count > 0 ? (
            <ButtonLink variant="primary" to="/client/candidates" search={search} block>
              Review {model.count}
            </ButtonLink>
          ) : null}
          {feedback > 0 ? (
            <ButtonLink
              variant={model.count > 0 ? "secondary" : "primary"}
              to="/client/candidates"
              search={feedbackSearch}
              block
            >
              Give feedback
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/**
 * Round 3 · build-in: the strip's final shape while its data loads (count,
 * three chips, the button), so the reveal does not move anything below.
 */
export function WaitingStripSkeleton({ chips = 3 }: { chips?: number }) {
  return (
    <section className="mc-card mc-waiting-strip p-4 sm:px-5" aria-hidden="true" data-waiting-strip-skeleton="true">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <p className="flex shrink-0 items-baseline gap-2 text-sm font-semibold">
          <span className="mc-num text-2xl leading-none">
            <span className="taas-shimmer mc-skel-text" style={{ width: "1.2em" }} />
            {"\u200b"}
          </span>
          <span className="taas-shimmer mc-skel-text" style={{ width: "7.5rem" }} />
        </p>
        <ul className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap">
          {Array.from({ length: chips }, (_, i) => (
            <li key={i} className="min-w-0">
              <span className="mc-chip-person sm:w-[13.5rem]">
                <span className="mc-chip-person__avatar taas-shimmer" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    <span className="taas-shimmer mc-skel-text" style={{ width: "80%" }} />
                    {"\u200b"}
                  </span>
                  <span className="block text-xs">
                    <span className="taas-shimmer mc-skel-text" style={{ width: "55%" }} />
                    {"\u200b"}
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="shrink-0">
          <span className="mc-btn mc-btn--block taas-shimmer mc-skel-btn md:!w-[8.5rem]" />
        </div>
      </div>
    </section>
  );
}
