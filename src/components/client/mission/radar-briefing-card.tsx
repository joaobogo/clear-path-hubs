import { useLayoutEffect, useRef, useState } from "react";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";
import { BuildChecklistLine, buildInProps } from "./build-in";
import type { ChecklistItem } from "./first-build";
import type { RadarBriefing } from "@/lib/client/radar-briefing";

/**
 * The Deep Search Radar briefing (spec section 5, Appendix C). The words come
 * from buildRadarBriefing; this only lays them out. aria-live so a screen
 * reader hears the briefing change after a refresh.
 *
 * Round 3 · build-in: while the Overview is still loading, the card is already
 * here at its final size (same orb, same type, shimmer bars where the words
 * go) and its eyebrow reads the live build checklist. When everything is in,
 * the checklist crossfades into the normal "DEEP SEARCH RADAR · …" line in the
 * same slot, so nothing moves.
 */
export function RadarBriefingCard({
  briefing,
  canCreateRoles,
  statusWord = "LIVE",
  hidePrimary = false,
  loading = false,
  checklist,
  animate = false,
}: {
  briefing: RadarBriefing;
  /** Viewers can't start roles, so they get no "Start a new role" button. */
  canCreateRoles: boolean;
  /**
   * The word after "DEEP SEARCH RADAR ·" (briefingStatusWord). The green live
   * dot shows only with "LIVE" (round 3: no LIVE when nothing runs).
   */
  statusWord?: string;
  /** The "Waiting on you" strip below carries the one review button. */
  hidePrimary?: boolean;
  /** The briefing's data is not in yet: hold the card's shape, claim nothing. */
  loading?: boolean;
  /** The build checklist, while any part of the page is still loading. */
  checklist?: readonly ChecklistItem[] | null;
  /** First build of the session: the words fade and rise in. */
  animate?: boolean;
}) {
  const primaryIsNewRole = briefing.primary.to === "/client/positions/new";
  const showPrimary = !hidePrimary && (!primaryIsNewRole || canCreateRoles);
  const showSecondary = canCreateRoles && !primaryIsNewRole;
  const live = statusWord === "LIVE";
  const building = loading || (checklist?.some((c) => c.state === "loading") ?? false);
  const showChecklist = building && !!checklist;
  // Wave 5 (CLS): the loading card holds room for a headline, a line and a
  // button. When the briefing turned out shorter (no button because the
  // strip carries it, no second line) the card shrank ~18px as it filled in
  // and everything below jumped up. The words now keep the height the
  // loading card had on this visit, centred in it.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [heldHeight, setHeldHeight] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    if (!loading || !bodyRef.current) return;
    const h = bodyRef.current.getBoundingClientRect().height;
    if (h > 0) setHeldHeight((prev) => (prev === h ? prev : h));
  }, [loading]);
  return (
    <Card
      emphasis="hero"
      className="mc-briefing p-5 sm:p-8"
      aria-labelledby="radar-briefing-headline"
      aria-busy={building || undefined}
      data-building={building ? "true" : undefined}
    >
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        {/* Round 3: the orb shrinks on a phone (mission-control.css) so the
            "Waiting on you" strip fits on the first screen. */}
        <div className="mc-briefing__orb shrink-0">
          <RadarOrb size="L" state={loading ? "working" : briefing.orb} />
        </div>
        <div
          ref={bodyRef}
          className="mc-briefing__body flex min-w-0 w-full flex-1 flex-col justify-center"
          style={!loading && heldHeight ? { minHeight: heldHeight } : undefined}
          aria-live="polite"
        >
          <p className="mc-eyebrow mc-build-swap justify-items-center sm:justify-items-start">
            <span aria-hidden={showChecklist || undefined} data-swap="radar">
              {live && !loading ? <span aria-hidden="true" className="mc-live-dot" /> : null} DEEP SEARCH RADAR ·{" "}
              {loading ? "" : statusWord}
            </span>
            <span aria-hidden={!showChecklist || undefined} data-swap="build">
              {checklist ? <BuildChecklistLine items={checklist} /> : null}
            </span>
          </p>
          {loading ? (
            <>
              <h2
                id="radar-briefing-headline"
                className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl"
                style={{ color: "var(--mc-text)" }}
              >
                <span className="sr-only">Building your dashboard</span>
                <span aria-hidden="true" className="taas-shimmer mc-skel-text" style={{ width: "min(26rem, 78%)" }} />
                {"\u200b"}
              </h2>
              <p className="mt-2 text-sm sm:text-base" aria-hidden="true">
                <span className="taas-shimmer mc-skel-text" style={{ width: "min(20rem, 60%)" }} />
                {"\u200b"}
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row" aria-hidden="true">
                <span className="mc-btn taas-shimmer mc-skel-btn" />
              </div>
            </>
          ) : (
            <>
              <h2
                id="radar-briefing-headline"
                className={["mt-2 text-2xl font-semibold leading-tight sm:text-3xl", buildInProps(animate, 0).className]
                  .filter(Boolean)
                  .join(" ")}
                style={{ color: "var(--mc-text)", ...buildInProps(animate, 0).style }}
              >
                {briefing.headline}
              </h2>
              {briefing.support ? (
                <p
                  className={["mt-2 text-sm sm:text-base", buildInProps(animate, 1).className].filter(Boolean).join(" ")}
                  style={{ color: "var(--mc-text-2)", ...buildInProps(animate, 1).style }}
                >
                  {briefing.support}
                </p>
              ) : null}
              {showPrimary || showSecondary ? (
                <div
                  className={["mt-5 flex flex-col gap-3 sm:flex-row", buildInProps(animate, 2).className]
                    .filter(Boolean)
                    .join(" ")}
                  style={buildInProps(animate, 2).style}
                >
                  {showPrimary ? (
                    <ButtonLink
                      variant="primary"
                      to={briefing.primary.to}
                      params={briefing.primary.params}
                      search={briefing.primary.search}
                    >
                      {briefing.primary.label}
                    </ButtonLink>
                  ) : null}
                  {showSecondary ? (
                    // On a phone the sticky "+ New role" already offers this
                    // (round 3: no duplicate "Start a new role").
                    <span className="mc-briefing__secondary hidden md:contents">
                      <ButtonLink variant="secondary" to={briefing.secondary.to}>
                        {briefing.secondary.label}
                      </ButtonLink>
                    </span>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

/** useLayoutEffect in the browser, a no-op on the server (no warning in SSR). */
const useIsoLayoutEffect: typeof useLayoutEffect =
  typeof window === "undefined" ? () => undefined : useLayoutEffect;
