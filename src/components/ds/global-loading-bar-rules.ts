import type { Query } from "@tanstack/react-query";

/**
 * How long the bar may stay up for one busy stretch. A read that hangs, or a
 * page whose reads keep overlapping, must not leave a bar sliding forever: past
 * this point the per-panel states (skeleton, error, Retry) are the feedback.
 * Matches the 20s ceiling on bounded client reads.
 */
export const LOADING_BAR_MAX_MS = 20_000;

/**
 * True for a scheduled background poll of data already on screen: the query
 * has data and one of its observers refetches on an interval (the
 * notification bell, the status banner, the undo window...). Those refreshes
 * run every minute or two on every workspace page; counting them made the bar
 * reappear every few seconds, so on the client Shortlist it read as a page
 * that never finished loading.
 */
export function isBackgroundPoll(query: Query): boolean {
  if (query.state.data === undefined) return false;
  return query.observers.some((o) => {
    const interval = o.options.refetchInterval;
    return typeof interval === "function" || (typeof interval === "number" && interval > 0);
  });
}
