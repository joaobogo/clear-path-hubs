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
}: {
  briefing: RadarBriefing;
  /** Viewers can't start roles, so they get no "Start a new role" button. */
  canCreateRoles: boolean;
}) {
  const primaryIsNewRole = briefing.primary.to === "/client/positions/new";
  const showPrimary = !primaryIsNewRole || canCreateRoles;
  const showSecondary = canCreateRoles && !primaryIsNewRole;
  return (
    <Card emphasis="hero" className="p-5 sm:p-8" aria-labelledby="radar-briefing-headline">
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-left">
        <div className="shrink-0">
          <RadarOrb size="L" state={briefing.orb} />
        </div>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="mc-eyebrow">
            <span aria-hidden="true" className="mc-live-dot" /> DEEP SEARCH RADAR · LIVE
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
                <ButtonLink variant="secondary" to={briefing.secondary.to}>
                  {briefing.secondary.label}
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
