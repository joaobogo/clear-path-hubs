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
