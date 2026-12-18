import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";
import { Card } from "./card";

/**
 * Switch on (QA 18 Dec, finding 7): what a page shows while it opens. A small
 * radar pulse and one line ("Opening the role…"), never a spinner stacked on
 * a skeleton. Callers keep it bounded (SkeletonTimeout in a route's pending).
 */
export function RadarLoading(props: { line: string }) {
  return (
    <div
      className="flex min-h-[40vh] flex-col items-center justify-center gap-3 px-4 py-10 text-center"
      role="status"
      aria-live="polite"
      data-testid="radar-loading"
    >
      <RadarOrb size="S" state="working" />
      <p className="text-sm font-medium" style={{ color: "var(--mc-text-2)" }}>
        {props.line}
      </p>
    </div>
  );
}

export const ROLE_NOT_FOUND_LINE = "This role was deleted or you no longer have access.";

/** A deleted role, or one the client can no longer open: say so and offer the way back. */
export function RoleNotFoundCard() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <Card className="flex flex-col items-center gap-4 p-6 text-center sm:p-8" aria-labelledby="role-not-found-line">
        <RadarOrb size="M" state="idle" />
        <p id="role-not-found-line" className="text-base font-semibold" style={{ color: "var(--mc-text)" }}>
          {ROLE_NOT_FOUND_LINE}
        </p>
        <ButtonLink variant="primary" to="/client/positions">
          Back to your roles
        </ButtonLink>
      </Card>
    </div>
  );
}

/** The loading line for a page under /client/candidates. Pure, for tests. */
export function candidatesPendingLine(pathname: string): string {
  return /^\/client\/candidates\/(?!reveal(?:\/|$))[^/]+\/?$/.test(pathname)
    ? "Opening the candidate…"
    : "Opening your candidates…";
}

/**
 * Route pending for a client page that has no switch-aware pending of its
 * own (QA 18 Dec round 2, item 14). Switch on: the radar pulse and one line,
 * bounded by SkeletonTimeout. Switch off: `children`, today's skeleton.
 */
export function RadarPendingOr(props: { line: string; children: ReactNode }) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{props.children}</>;
  return (
    <SkeletonTimeout bare>
      <RadarLoading line={props.line} />
    </SkeletonTimeout>
  );
}

/** The /client/candidates layout's pending: names what is opening. */
export function CandidatesRoutePending(props: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return <RadarPendingOr line={candidatesPendingLine(pathname)}>{props.children}</RadarPendingOr>;
}
