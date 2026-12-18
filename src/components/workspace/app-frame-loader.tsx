import { useEffect, useState } from "react";
import { brand } from "@/config/brand";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import {
  APP_FRAME_STEPS,
  clockStep,
  mountClock,
  msToNextStep,
  phaseStep,
  type AppFramePhase,
  type FrameClock,
} from "./app-frame-steps";

/**
 * The first paint of every signed-in page (QA 18 Dec round 3, items 12c and
 * "loader").
 *
 * The app's frame (sidebar and top bar at their real sizes) with, in the
 * middle, the TaaSFlow wordmark over a radar warming up: three thin rings, a
 * soft sweep turning once every 2.4s and a calm pulse on the outer ring.
 * Under it one status line steps through what is really happening ("Signing
 * you in…" → "Opening your workspace…" → "Loading your roles…").
 *
 * Neutral on purpose. Before the workspace has loaded nobody knows whether its
 * new look is on, so this suits both: white sidebar and top bar, a page tint
 * between today's white and the new soft blue, the shared primary blue.
 * Styles live in styles/app-frame.css (plain classes, no scope), so the
 * server-rendered HTML is already the frame. Motion is transform and opacity
 * only; reduced motion leaves still rings while the line still changes.
 */
export const APP_FRAME_LINE = APP_FRAME_STEPS[1];

/** One clock for every frame on a cold load (client only: effects never run on the server). */
let frameClock: FrameClock | null = null;

function useFrameStep(phase: AppFramePhase): number {
  // The first render matches what the server painted for this phase.
  const [step, setStep] = useState(() => phaseStep(phase));
  useEffect(() => {
    frameClock = mountClock(frameClock, Date.now(), phase);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (!frameClock) return;
      const now = Date.now();
      setStep(clockStep(frameClock, now, phase));
      const wait = msToNextStep(frameClock, now, phase);
      if (wait !== null) timer = setTimeout(tick, wait + 16);
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
      if (frameClock) frameClock = { ...frameClock, leftAt: Date.now() };
    };
  }, [phase]);
  return step;
}

/** The radar warming up: rings, sweep, two faint returns. Decorative. */
export function AppFrameRadar() {
  return (
    <span className="taas-radar" aria-hidden="true">
      <span className="taas-radar__pulse" />
      <svg className="taas-radar__rings" viewBox="0 0 120 120" width="120" height="120">
        <circle cx="60" cy="60" r="59.5" />
        <circle cx="60" cy="60" r="40" />
        <circle cx="60" cy="60" r="20.5" />
        <path d="M60 4v112M4 60h112" className="taas-radar__cross" />
      </svg>
      <span className="taas-radar__sweep" />
      <span className="taas-radar__blip" style={{ left: "72%", top: "30%", animationDelay: "0.32s" }} />
      <span className="taas-radar__blip" style={{ left: "31%", top: "64%", animationDelay: "1.56s" }} />
      <span className="taas-radar__core" />
    </span>
  );
}

export function AppFrameLoader(props: {
  /** Which part of the cold load this frame stands for; the line never steps back. */
  phase?: AppFramePhase;
}) {
  const step = useFrameStep(props.phase ?? "session");
  return (
    <div className="taas-frame" data-testid="app-frame-loader" aria-busy="true">
      <div className="taas-frame__side" aria-hidden="true">
        <div className="taas-frame__brand">
          <span className="taas-shimmer taas-frame__bar" style={{ width: "54%", height: 14 }} />
          <span className="taas-shimmer taas-frame__bar" style={{ width: "62%" }} />
        </div>
        <div className="taas-frame__nav">
          {[72, 54, 66, 58, 48].map((w, i) => (
            <span key={i} className="taas-shimmer taas-frame__bar" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <div className="taas-frame__main">
        <div className="taas-frame__top" aria-hidden="true">
          <span className="taas-shimmer taas-frame__bar" style={{ width: 140 }} />
          <span className="taas-shimmer taas-frame__dot" />
        </div>
        <div className="taas-frame__body">
          <img
            src={brand.logos.primary}
            alt=""
            aria-hidden="true"
            width={116}
            height={28}
            className="taas-frame__mark"
          />
          <AppFrameRadar />
          <p className="taas-frame__line" role="status" aria-live="polite">
            <span className="sr-only">{APP_FRAME_STEPS[step]}</span>
            {APP_FRAME_STEPS.map((s, i) => (
              <span key={s} aria-hidden="true" className="taas-frame__step" data-active={i === step ? "true" : "false"}>
                {s}
              </span>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * The route pending for the signed-in subtree: the frame, bounded like every
 * other route pending (tests/unit/no-unbounded-route-loader.test.ts). If the
 * session check never settles it becomes a retryable error, never a frame
 * that waits forever.
 */
export function AppFramePending() {
  return (
    <SkeletonTimeout bare timeoutMs={15_000} onRetry={() => window.location.reload()}>
      <AppFrameLoader phase="session" />
    </SkeletonTimeout>
  );
}
