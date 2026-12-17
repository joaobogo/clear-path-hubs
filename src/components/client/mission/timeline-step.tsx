import { Check, AlertTriangle } from "lucide-react";
import type { LaunchStage } from "@/lib/role-launch";
import { formatShortDayMonth, getWorkspaceTimezone } from "@/lib/format/datetime";

const STATE_TEXT: Record<LaunchStage["state"], string> = {
  done: "Done",
  active: "Now",
  pending: "Not started",
  attention: "Needs attention",
};

/**
 * One Role setup step from computeRoleLaunchState. The date shown is the real
 * event's timestamp; a step with no record shows no date.
 */
export function TimelineStep(props: { stage: LaunchStage }) {
  const { stage } = props;
  const date = stage.at ? formatShortDayMonth(stage.at, "", getWorkspaceTimezone()) : null;
  const tone =
    stage.state === "done"
      ? "var(--mc-green-ink)"
      : stage.state === "active"
        ? "var(--mc-link)"
        : stage.state === "attention"
          ? "var(--mc-amber-ink)"
          : "var(--mc-muted)";
  return (
    <li className="flex items-center gap-3 py-1.5 text-sm" data-state={stage.state}>
      <span
        aria-hidden="true"
        className="grid h-5 w-5 shrink-0 place-items-center rounded-full border"
        style={{ borderColor: tone, color: tone }}
      >
        {stage.state === "done" ? <Check className="h-3 w-3" /> : null}
        {stage.state === "attention" ? <AlertTriangle className="h-3 w-3" /> : null}
        {stage.state === "active" ? (
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: tone }} />
        ) : null}
      </span>
      <span className="min-w-0 flex-1" style={{ color: stage.state === "pending" ? "var(--mc-muted)" : "var(--mc-text)" }}>
        {stage.label}
        <span className="sr-only">: {STATE_TEXT[stage.state]}</span>
        {stage.detail ? (
          <span className="block text-xs" style={{ color: "var(--mc-muted)" }}>{stage.detail}</span>
        ) : null}
      </span>
      <span className="shrink-0 text-xs" style={{ color: tone }}>
        {stage.state === "active" && !date ? "Now" : date}
      </span>
    </li>
  );
}
