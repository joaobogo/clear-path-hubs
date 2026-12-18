import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";
import { WORKSPACE_EXISTS_COPY as COPY } from "@/lib/start/join-request";

export type JoinRequestState = "idle" | "sending" | "sent" | "failed";

/**
 * /start: shown as soon as the work email's company already has a workspace
 * (QA review 18 Dec, item 8). A calm card with one action, instead of red
 * text after the password with none. Never names the company.
 */
export function WorkspaceExistsCard(props: {
  state: JoinRequestState;
  onRequest: () => void;
  onDifferentEmail: () => void;
}) {
  const { state } = props;
  const sent = state === "sent";
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="start-workspace-exists"
      className="rounded-xl border p-4"
      style={{ borderColor: "var(--mc-border)", background: "var(--mc-bg)" }}
    >
      <p className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
        {sent ? COPY.sent : COPY.title}
      </p>
      <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
        {sent ? COPY.sentBody : COPY.body}
      </p>
      {state === "failed" ? (
        <p className="mt-2 text-sm" style={{ color: "var(--mc-text)" }}>
          {COPY.failed}
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {!sent ? (
          <PrimaryButton
            type="button"
            onClick={props.onRequest}
            disabled={state === "sending"}
            aria-busy={state === "sending" || undefined}
            data-testid="start-request-access"
          >
            {COPY.request}
          </PrimaryButton>
        ) : null}
        <SecondaryButton
          type="button"
          onClick={props.onDifferentEmail}
          data-testid="start-different-email"
        >
          {COPY.differentEmail}
        </SecondaryButton>
      </div>
    </div>
  );
}
