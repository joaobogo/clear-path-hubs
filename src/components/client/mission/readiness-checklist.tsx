import type { QualityGap } from "@/lib/requisition-schema";

/**
 * What still stands between a role and Deploy, as a calm checklist
 * (client experience switch; test report 18 Dec, item 4): one line per
 * missing item with a "Fix" link that puts the cursor in that field. It
 * replaces the pink "REQUIRED TO SUBMIT" panel: no tinted box, no uppercase
 * heading. Nothing missing reads as one quiet line.
 */
export type ReadinessLine = { id: string; label: string; why: string; fixable: boolean };

export function readinessLines(blocking: readonly QualityGap[]): ReadinessLine[] {
  // Fixable: the item has a step to open, or names the field itself (the
  // editor's validate() items for the notices above Save have no step).
  return blocking.map((g) => ({
    id: g.id,
    label: g.label,
    why: g.why,
    fixable: typeof g.step === "number" || !!(g as { field?: unknown }).field,
  }));
}

export function readinessHeading(count: number, opts: { quiet?: boolean; live?: boolean } = {}): string {
  if (count === 0) return opts.live ? "Nothing is missing." : "Ready to deploy.";
  if (opts.quiet) return "Before you deploy";
  if (opts.live) return count === 1 ? "1 thing to add to keep sourcing" : `${count} things to add to keep sourcing`;
  return count === 1 ? "1 thing to add before you deploy" : `${count} things to add before you deploy`;
}

/**
 * The note under a "nothing missing" heading, without repeating it: the
 * assessment's summary starts with the same sentence ("Nothing is missing.
 * You've answered…"), which read twice under the heading (wave 5 live QA).
 */
export function readinessNote(heading: string, summary: string): string {
  const text = String(summary ?? "").trim();
  const m = /^([^.!?]+[.!?])\s+(.+)$/s.exec(text);
  if (!m) return text.replace(/[.!?]$/, "") === heading.replace(/[.!?]$/, "") ? "" : text;
  const first = m[1].replace(/[.!?]$/, "").toLowerCase();
  const head = heading.replace(/[.!?]$/, "").toLowerCase();
  const sameIdea = first === head || (first.startsWith("ready to") && head.startsWith("ready to"));
  return sameIdea ? m[2].trim() : text;
}

export function ReadinessChecklist({
  blocking,
  summary,
  quiet,
  live,
  onFix,
}: {
  blocking: readonly QualityGap[];
  /** The assessment's own one-line summary, shown when nothing blocks. */
  summary: string;
  /** A role being created that the client has not tried to move on from yet. */
  quiet?: boolean;
  /** The role is past review: the items keep it sourcing. */
  live?: boolean;
  onFix?: (gap: QualityGap) => void;
}) {
  const lines = readinessLines(blocking);
  const heading = readinessHeading(lines.length, { quiet, live });
  const note = lines.length === 0 ? readinessNote(heading, summary) : "";
  return (
    <section className="mc-readiness" aria-labelledby="mc-readiness-heading" data-testid="readiness-checklist">
      <h2 id="mc-readiness-heading" className="mc-readiness__heading">
        {heading}
      </h2>
      {lines.length === 0 ? (
        note ? <p className="mc-readiness__note">{note}</p> : null
      ) : (
        <ul className="mc-readiness__list">
          {lines.map((l, i) => (
            <li key={l.id} className="mc-readiness__item">
              <span className="mc-readiness__dot" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="mc-readiness__label">{l.label}</span>
                <span className="mc-readiness__why">{l.why}</span>
              </span>
              {l.fixable && onFix ? (
                <button
                  type="button"
                  className="mc-readiness__fix"
                  aria-label={`Fix: ${l.label}`}
                  onClick={() => onFix(blocking[i]!)}
                >
                  Fix
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
