import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  RUN_FLOW_DURATION_MS,
  STAGE_ORDER,
  STAGE_WINDOWS,
  stageAt,
} from "@/components/marketing/run-flow/run-flow-timeline";
import type { RunFlowStageId } from "@/components/marketing/run-flow/run-flow-stages";

/**
 * The RunFlow player.
 *
 * - Server render and no-JS: the final frame. Nothing is hidden by markup;
 *   the entrance animations only exist once the root carries `is-armed`.
 * - Mounted below the fold: armed at time 0, paused, and played once when 35%
 *   of it is visible. Mounted already in view: it keeps the final frame and
 *   offers Replay, so nobody watches content they were reading disappear.
 * - Pauses when scrolled out of view or when the tab is hidden, and resumes
 *   when it is back, unless the visitor paused it.
 * - Reduced motion: never armed, no transport controls.
 * - Prev/Next play exactly one stage and stop at its end.
 */
export type PlayerStatus = "static" | "ready" | "playing" | "paused" | "done";

const VISIBLE = 0.35;

export function useRunFlowPlayer(rootRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const [status, setStatus] = useState<PlayerStatus>("static");
  const [stage, setStage] = useState<RunFlowStageId | null>(null);
  const statusRef = useRef<PlayerStatus>("static");
  const userPaused = useRef(false);
  const autoPaused = useRef(false);
  const stopAt = useRef<number | null>(null);
  const frame = useRef(0);
  const visible = useRef(0);

  const set = useCallback((s: PlayerStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  const animations = useCallback((): Animation[] => {
    const root = rootRef.current;
    if (!root || typeof root.getAnimations !== "function") return [];
    return root.getAnimations({ subtree: true }).filter((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
      return Boolean(target?.closest("[data-rf-root]"));
    });
  }, [rootRef]);

  const clock = useCallback((): number => {
    const root = rootRef.current;
    const el = root?.querySelector("[data-rf-clock]");
    const a = el?.getAnimations?.()[0];
    const t = a?.currentTime;
    return typeof t === "number" ? t : Number(t ?? 0);
  }, [rootRef]);

  /**
   * Play every entrance that has not reached its end. play() on an animation
   * at or past its end rewinds it to the start, which would replay entrances
   * already finished; those stay where they are, in their final state.
   */
  const resume = useCallback(() => {
    for (const a of animations()) {
      const end = a.effect?.getComputedTiming().endTime;
      const t = Number(a.currentTime ?? 0);
      if (typeof end === "number" && t >= end) continue;
      a.play();
    }
  }, [animations]);

  const arm = useCallback(() => {
    const root = rootRef.current;
    if (!root) return false;
    if (!root.classList.contains("is-armed")) root.classList.add("is-armed");
    // Reading the animations flushes styles, so they exist from here on.
    for (const a of animations()) a.pause();
    return true;
  }, [animations, rootRef]);

  const seek = useCallback(
    (t: number) => {
      for (const a of animations()) a.currentTime = t;
      setStage(stageAt(t));
    },
    [animations],
  );

  const tick = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const loop = () => {
      if (statusRef.current !== "playing") return;
      const t = clock();
      const limit = stopAt.current;
      if (limit !== null && t >= limit) {
        for (const a of animations()) a.pause();
        seek(limit);
        stopAt.current = null;
        set(limit >= RUN_FLOW_DURATION_MS ? "done" : "paused");
        return;
      }
      if (t >= RUN_FLOW_DURATION_MS) {
        setStage(null);
        set("done");
        return;
      }
      setStage(stageAt(t));
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, [animations, clock, seek, set]);

  const play = useCallback(() => {
    if (!arm()) return;
    userPaused.current = false;
    autoPaused.current = false;
    if (clock() >= RUN_FLOW_DURATION_MS) seek(0);
    resume();
    set("playing");
    tick();
  }, [animations, arm, clock, resume, seek, set, tick]);

  const pause = useCallback(
    (byUser = true) => {
      if (statusRef.current !== "playing") return;
      for (const a of animations()) a.pause();
      cancelAnimationFrame(frame.current);
      if (byUser) userPaused.current = true;
      else autoPaused.current = true;
      set("paused");
    },
    [animations, set],
  );

  const replay = useCallback(() => {
    if (!arm()) return;
    stopAt.current = null;
    seek(0);
    play();
  }, [arm, play, seek]);

  /** Play one stage from its start and stop at its end. */
  const playStage = useCallback(
    (id: RunFlowStageId) => {
      if (!arm()) return;
      const [start, end] = STAGE_WINDOWS[id];
      for (const a of animations()) a.pause();
      seek(start);
      stopAt.current = id === "decision" ? RUN_FLOW_DURATION_MS : end;
      userPaused.current = false;
      autoPaused.current = false;
      resume();
      set("playing");
      tick();
    },
    [animations, arm, resume, seek, set, tick],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const t = statusRef.current === "done" ? RUN_FLOW_DURATION_MS : clock();
      const current = stageAt(t);
      const i = current === null ? STAGE_ORDER.length : STAGE_ORDER.indexOf(current);
      // Next from the middle of a stage moves on; Prev from its middle restarts it.
      const atStart = current !== null && t <= STAGE_WINDOWS[current][0] + 50;
      const target =
        dir === 1 ? Math.min(STAGE_ORDER.length - 1, i + 1) : Math.max(0, atStart || current === null ? i - 1 : i);
      playStage(STAGE_ORDER[target]!);
    },
    [clock, playStage],
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      set("static");
      return;
    }
    if (typeof root.getAnimations !== "function" || typeof IntersectionObserver === "undefined") return;

    const r = root.getBoundingClientRect();
    const shown = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
    const fraction = r.height > 0 ? shown / Math.min(r.height, window.innerHeight) : 0;
    if (fraction >= VISIBLE) {
      set("done");
    } else {
      arm();
      seek(0);
      set("ready");
    }

    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        if (!e) return;
        visible.current = e.intersectionRatio;
        const s = statusRef.current;
        const inView = e.isIntersecting && (e.intersectionRatio >= VISIBLE || e.intersectionRect.height >= window.innerHeight * VISIBLE);
        if (inView && s === "ready") play();
        else if (inView && s === "paused" && autoPaused.current && !userPaused.current) {
          autoPaused.current = false;
          resume();
          set("playing");
          tick();
        } else if (!e.isIntersecting && s === "playing") pause(false);
      },
      { threshold: [0, 0.1, VISIBLE, 0.6] },
    );
    io.observe(root);

    const onVisibility = () => {
      if (document.hidden) pause(false);
      else if (statusRef.current === "paused" && autoPaused.current && !userPaused.current && visible.current > 0) {
        autoPaused.current = false;
        resume();
        set("playing");
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Test hook: the contact sheet seeks frames by time.
    const hook = root as HTMLElement & { __runFlowSeek?: (t: number) => void };
    hook.__runFlowSeek = (t: number) => {
      arm();
      cancelAnimationFrame(frame.current);
      for (const a of animations()) a.pause();
      userPaused.current = true;
      seek(t);
      set("paused");
    };

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimationFrame(frame.current);
      delete hook.__runFlowSeek;
    };
    // Mount-time only: the callbacks are stable for the life of the root.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { status, stage, play, pause: () => pause(true), replay, step, playStage };
}
