import { useEffect, useMemo, useRef, useState } from "react";
import {
  LAUNCH_STEPS,
  LOG_MAX_VISIBLE,
  launchStepShortLabel,
  replayDelays,
  type LaunchSequenceModel,
  type StepState,
} from "@/lib/client/launch-sequence";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink, SecondaryButton } from "./buttons";

/**
 * Screen 4+ · Launch sequence (spec section 9C). Everything shown comes from
 * launchSequenceModel; this file only lays it out and, for Replay, reveals the
 * same lines again one by one. Replay never adds a line, a channel or a state
 * that the model does not hold.
 */

/** Node spots around the radar, clockwise from the top, as % of the stage. */
export function nodePosition(i: number, n: number): { left: number; top: number } {
  const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n);
  return { left: 50 + 42 * Math.cos(angle), top: 50 + 42 * Math.sin(angle) };
}

const TONE_DOT: Record<string, string> = {
  green: "var(--mc-green)",
  blue: "var(--mc-blue)",
  grey: "var(--mc-faint)",
  amber: "var(--mc-amber)",
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function LaunchSequence(props: {
  model: LaunchSequenceModel;
  /** "Demo replay" plays at 10× with that label; a normal replay at 1×. */
  demoReplay?: boolean;
  /** Start in replay (the demo's "Replay a finished launch"). */
  autoReplay?: boolean;
  /** Extra controls under the role line (demo staff controls). */
  toolbar?: React.ReactNode;
  /** Quiet way out while the launch runs ("Continue in the background"). */
  backTo?: { label: string; to: string; params?: Record<string, string> };
  /** The page shows its own main action (the blueprint sign-off) instead. */
  hideAction?: boolean;
  /** A clear way back to the dashboard (/client), always shown when set. */
  dashboardLink?: boolean;
  /**
   * Shown under the mission log, in the left column (QA 18 Dec round 3,
   * part F: the calm "what happens next" card, which also fills the space
   * beside the radar at 1440).
   */
  aside?: React.ReactNode;
}) {
  const m = props.model;
  const [shown, setShown] = useState<number | null>(null); // null = live (everything)
  const timer = useRef<number | null>(null);

  const delays = useMemo(
    () => replayDelays(m.log, { speed: props.demoReplay ? 10 : 1 }),
    [m.log, props.demoReplay],
  );

  function stop() {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  }

  function replay() {
    stop();
    if (prefersReducedMotion() || m.log.length === 0) {
      setShown(null);
      return;
    }
    setShown(1);
    let k = 1;
    const tick = () => {
      if (k >= m.log.length) {
        setShown(null);
        timer.current = null;
        return;
      }
      timer.current = window.setTimeout(() => {
        k += 1;
        setShown(k);
        tick();
      }, delays[k]);
    };
    tick();
  }

  useEffect(() => {
    if (props.autoReplay) replay();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.autoReplay]);

  const replaying = shown != null;
  const lines = replaying ? m.log.slice(0, shown) : m.log;
  const visible = lines.slice(-LOG_MAX_VISIBLE);
  const revealedChannels = new Set(lines.map((l) => l.channelKey).filter(Boolean) as string[]);
  const replayStep = replaying ? Math.max(0, ...lines.map((l) => l.step)) : -1;
  const steps: Array<{ label: string; state: StepState }> = replaying
    ? LAUNCH_STEPS.map((label, i) => ({
        label,
        state: i < replayStep ? "done" : i === replayStep ? "active" : "pending",
      }))
    : m.steps;

  return (
    <Card emphasis="hero" className="p-5 sm:p-8" aria-labelledby="launch-title" data-launch-phase={m.phase}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mc-eyebrow flex items-center gap-2">
            {m.phase === "failed" ? null : <span className="mc-live-dot" aria-hidden="true" />}
            {m.eyebrow}
            {replaying && props.demoReplay ? (
              <span className="mc-demo-chip" data-testid="demo-replay-label">
                Demo replay
              </span>
            ) : null}
          </p>
          <h1 id="launch-title" className="mt-2 text-2xl font-semibold leading-tight sm:text-4xl" aria-live="polite">
            {m.headline}
          </h1>
          {m.roleLine ? (
            <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
              {m.roleLine}
            </p>
          ) : null}
          {m.reviewNote ? (
            <p className="mt-2 text-sm font-medium" style={{ color: "var(--mc-text-2)" }} data-testid="launch-review-note">
              {m.reviewNote}
            </p>
          ) : null}
          {props.toolbar ? <div className="mt-3 flex flex-wrap gap-2">{props.toolbar}</div> : null}
        </div>
        <SecondaryButton onClick={replay} disabled={m.log.length < 2} aria-label="Replay the launch sequence">
          Replay
        </SecondaryButton>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        <div className="order-2 space-y-4 lg:order-1">
        <section className="mc-card p-4" aria-labelledby="mission-log-title">
          <h2 id="mission-log-title" className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
            Mission log
          </h2>
          <ol className="mt-3 space-y-2" aria-live="polite" aria-relevant="additions">
            {visible.map((l) => (
              <li key={l.key} className="mc-rise grid grid-cols-[3.25rem_0.75rem_1fr] items-baseline gap-1 text-[13px]">
                {/* One kind of time per log (clock time, or dates for a long
                    launch); a line with no recorded time leaves it blank. */}
                <span className="mc-num text-xs" style={{ color: "var(--mc-faint)" }}>
                  {l.stamp ?? ""}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: TONE_DOT[l.tone] }}
                />
                <span style={{ color: "var(--mc-text-2)" }}>{l.text}</span>
              </li>
            ))}
          </ol>
        </section>
        {props.aside}
        </div>

        <div className="order-1 lg:order-2">
          <div className="mc-launch-stage" data-phase={m.phase} aria-hidden="true">
            <span className="mc-radar__ring" style={{ inset: "8%" }} />
            <span className="mc-radar__ring" style={{ inset: "22%" }} />
            <span className="mc-radar__ring" style={{ inset: "36%" }} />
            {m.phase === "failed" ? null : <span className="mc-radar__sweep" />}
            <svg className="mc-launch-beams" viewBox="0 0 100 100" preserveAspectRatio="none">
              {m.nodes.map((n, i) => {
                const pos = nodePosition(i, m.nodes.length);
                const beam = replaying && !revealedChannels.has(n.key) ? null : n.beam;
                return (
                  <line
                    key={n.key}
                    x1="50"
                    y1="50"
                    x2={pos.left}
                    y2={pos.top}
                    className="mc-launch-beam"
                    data-beam={beam ?? "none"}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
            <div className="mc-launch-orb">
              <RadarOrb size="L" state={m.orb} />
            </div>
            {m.nodes.map((n, i) => {
              const pos = nodePosition(i, m.nodes.length);
              const hidden = replaying && !revealedChannels.has(n.key) && n.state !== "planned";
              return (
                <span
                  key={n.key}
                  className="mc-launch-node"
                  data-state={hidden ? "hidden" : n.state}
                  style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                  title={n.evidence}
                >
                  <span className="mc-launch-node__dot" />
                  <span>
                    <span className="block font-semibold" style={{ color: "var(--mc-text)" }}>
                      {n.label}
                    </span>
                    <span className="block text-[11px]">
                      {hidden ? "…" : n.countLine ? `${n.countLine} · ${n.stateLabel}` : n.stateLabel}
                    </span>
                  </span>
                </span>
              );
            })}
          </div>
          {/* Screen readers and phones: the same channels as a list. */}
          <ul className="mc-launch-legend" aria-label="Search channels">
            {m.nodes.map((n) => (
              <li key={n.key} className="mc-launch-node" data-state={n.state} title={n.evidence}>
                <span className="mc-launch-node__dot" aria-hidden="true" />
                <span>
                  <span className="block font-semibold" style={{ color: "var(--mc-text)" }}>
                    {n.label}
                  </span>
                  <span className="block text-[11px]">
                    {n.countLine ? `${n.countLine} · ${n.stateLabel}` : n.stateLabel}
                  </span>
                  <span className="sr-only">{n.evidence}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* QA 18 Dec round 2 (item 13): short step names, two lines at most,
          never into the next column. Three columns until lg, six from lg;
          the buttons sit beside the bar only from xl, where each column has
          ~100px. Full names stay for screen readers and the tooltip. */}
      <div className="mc-card mt-6 flex flex-col gap-4 p-4 xl:flex-row xl:items-center">
        <ol className="grid flex-1 grid-cols-3 gap-x-2 gap-y-3 lg:grid-cols-6" aria-label="Launch progress">
          {steps.map((s) => (
            <li key={s.label} className="min-w-0" data-state={s.state} title={s.label}>
              <span className="mc-launch-bar" data-state={s.state} aria-hidden="true" />
              <span
                aria-hidden="true"
                className="mt-1 block overflow-hidden text-[11px] leading-tight [overflow-wrap:break-word] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]"
                style={{ color: s.state === "pending" ? "var(--mc-faint)" : "var(--mc-text-2)" }}
                data-testid="launch-step-label"
              >
                {launchStepShortLabel(s.label)}
              </span>
              <span className="sr-only">{s.label}</span>
              <span className="sr-only">
                {s.state === "done"
                  ? "(done)"
                  : s.state === "active"
                    ? "(in progress)"
                    : s.state === "attention"
                      ? "(needs a specialist)"
                      : "(not started)"}
              </span>
            </li>
          ))}
        </ol>
        {props.hideAction ? null : m.action && !replaying ? (
          <ButtonLink variant="primary" to={m.action.to} params={m.action.params}>
            {m.action.label}
          </ButtonLink>
        ) : props.backTo && !replaying ? (
          <ButtonLink variant="secondary" to={props.backTo.to} params={props.backTo.params}>
            {props.backTo.label}
          </ButtonLink>
        ) : null}
        {props.dashboardLink && !replaying && !(m.action?.to === "/client" && !props.hideAction) ? (
          <ButtonLink variant="secondary" to="/client">
            Go to your dashboard
          </ButtonLink>
        ) : null}
      </div>
      {m.expected ? (
        <p className="mt-3 text-sm" style={{ color: "var(--mc-text-2)" }}>
          {m.expected}
        </p>
      ) : null}
    </Card>
  );
}
