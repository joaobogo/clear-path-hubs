import { useState, type ReactNode } from "react";
import type { ReplayEvent } from "@/lib/client/radar-replay";
import { ARCHIVED_ROLE_LINE, DRAFT_ROLE_LINE, type LiveRadarHeader } from "@/lib/client/role-radar-header";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";
import { StageBar } from "./stage-bar";
import { RadarReplayControl, RadarReplayPanel, prefersReducedMotion } from "./radar-replay";

/**
 * Top of a live role (QA review 3): the radar and one line of what it found
 * and what it needs from the client. Every word comes from
 * liveRoleRadarHeader; the funnel and everything else stay below.
 */
export function LiveRoleRadarHeader(props: {
  model: LiveRadarHeader;
  action?: ReactNode;
  /**
   * "Where we are" folded into a slim stage bar under the line (QA 18 Dec
   * round 2, live role overview): the same computeRoleProgress the old
   * section drew, without its repeated summary sentence.
   */
  stage?: { index: number; count: number; inactive: boolean; caption?: string | null } | null;
  /**
   * QA 18 Dec round 3 (items 11/13): the role's few numbers as one compact
   * strip ("13 in progress · 1 of 2 hired") and the search panel's sentence
   * ("First candidates delivered 31 Jul…") as a plain line, instead of stat
   * tiles and a second orb card under this one.
   */
  facts?: string[];
  note?: string | null;
  /**
   * Wave 5 · Radar replay: the role's real history, oldest first (from
   * buildReplayTimeline). Undefined or null while it loads: no control.
   */
  replayEvents?: ReplayEvent[] | null;
}) {
  const stage = props.stage;
  const [replay, setReplay] = useState<null | { still: boolean; n: number }>(null);
  return (
    <Card emphasis="hero" className="flex flex-col gap-4 p-4 sm:p-6" aria-labelledby="role-radar-line">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      {/* One orb per screen: while the replay's radar shows, the orb steps aside. */}
      {replay ? null : <RadarOrb size="M" state={props.model.orb} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="mc-eyebrow">DEEP SEARCH RADAR</p>
          <RadarReplayControl
            events={props.replayEvents}
            open={!!replay}
            onOpen={() => setReplay((r) => ({ still: prefersReducedMotion(), n: (r?.n ?? 0) + 1 }))}
          />
        </div>
        <p id="role-radar-line" className="mt-1 text-lg font-semibold leading-snug sm:text-xl" aria-live="polite">
          {props.model.line}
        </p>
        {stage && stage.count > 0 ? (
          <div className="mt-3 max-w-xl" data-testid="role-stage-strip">
            <StageBar index={stage.index} count={stage.count} inactive={stage.inactive} tone={stage.inactive ? "amber" : "cyan"} />
            {stage.caption ? (
              <p className="mt-1 text-xs" style={{ color: "var(--mc-muted)" }}>
                {stage.caption}
              </p>
            ) : null}
          </div>
        ) : null}
        {props.facts && props.facts.length > 0 ? (
          <p className="mt-3 text-sm font-medium tabular-nums" style={{ color: "var(--mc-text-2)" }} data-testid="role-radar-facts">
            {props.facts.join(" · ")}
          </p>
        ) : null}
        {props.note ? (
          <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }} data-testid="role-radar-note">
            {props.note}
          </p>
        ) : null}
      </div>
      {props.action ? <div className="flex flex-wrap gap-2">{props.action}</div> : null}
    </div>
      {replay && props.replayEvents ? (
        <RadarReplayPanel
          // A fresh panel per press, so Replay always starts from the beginning.
          key={replay.n}
          events={props.replayEvents}
          reducedMotion={replay.still}
          onClose={() => {
            setReplay(null);
            // Keyboard users land back on Replay, not at the top of the page.
            requestAnimationFrame(() =>
              document.querySelector<HTMLButtonElement>('[data-testid="radar-replay-open"]')?.focus(),
            );
          }}
        />
      ) : null}
    </Card>
  );
}

/**
 * A draft role says one honest thing (QA H3): nothing runs until the client
 * finishes and sends it. No "preparing", no "we will email you".
 */
export function DraftRoleCard(props: { positionId: string; canEdit: boolean }) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6" aria-labelledby="draft-role-line" data-role-state="draft">
      <RadarOrb size="M" state="idle" />
      <p id="draft-role-line" className="min-w-0 flex-1 text-base font-semibold leading-snug sm:text-lg">
        {DRAFT_ROLE_LINE}
      </p>
      {props.canEdit ? (
        <ButtonLink variant="primary" to="/client/positions/$id/edit" params={{ id: props.positionId }}>
          Finish role
        </ButtonLink>
      ) : null}
    </Card>
  );
}

/**
 * An archived role says one thing (QA 18 Dec, finding 2): nothing runs, and
 * Restore brings it back. The setup, launch and timeline blocks are not shown.
 */
export function ArchivedRoleCard(props: {
  orgId: string;
  positionId: string;
  title?: string | null;
  canEdit: boolean;
}) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6" aria-labelledby="archived-role-line" data-role-state="archived">
      <RadarOrb size="M" state="idle" />
      <div className="min-w-0 flex-1">
        <p className="mc-eyebrow">DEEP SEARCH RADAR</p>
        <p id="archived-role-line" className="mt-1 text-base font-semibold leading-snug sm:text-lg">
          {ARCHIVED_ROLE_LINE}
        </p>
      </div>
      {props.canEdit ? (
        <RestoreRoleButton orgId={props.orgId} positionId={props.positionId} title={props.title} variant="default" />
      ) : null}
    </Card>
  );
}
