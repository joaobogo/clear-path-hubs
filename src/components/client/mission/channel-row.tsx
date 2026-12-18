import { CHANNEL_STATE_LABEL, type LaunchChannel } from "@/lib/role-launch";

const TONE: Record<LaunchChannel["state"], string> = {
  active: "var(--mc-green-ink)",
  connected: "var(--mc-green-ink)",
  preparing: "var(--mc-link)",
  planned: "var(--mc-muted)",
  paused: "var(--mc-muted)",
  attention: "var(--mc-amber-ink)",
};

/** One search channel from computeRoleLaunchState, with the record behind it. */
export function ChannelRow(props: { channel: LaunchChannel }) {
  const c = props.channel;
  return (
    <li
      className="flex items-start gap-3 rounded-xl border px-3 py-2.5"
      style={{ borderColor: "var(--mc-border)", background: "var(--mc-input)" }}
      data-state={c.state}
    >
      <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[c.state] }} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{c.label}</span>
        <span className="block text-xs" style={{ color: "var(--mc-muted)" }}>{c.evidence}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        {/* A real count from the record behind the channel; none is shown
            when there is nothing counted (QA 18 Dec round 3, items 11/13). */}
        {typeof c.count === "number" && Number.isFinite(c.count) ? (
          <span className="text-sm font-semibold tabular-nums" data-testid="channel-count">
            {c.count.toLocaleString("en-GB")}
            {c.countLabel ? (
              <span className="ml-1 text-xs font-normal" style={{ color: "var(--mc-muted)" }}>
                {c.countLabel}
              </span>
            ) : null}
          </span>
        ) : null}
        <span className="text-xs font-semibold" style={{ color: TONE[c.state] }}>
          {CHANNEL_STATE_LABEL[c.state]}
        </span>
      </span>
    </li>
  );
}
