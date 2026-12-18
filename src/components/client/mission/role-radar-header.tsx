import type { ReactNode } from "react";
import { ARCHIVED_ROLE_LINE, DRAFT_ROLE_LINE, type LiveRadarHeader } from "@/lib/client/role-radar-header";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";
import { StageBar } from "./stage-bar";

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
}) {
  const stage = props.stage;
  return (
    <Card emphasis="hero" className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6" aria-labelledby="role-radar-line">
      <RadarOrb size="M" state={props.model.orb} />
      <div className="min-w-0 flex-1">
        <p className="mc-eyebrow">DEEP SEARCH RADAR</p>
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
      </div>
      {props.action ? <div className="flex flex-wrap gap-2">{props.action}</div> : null}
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
