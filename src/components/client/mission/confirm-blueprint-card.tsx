import { Card } from "./card";
import { blueprintHasContent } from "@/lib/positions/blueprint-review";

/**
 * The one thing a client must do once the role blueprint is drafted: confirm
 * it so sourcing can start. Shown on the role page and the launch page while
 * the blueprint is ready and not yet confirmed (the launch timeline's
 * "Search brief confirmed" step is then "Now"), so no screen can say
 * "Nothing needs you" at the same time.
 */
export function awaitingBlueprintConfirm(position: {
  status?: string | null;
  blueprint_status?: string | null;
  blueprint_confirmed_at?: string | null;
  approved_at?: string | null;
  blueprint?: unknown;
}): boolean {
  // Never ask to confirm a blueprint there is nothing to read in (QA F-35).
  if ("blueprint" in position && !blueprintHasContent(position.blueprint)) return false;
  return (
    position.blueprint_status === "ready" &&
    !position.blueprint_confirmed_at &&
    !position.approved_at &&
    position.status !== "active"
  );
}

export function ConfirmBlueprintCard(props: {
  onConfirm: () => void;
  confirming: boolean;
  /** Where the blueprint itself is on this page, for "Check it first". */
  reviewHref?: string;
  disabled?: boolean;
}) {
  return (
    <Card emphasis="needs-you" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5" aria-label="Next step">
      <div className="min-w-0 flex-1">
        <p className="mc-eyebrow">Next step · waiting on you</p>
        <p className="mt-1 font-semibold">Confirm the role blueprint</p>
        <p className="text-sm" style={{ color: "var(--mc-text-2)" }}>
          Deep Search Radar drafted the blueprint from your job description. It's shown below: check it, then press
          "Looks right, start sourcing" under it.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {/* The confirm button lives UNDER the blueprint itself (QA F-35), so it
            can never be pressed without the blueprint on screen. */}
        <a
          href={props.reviewHref ?? "#role-blueprint"}
          className="mc-btn mc-btn--primary"
          data-testid="check-blueprint"
        >
          Check the blueprint
        </a>
      </div>
    </Card>
  );
}
