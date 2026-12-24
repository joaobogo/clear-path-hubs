/**
 * The app-frame loader's status line (QA 18 Dec round 3, "loader"): one line
 * that steps through what is really happening on a cold load. Each step names
 * work in progress, never a result.
 *
 * The frame is mounted up to three times on a cold load (the route pending
 * the server painted, then the client layout while the workspace resolves,
 * then while its look is read). The steps run on one shared clock so those
 * mounts read as one continuous moment: the line never jumps back.
 *
 * Pure, so it can be tested in node; the component keeps the clock in a
 * module variable on the client only.
 */
export const APP_FRAME_STEPS = ["Signing you in…", "Opening your workspace…", "Loading your roles…"] as const;

export type AppFramePhase = "session" | "workspace" | "look";

/** How long each step shows before the next. */
export const APP_FRAME_STEP_MS = 1200;

/** A loader gone for longer than this starts over at its own phase. */
export const APP_FRAME_RESET_MS = 4000;

/** The earliest step each loading phase may show. */
export function phaseStep(phase: AppFramePhase): number {
  return phase === "session" ? 0 : 1;
}

/**
 * The last step a phase may reach. The route-level frame also covers staff
 * pages, so on its own it never says "Loading your roles…"; only the client
 * workspace's own frames go that far.
 */
export function phaseLastStep(phase: AppFramePhase): number {
  return phase === "session" ? 1 : APP_FRAME_STEPS.length - 1;
}

export type FrameClock = {
  /** When the clock last (re)started. */
  startedAt: number;
  /** The step shown at startedAt. */
  baseStep: number;
  /** When the last frame unmounted, or null while one is mounted. */
  leftAt: number | null;
  /** The phase of the frame that last ran the clock (its cap applies). */
  phase: AppFramePhase;
};

const LAST = APP_FRAME_STEPS.length - 1;

/** The step the clock shows at `now` (capped by the phase, when given). */
export function clockStep(clock: FrameClock, now: number, phase?: AppFramePhase): number {
  const elapsed = Math.max(0, now - clock.startedAt);
  const last = phase ? phaseLastStep(phase) : LAST;
  return Math.min(last, clock.baseStep + Math.floor(elapsed / APP_FRAME_STEP_MS));
}

/**
 * A frame mounts at `phase`: keep the running clock (never step back), move
 * it forward to the phase's first step if it is behind, or start fresh when
 * no frame has been on screen for a while.
 */
export function mountClock(prev: FrameClock | null, now: number, phase: AppFramePhase): FrameClock {
  const min = phaseStep(phase);
  if (!prev || (prev.leftAt !== null && now - prev.leftAt > APP_FRAME_RESET_MS)) {
    return { startedAt: now, baseStep: min, leftAt: null, phase };
  }
  if (prev.phase === phase) return { ...prev, leftAt: null };
  // A new phase carries on from the step the last frame was showing.
  const current = clockStep(prev, now, prev.phase);
  return { startedAt: now, baseStep: Math.max(min, current), leftAt: null, phase };
}

/** Milliseconds until the clock shows its next step, or null on the phase's last one. */
export function msToNextStep(clock: FrameClock, now: number, phase?: AppFramePhase): number | null {
  const step = clockStep(clock, now);
  if (step >= (phase ? phaseLastStep(phase) : LAST)) return null;
  const nextAt = clock.startedAt + (step - clock.baseStep + 1) * APP_FRAME_STEP_MS;
  return Math.max(0, nextAt - now);
}

/**
 * Cold load (wave 5 speed pass): on a client page the frame draws the page
 * itself (header and the page's own blocks, shimmering) instead of the
 * full-screen radar, so the workspace reads as "arriving" while its context
 * loads. The shape follows the page the visitor opened; null elsewhere (staff
 * pages keep the radar, their menu and pages depend on who signs in).
 */
export type AppFramePageShape = "overview" | "list" | "detail";

export function appFramePageShape(pathname: string): AppFramePageShape | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p !== "/client" && !p.startsWith("/client/")) return null;
  if (p === "/client") return "overview";
  const parts = p.split("/").filter(Boolean); // ["client", section, id?, ...]
  if (parts.length >= 3 && !["new", "reveal"].includes(parts[2])) return "detail";
  return "list";
}
