import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  BUILD_STAGGER_MS,
  firstBuildMode,
  msUntilNextReveal,
  stagedReveal,
  countUpValue,
  BUILDING_LINE,
  type BuildMode,
  type ChecklistItem,
} from "./first-build";

/**
 * Round 3 · the Overview builds itself on first load (see first-build.ts).
 * Hooks and small wrappers; motion lives in mission-control.css
 * (.mc-build-in: opacity + 8px rise, 400ms, the house ease), so reduced
 * motion turns it off with the rest of the client area.
 */

const SESSION_KEY = "tf-mc-overview-built";
let builtInMemory = false;

function readBuilt(): boolean {
  if (builtInMemory) return true;
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Whether this mount plays the build. Decided once, at mount: data already
 * cached, a build already watched this session, or reduced motion all mean
 * "instant".
 */
export function useFirstBuild(hasDataAtMount: boolean): { mode: BuildMode; markBuilt: () => void } {
  const [mode] = useState<BuildMode>(() =>
    firstBuildMode({
      hadDataAtMount: hasDataAtMount,
      builtThisSession: readBuilt(),
      reducedMotion: prefersReducedMotion(),
    }),
  );
  const markBuilt = useRef(() => {
    builtInMemory = true;
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* private mode: the in-memory flag is enough for this tab */
    }
  }).current;
  return { mode, markBuilt };
}

/** Which sections are on screen, in order, as their data becomes ready. */
export function useStagedReveal(ready: readonly boolean[], mode: BuildMode): boolean[] {
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const [shownAt, setShownAt] = useState<(number | null)[]>(() =>
    stagedReveal(ready, ready.map(() => null), Date.now(), mode),
  );
  const readyKey = ready.map((r) => (r ? "1" : "0")).join("");
  useEffect(() => {
    const now = Date.now();
    const next = stagedReveal(readyRef.current, shownAt, now, mode);
    if (next.some((t, i) => t !== shownAt[i])) {
      setShownAt(next);
      return;
    }
    const wait = msUntilNextReveal(readyRef.current, shownAt, now);
    if (wait === null) return;
    const id = setTimeout(
      () => setShownAt((s) => stagedReveal(readyRef.current, s, Date.now(), mode)),
      wait + 4,
    );
    return () => clearTimeout(id);
  }, [readyKey, shownAt, mode]);
  return shownAt.map((t) => t !== null);
}

/** Class and delay for one item of a build (a section, a chip, a role card). */
export function buildInProps(animate: boolean, index = 0): { className?: string; style?: CSSProperties } {
  if (!animate) return {};
  return {
    className: "mc-build-in",
    style: { ["--mc-build-delay" as string]: `${index * BUILD_STAGGER_MS}ms` } as CSSProperties,
  };
}

/** A block that fades and rises in once, on mount, when `animate`. */
export function BuildIn(props: { animate: boolean; index?: number; className?: string; children: ReactNode }) {
  const p = buildInProps(props.animate, props.index);
  return (
    <div className={[p.className, props.className].filter(Boolean).join(" ") || undefined} style={p.style}>
      {props.children}
    </div>
  );
}

/** 0 → target over ~600ms, once, when `enabled`; otherwise the number as is. */
export function useCountUp(target: number, enabled: boolean, durationMs = 600): number {
  const [value, setValue] = useState(() => (enabled ? 0 : target));
  const done = useRef(!enabled);
  useEffect(() => {
    if (done.current) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = (now - start) / durationMs;
      if (t >= 1) {
        done.current = true;
        setValue(target);
        return;
      }
      setValue(countUpValue(target, t));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value;
}

/**
 * "Building your dashboard · Roles ✓ · Candidates … · Activity …". Each mark
 * is the real state of the query that part of the page needs. On a phone the
 * lead-in is dropped so the line keeps to one row.
 */
export function BuildChecklistLine({ items }: { items: readonly ChecklistItem[] }) {
  return (
    <span className="mc-build-checklist">
      <span className="hidden sm:inline">{BUILDING_LINE} · </span>
      {items.map((it, i) => (
        <span key={it.label} className="mc-build-tick" data-state={it.state}>
          {i > 0 ? " · " : null}
          {it.label}{" "}
          <span className="mc-build-tick__mark">{it.state === "done" ? "✓" : it.state === "failed" ? "–" : "…"}</span>
        </span>
      ))}
    </span>
  );
}
