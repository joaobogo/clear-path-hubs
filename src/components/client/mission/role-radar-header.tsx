import type { ReactNode } from "react";
import { DRAFT_ROLE_LINE, type LiveRadarHeader } from "@/lib/client/role-radar-header";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";

/**
 * Top of a live role (QA review 3): the radar and one line of what it found
 * and what it needs from the client. Every word comes from
 * liveRoleRadarHeader; the funnel and everything else stay below.
 */
export function LiveRoleRadarHeader(props: { model: LiveRadarHeader; action?: ReactNode }) {
  return (
    <Card emphasis="hero" className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6" aria-labelledby="role-radar-line">
      <RadarOrb size="M" state={props.model.orb} />
      <div className="min-w-0 flex-1">
        <p className="mc-eyebrow">DEEP SEARCH RADAR</p>
        <p id="role-radar-line" className="mt-1 text-lg font-semibold leading-snug sm:text-xl" aria-live="polite">
          {props.model.line}
        </p>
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
