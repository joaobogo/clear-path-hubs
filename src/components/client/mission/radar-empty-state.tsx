import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  SurfaceStateViewContext,
  type SurfaceStateProps,
} from "@/components/ds/surface-state";
import type { SurfaceStateContent } from "@/lib/empty-states/empty-state-catalogue";
import { RadarOrb, type OrbState } from "./radar-orb";

/**
 * Empty states under the new look (QA 18 Dec round 3, items 14 and 20): a
 * small orb, one sentence and one action. The boxed "Status", "Right now"
 * and uppercase "What fills this" panels are retired here, for every
 * SurfaceState inside MissionControlScope (the Roles tabs, filters, lists).
 * With the switch off SurfaceState keeps today's card.
 *
 * The sentence is the title plus the one line that says why it is empty;
 * the rest of the catalogue entry (what fills it, timing) stays for the
 * classic card and for screen readers is not repeated.
 *
 * Full width of the list it stands in for (round 3: the card was 575px
 * under a full-width list); the sentence keeps a readable measure.
 */
const ORB_STATE: Record<SurfaceStateContent["tone"], OrbState> = {
  expected: "idle",
  waiting: "working",
  attention: "attention",
};

/** The one line under the title. Pure, for tests. */
export function radarEmptySentence(content: SurfaceStateContent): string {
  return content.why.trim();
}

export function RadarSurfaceState({ content, onAction, className }: SurfaceStateProps) {
  const action = content.action;
  return (
    <div
      role="status"
      aria-live="polite"
      data-radar-empty={content.id}
      data-testid="radar-empty"
      className={`mc-empty flex w-full flex-col items-center px-6 py-8 text-center${className ? ` ${className}` : ""}`}
    >
      <RadarOrb size="S" state={ORB_STATE[content.tone]} />
      <h2 className="mc-empty__title mt-4">{content.title}</h2>
      <p className="mc-empty__line mt-1 max-w-md">{radarEmptySentence(content)}</p>
      {action ? (
        action.to && !onAction ? (
          <Link
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            to={action.to as any}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            search={action.search as any}
            className="mc-btn mc-btn--primary mt-5"
          >
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            className="mc-btn mc-btn--primary mt-5"
            onClick={onAction}
            disabled={!onAction}
          >
            {action.label}
          </button>
        )
      ) : null}
    </div>
  );
}

/** Provided by MissionControlScope: every SurfaceState inside it uses the Radar view. */
export function RadarSurfaceSkin({ children }: { children: ReactNode }) {
  return (
    <SurfaceStateViewContext.Provider value={RadarSurfaceState}>{children}</SurfaceStateViewContext.Provider>
  );
}
