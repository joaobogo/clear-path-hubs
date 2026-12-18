/**
 * What Deep Search Radar says while it reads a job description on New role
 * (QA 18 Dec, finding 8): the read takes 9–10 seconds, and a still button
 * reading "Reading your job description…" looked stuck. One line every
 * JD_READING_LINE_MS, holding on the last until the read finishes. The lines
 * describe what the reader does with every description; none claims a result.
 */
export const JD_READING_LINES = [
  "Reading your job description…",
  "Finding the must-haves…",
  "Checking salary and location…",
  "Building your role…",
] as const;

export const JD_READING_LINE_MS = 2500;

/** The line to show `elapsedMs` after the read started. Pure, for tests. */
export function jdReadingLineAt(elapsedMs: number): string {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const i = Math.min(JD_READING_LINES.length - 1, Math.floor(ms / JD_READING_LINE_MS));
  return JD_READING_LINES[i];
}

/**
 * Past this, the line says the read is slow and what happens next (QA 18 Dec:
 * "Reading…" stayed up past 20 s with nothing new to say). The read itself
 * gives up at JD_QUICK_START_TIMEOUT_MS and fills the role from the instant read.
 */
export const JD_READING_SLOW_MS = 11_000;
export const JD_READING_SLOW_LINE = "Taking longer than usual. We'll fill what we can in a few seconds…";

/** The status line at `elapsedMs`: the moving lines, then the slow-read line. */
export function jdReadingStatusAt(elapsedMs: number): string {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  return ms >= JD_READING_SLOW_MS ? JD_READING_SLOW_LINE : jdReadingLineAt(ms);
}

/**
 * How full the bar under the line is, 0–0.95, against the read's time
 * budget. Eases out so it never sits still and never claims to be done.
 */
export function jdReadingFraction(elapsedMs: number, budgetMs: number): number {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const budget = Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : 1;
  const t = Math.min(1, ms / budget);
  return Math.round(0.95 * (1 - (1 - t) * (1 - t)) * 1000) / 1000;
}
