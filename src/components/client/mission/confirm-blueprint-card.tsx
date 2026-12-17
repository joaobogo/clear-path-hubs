import { Card } from "./card";
import { PrimaryButton } from "./buttons";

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
}): boolean {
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
          Deep Search Radar drafted the blueprint from your job description. Check it, then confirm so sourcing can
          start.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {props.reviewHref ? (
          <a href={props.reviewHref} className="text-sm font-medium" style={{ color: "var(--mc-link)" }}>
            Check it first
          </a>
        ) : null}
        <PrimaryButton onClick={props.onConfirm} disabled={props.confirming || props.disabled} data-testid="confirm-blueprint">
          {props.confirming ? "Confirming…" : "Confirm blueprint"}
        </PrimaryButton>
      </div>
    </Card>
  );
}
