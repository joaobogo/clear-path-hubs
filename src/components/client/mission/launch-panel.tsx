import { Link } from "@tanstack/react-router";
import type { MissionLaunchModel } from "@/lib/client/mission-launch";
import { Card } from "./card";
import { TimelineStep } from "./timeline-step";
import { ChannelRow } from "./channel-row";
import { StatTile } from "./stat-tile";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";

function SetupStepList(props: { stages: MissionLaunchModel["stages"] }) {
  return (
    <ol className="mt-2">
      {(props.stages ?? []).map((s) => (
        <TimelineStep key={s.key} stage={s} />
      ))}
    </ol>
  );
}

/**
 * A role under review (QA 18 Dec, finding 3): the setup checklist folds into
 * one "Show setup steps" line under the radar instead of a full panel.
 */
export function SetupStepsDisclosure(props: { stages: MissionLaunchModel["stages"] }) {
  if (!props.stages || props.stages.length === 0) return null;
  return (
    <details className="group mc-card px-4 py-2 sm:px-5" data-testid="setup-steps-disclosure">
      <summary className="flex min-h-10 cursor-pointer list-none items-center text-sm font-semibold" style={{ color: "var(--mc-link)" }}>
        <span className="group-open:hidden">Show setup steps</span>
        <span className="hidden group-open:inline">Hide setup steps</span>
      </summary>
      <SetupStepList stages={props.stages} />
    </details>
  );
}

/**
 * Screen 5 · Role setup and search channels (spec section 7). Renders only
 * what missionLaunchModel took from computeRoleLaunchState.
 */
export function MissionLaunchPanel(props: {
  model: MissionLaunchModel;
  roleTitle: string;
  positionId: string;
  /**
   * A live role: the finished setup steps fold into a disclosure ("Setup
   * complete · show steps") so the search numbers lead (QA review 3).
   */
  collapseSetup?: { complete: boolean };
  /**
   * A live role (QA 18 Dec round 3, items 11/13): the Radar card above
   * already says the status, so the panel's own headline ("New candidates
   * require review.") and its second orb card are not drawn; the page folds
   * that card's sentence into the Radar card.
   */
  underRadar?: boolean;
}) {
  const m = props.model;
  const steps = <SetupStepList stages={m.stages} />;
  const hasStages = (m.stages?.length ?? 0) > 0;
  const hasChannels = (m.channels?.length ?? 0) > 0;
  const hasNextCard = !props.underRadar && !!(m.nextAction || m.expectedLine || m.delayed || m.seeCandidates);
  const setupDisclosure = (label: string) => (
    <details className="group">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
        <span id="launch-setup">
          {label}
          <span className="font-medium" style={{ color: "var(--mc-link)" }}>
            {" · "}
            <span className="group-open:hidden">show steps</span>
            <span className="hidden group-open:inline">hide steps</span>
          </span>
        </span>
      </summary>
      {steps}
    </details>
  );
  return (
    <section id="search-channels" className="scroll-mt-24 space-y-4" aria-labelledby="launch-headline">
      <div>
        {/* The channels card below has its own "Search channels" heading, so
            the eyebrow does not say it again (review 18 Dec, round 3). */}
        <p className="mc-eyebrow">{hasChannels ? "ROLE SETUP" : "ROLE SETUP · SEARCH CHANNELS"}</p>
        {props.underRadar ? (
          <h2 id="launch-headline" className="sr-only">
            Search channels
          </h2>
        ) : (
          <h2 id="launch-headline" className="mt-1 text-xl font-semibold sm:text-2xl">
            {m.headline}
          </h2>
        )}
        <p className="flex flex-wrap items-baseline gap-x-3 text-sm" style={{ color: "var(--mc-muted)" }}>
          {props.underRadar ? null : <span>{props.roleTitle}</span>}
          {/* The launch sequence (spec 9C), replayable from the role. */}
          <Link
            to="/client/positions/$id/launch"
            params={{ id: props.positionId }}
            className="font-medium underline-offset-2 hover:underline"
            style={{ color: "var(--mc-link)" }}
          >
            Watch the launch
          </Link>
        </p>
      </div>

      {/* QA 18 Dec, finding 9: no empty cards. A folded setup is one line,
          not a card with nothing in it; a list with nothing to list is not drawn. */}
      {props.collapseSetup && hasStages ? (
        <div className="mc-card px-4 py-2 sm:px-5" aria-labelledby="launch-setup">
          {setupDisclosure(props.collapseSetup.complete ? "Setup complete" : "Role setup")}
        </div>
      ) : null}

      {(hasStages && !props.collapseSetup) || hasChannels ? (
        <div className={hasStages && !props.collapseSetup && hasChannels ? "grid gap-4 lg:grid-cols-[1.2fr_1fr]" : "grid gap-4"}>
          {hasStages && !props.collapseSetup ? (
            <Card className="p-4 sm:p-5" aria-labelledby="launch-setup">
              <h3 id="launch-setup" className="text-sm font-semibold">
                Role setup
              </h3>
              {steps}
            </Card>
          ) : null}
          {hasChannels ? (
            <Card className="p-4 sm:p-5" aria-labelledby="launch-channels">
              <h3 id="launch-channels" className="text-sm font-semibold">
                Search channels
              </h3>
              <ul className="mt-3 space-y-2">
                {m.channels.map((c) => (
                  <ChannelRow key={c.key} channel={c} />
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : null}

      {m.showFunnel !== false && m.metrics.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Search numbers">
          {m.metrics.map((x) => (
            <StatTile key={x.key} label={x.label} value={x.value} />
          ))}
        </div>
      ) : null}

      {hasNextCard ? (
      <Card emphasis={m.delayed ? "attention" : "default"} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <RadarOrb size="M" state={m.orb} />
        <div className="min-w-0 flex-1">
          {m.nextAction ? <p className="font-semibold">{m.nextAction}</p> : null}
          {m.expectedLine ? (
            <p className="text-sm" style={{ color: m.delayed ? "var(--mc-amber-ink)" : "var(--mc-text-2)" }}>
              {m.expectedLine}
            </p>
          ) : null}
        </div>
        {m.delayed || m.seeCandidates ? (
          <div className="flex flex-wrap gap-2">
            {/* Decision 10A: a late first shortlist says when it was expected and
                offers the same way to reach us as the role's Messages panel.
                Nothing else is promised. */}
            {m.delayed ? (
              <ButtonLink variant="secondary" to="/client/conversations">
                Message us
              </ButtonLink>
            ) : null}
            {m.seeCandidates ? (
              <ButtonLink variant="primary" to="/client/candidates" search={{ position: props.positionId }}>
                See candidates
              </ButtonLink>
            ) : null}
          </div>
        ) : null}
      </Card>
      ) : null}
    </section>
  );
}
