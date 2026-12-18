import { useEffect, useRef, useState } from "react";
import type { LaunchNode } from "@/lib/client/launch-sequence";
import {
  ORBIT_PERIOD_MS,
  channelsWithNewResults,
  orbitPoint,
  orbitTone,
} from "@/lib/client/launch-orbit";
import { RadarOrb, type OrbState } from "./radar-orb";

/**
 * The living orb (QA 18 Dec round 3, spec 1, John's direction): a 160px orb
 * in a 320px stage, with every channel of the role's plan as a chip on an
 * elliptical orbit. Chips are grey (planned), blue with their real count
 * (active) or amber (paused).
 *
 * Motion, only with the scope's motion on and no reduced-motion preference:
 * the orb's texture drifts once a minute (CSS), the chips go round once every
 * 90 s and stop while a chip is hovered or focused, and a faint pulse travels
 * from the orb to a chip when that channel's real count goes up between two
 * readings. Phone: a 120px orb with the chips in one scrolling row under it.
 *
 * Every chip is rendered once: the same element is the orbit chip and, on a
 * phone, the row item, so a channel name never appears twice.
 */
export function LaunchOrbit(props: {
  nodes: readonly LaunchNode[];
  orb: OrbState;
  phase: "running" | "failed" | "done";
  /** During a replay: channels the replay has not reached yet are dimmed. */
  hiddenKeys?: ReadonlySet<string>;
}) {
  const { nodes } = props;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef(new Map<string, HTMLLIElement>());
  const pulseRef = useRef<HTMLSpanElement | null>(null);
  const turnRef = useRef(0);
  const pausedRef = useRef(false);
  const keysSig = nodes.map((n) => n.key).join("|");

  // The orbit: one turn every 90 s, advanced only while it may move.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof window === "undefined" || nodes.length === 0) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia?.("(max-width: 639px)");
    const scope = stage.closest<HTMLElement>("[data-motion]");
    let raf = 0;
    let last = performance.now();
    const place = () => {
      const n = nodes.length;
      nodes.forEach((node, i) => {
        const el = chipRefs.current.get(node.key);
        if (!el) return;
        const p = orbitPoint(i, n, turnRef.current);
        el.style.left = `${p.left}%`;
        el.style.top = `${p.top}%`;
      });
    };
    const frame = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      const still =
        pausedRef.current ||
        reduce?.matches === true ||
        phone?.matches === true ||
        (scope != null && scope.dataset.motion !== "on");
      if (!still) {
        turnRef.current = (turnRef.current + dt / ORBIT_PERIOD_MS) % 1;
        place();
      }
      raf = window.requestAnimationFrame(frame);
    };
    place();
    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSig]);

  // A faint pulse from the orb to a chip whose real count just went up.
  const counts = useRef<Record<string, number> | null>(null);
  const [pulsing, setPulsing] = useState<string | null>(null);
  useEffect(() => {
    const next = nodes.map((n) => ({ key: n.key, count: countOf(n.countLine) }));
    const prev = counts.current;
    counts.current = Object.fromEntries(next.filter((c) => c.count != null).map((c) => [c.key, c.count as number]));
    if (!prev) return;
    const fresh = channelsWithNewResults(prev, next);
    if (fresh.length === 0) return;
    const key = fresh[0];
    setPulsing(key);
    const pulse = pulseRef.current;
    const i = nodes.findIndex((n) => n.key === key);
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (pulse && i >= 0 && !reduce && typeof pulse.animate === "function") {
      const to = orbitPoint(i, nodes.length, turnRef.current);
      pulse.animate(
        [
          { left: "50%", top: "50%", opacity: 0.7 },
          { left: `${to.left}%`, top: `${to.top}%`, opacity: 0 },
        ],
        { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
    const t = window.setTimeout(() => setPulsing(null), 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes.map((n) => `${n.key}:${n.countLine ?? ""}`).join("|")]);

  return (
    <div
      ref={stageRef}
      className="mc-orbit"
      data-phase={props.phase}
      data-count={nodes.length}
      data-testid="launch-orbit"
    >
      <span className="mc-orbit__path" aria-hidden="true" />
      <span className="mc-orbit__orb">
        <RadarOrb size={160} state={props.orb} />
      </span>
      <span ref={pulseRef} className="mc-orbit__pulse" aria-hidden="true" />
      {nodes.length > 0 ? (
        <ul className="mc-orbit__chips" aria-label="Search channels">
          {nodes.map((n, i) => {
            const p = orbitPoint(i, nodes.length, 0);
            const hidden = props.hiddenKeys?.has(n.key) === true;
            const tone = orbitTone(n.state);
            return (
              <li
                key={n.key}
                ref={(el) => {
                  if (el) chipRefs.current.set(n.key, el);
                  else chipRefs.current.delete(n.key);
                }}
                className="mc-orbit__chip"
                data-tone={hidden ? "hidden" : tone}
                data-pulse={pulsing === n.key ? "true" : undefined}
                style={{ left: `${p.left}%`, top: `${p.top}%` }}
                title={n.evidence}
                tabIndex={0}
                onPointerEnter={() => (pausedRef.current = true)}
                onPointerLeave={() => (pausedRef.current = false)}
                onFocus={() => (pausedRef.current = true)}
                onBlur={() => (pausedRef.current = false)}
              >
                <span className="mc-orbit__dot" aria-hidden="true" />
                <span className="mc-orbit__name">{n.label}</span>
                <span className="mc-orbit__state">
                  {hidden ? "…" : tone === "active" && n.countLine ? n.countLine : n.stateLabel}
                </span>
                <span className="sr-only">{n.evidence}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/** "15 matched" → 15; null when the chip has no real count. */
function countOf(line: string | null): number | null {
  if (!line) return null;
  const m = /^([\d,]+)/.exec(line.trim());
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
