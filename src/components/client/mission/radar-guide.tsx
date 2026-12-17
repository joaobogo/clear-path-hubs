import type { ReactNode } from "react";
import { RadarOrb } from "./radar-orb";

/**
 * Screen 3 · Deep Search Radar beside a form: the orb, one sentence for the
 * current step, and a dot per step (spec 9 layout 2). Presentational only:
 * it never reads or writes form state.
 */
export function RadarGuide(props: { line: string | null; step: number; total: number; stepLabel?: string }) {
  return (
    <aside className="mc-card mc-radar-guide flex items-start gap-3 p-4" aria-label="Deep Search Radar">
      <RadarOrb size="M" state="working" />
      <div className="min-w-0 flex-1">
        <p className="mc-eyebrow">Deep Search Radar</p>
        {props.line ? (
          <p className="mt-1 text-sm" style={{ color: "var(--mc-text)" }} aria-live="polite">
            {props.line}
          </p>
        ) : null}
        {/* No dots before the steps start (the new-role title page). */}
        {props.total > 0 ? <StepDots step={props.step} total={props.total} label={props.stepLabel} /> : null}
      </div>
    </aside>
  );
}

export function StepDots(props: { step: number; total: number; label?: string }) {
  const dots = Array.from({ length: Math.max(0, props.total) }, (_, i) => i + 1);
  return (
    <div className="mt-3 flex items-center gap-2">
      <ol className="mc-step-dots flex items-center gap-1.5" aria-label={`Step ${props.step} of ${props.total}`}>
        {dots.map((n) => (
          <li key={n} data-state={n < props.step ? "done" : n === props.step ? "current" : "todo"} aria-hidden />
        ))}
      </ol>
      {props.label ? (
        <span className="text-xs" style={{ color: "var(--mc-muted)" }}>
          {props.label}
        </span>
      ) : null}
    </div>
  );
}

/** Screen 3 layout: radar on the left, the form on the right (stacked on phones). */
export function RadarFormLayout(props: { guide: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-4 lg:self-start">{props.guide}</div>
      <div className="min-w-0">{props.children}</div>
    </div>
  );
}
