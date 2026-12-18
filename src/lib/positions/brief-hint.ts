/**
 * The line under the role editor's buttons about what the brief still lacks.
 *
 * QA 18 Dec (finding 1a): the form said "Brief incomplete… Where the role is
 * based, Remote, hybrid" while the checklist beside it said "Ready to submit".
 * Both were true by their own lists, and together they read as a
 * contradiction. One state now: when nothing blocks submitting, the missing
 * answers are worded as what the checklist already calls them — optional
 * answers that improve the shortlist. "Brief incomplete" is kept only while
 * something does block it.
 */
export function briefHintLine(missing: readonly string[], opts: { blockingCount: number }): string | null {
  const list = missing.map((m) => m.trim()).filter(Boolean);
  if (list.length === 0) return null;
  if (opts.blockingCount === 0) {
    return `Optional: adding ${list.length === 1 ? "this" : "these"} would improve your shortlist: ${list.join(", ")}.`;
  }
  return `Brief incomplete — you can save now and add these later: ${list.join(", ")}.`;
}
