import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";
import type { RadarBriefing } from "@/lib/client/radar-briefing";

/**
 * The Deep Search Radar briefing (spec section 5, Appendix C). The words come
 * from buildRadarBriefing; this only lays them out. aria-live so a screen
 * reader hears the briefing change after a refresh.
 */
export function RadarBriefingCard({
  briefing,
  canCreateRoles,
  statusWord = "LIVE",
  hidePrimary = false,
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
}) {
  const primaryIsNewRole = briefing.primary.to === "/client/positions/new";
  const showPrimary = !hidePrimary && (!primaryIsNewRole || canCreateRoles);
  const showSecondary = canCreateRoles && !primaryIsNewRole;
  const live = statusWord === "LIVE";
  return (
    <Card emphasis="hero" className="mc-briefing p-5 sm:p-8" aria-labelledby="radar-briefing-headline">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        {/* Round 3: the orb shrinks on a phone (mission-control.css) so the
            "Waiting on you" strip fits on the first screen. */}
        <div className="mc-briefing__orb shrink-0">
          <RadarOrb size="L" state={briefing.orb} />
        </div>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="mc-eyebrow">
            {live ? <span aria-hidden="true" className="mc-live-dot" /> : null} DEEP SEARCH RADAR ·{" "}
            {statusWord}
          </p>
          <h2
            id="radar-briefing-headline"
            className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl"
            style={{ color: "var(--mc-text)" }}
          >
            {briefing.headline}
          </h2>
          {briefing.support ? (
            <p className="mt-2 text-sm sm:text-base" style={{ color: "var(--mc-text-2)" }}>
              {briefing.support}
            </p>
          ) : null}
          {showPrimary || showSecondary ? (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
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
        </div>
      </div>
    </Card>
  );
}
