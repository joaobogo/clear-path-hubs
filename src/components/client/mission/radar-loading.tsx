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
