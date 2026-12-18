import { useEffect, useMemo, useRef, useState } from "react";
import {
  LAUNCH_STEPS,
  LOG_MAX_VISIBLE,
  replayDelays,
  type LaunchSequenceModel,
  type StepState,
} from "@/lib/client/launch-sequence";
import { LaunchOrbit } from "./launch-orbit";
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
  /** Shown between the header and the orb (the blueprint sign-off card). */
  beforeStage?: React.ReactNode;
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
  const hiddenKeys = replaying
    ? new Set(m.nodes.filter((n) => !revealedChannels.has(n.key) && n.state !== "planned").map((n) => n.key))
    : undefined;
  const replayStep = replaying ? Math.max(0, ...lines.map((l) => l.step)) : -1;
  const steps: Array<{ label: string; state: StepState }> = replaying
    ? LAUNCH_STEPS.map((label, i) => ({
        label,
        state: i < replayStep ? "done" : i === replayStep ? "active" : "pending",
      }))
    : m.steps;

  const action = props.hideAction ? null : m.action && !replaying ? (
    <ButtonLink variant="primary" to={m.action.to} params={m.action.params}>
      {m.action.label}
    </ButtonLink>
  ) : props.backTo && !replaying ? (
    <ButtonLink variant="secondary" to={props.backTo.to} params={props.backTo.params}>
      {props.backTo.label}
    </ButtonLink>
  ) : null;
  const dashboard =
    props.dashboardLink && !replaying && !(m.action?.to === "/client" && !props.hideAction) ? (
      <ButtonLink variant="secondary" to="/client">
        Go to your dashboard
      </ButtonLink>
    ) : null;

  return (
    // QA 18 Dec round 3, spec 1: one column (the page caps it at 880px).
    // Header, the living orb with every channel, then the mission log (60%)
    // beside the refinement card (40%). The blueprint follows on the page.
    <section className="mc-launch2" aria-labelledby="launch-title" data-launch-phase={m.phase}>
      <LaunchHeader
        eyebrow={m.eyebrow}
        live={m.phase !== "failed"}
        headline={m.headline}
        sub={m.sub}
        roleLine={m.roleLine}
        note={m.reviewNote}
        demoChip={replaying && props.demoReplay}
      >
        {props.toolbar ? <div className="mt-3 flex flex-wrap gap-2">{props.toolbar}</div> : null}
      </LaunchHeader>

      {props.beforeStage}

      <LaunchOrbit nodes={m.nodes} orb={m.orb} phase={m.phase} hiddenKeys={hiddenKeys} />

      <div className="mc-launch2__grid">
        <section className="mc-card mc-launch2__log p-4" aria-labelledby="mission-log-title">
          <div className="flex items-center justify-between gap-3">
            <h2 id="mission-log-title" className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
              Mission log
            </h2>
            <SecondaryButton
              onClick={replay}
              disabled={m.log.length < 2}
              aria-label="Replay the launch sequence"
              className="mc-btn--small"
            >
              Replay
            </SecondaryButton>
          </div>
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
          {/* The six launch steps, for screen readers: the log above already
              says the same thing on screen. */}
          <ol className="sr-only" aria-label="Launch progress">
            {steps.map((s) => (
              <li key={s.label} data-state={s.state}>
                {s.label}{" "}
                {s.state === "done"
                  ? "(done)"
                  : s.state === "active"
                    ? "(in progress)"
                    : s.state === "attention"
                      ? "(needs a specialist)"
                      : "(not started)"}
              </li>
            ))}
          </ol>
        </section>
        {props.aside ? <div className="mc-launch2__aside">{props.aside}</div> : null}
      </div>

      {action || dashboard || m.expected ? (
        <div className="mc-launch2__actions">
          {m.expected ? (
            <p className="mr-auto text-sm" style={{ color: "var(--mc-text-2)" }}>
              {m.expected}
            </p>
          ) : null}
          {action}
          {dashboard}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The launch page header (spec 1): eyebrow, H1, one sentence, the role line.
 * Rendered by the page shell too, before the role's record has loaded, so the
 * header is on screen the moment Deploy lands here.
 */
export function LaunchHeader(props: {
  eyebrow: string;
  headline: string;
  sub?: string | null;
  roleLine?: string | null;
  note?: string | null;
  live?: boolean;
  demoChip?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <header className="mc-launch2__header" data-testid="launch-header">
      <p className="mc-eyebrow flex items-center gap-2">
        {props.live === false ? null : <span className="mc-live-dot" aria-hidden="true" />}
        {props.eyebrow}
        {props.demoChip ? (
          <span className="mc-demo-chip" data-testid="demo-replay-label">
            Demo replay
          </span>
        ) : null}
      </p>
      <h1 id="launch-title" className="mc-launch2__title" aria-live="polite">
        {props.headline}
      </h1>
      {props.sub ? <p className="mc-launch2__sub">{props.sub}</p> : null}
      {props.roleLine ? (
        <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }} data-testid="launch-role-line">
          {props.roleLine}
        </p>
      ) : null}
      {props.note ? (
        <p className="mt-2 text-sm font-medium" style={{ color: "var(--mc-text-2)" }} data-testid="launch-review-note">
          {props.note}
        </p>
      ) : null}
      {props.children}
    </header>
  );
}
