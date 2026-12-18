/**
 * What "Being re-checked" means on a candidate, in plain words (QA 18 Dec
 * round 2: the badge on the candidate profile was unexplained).
 *
 * What triggers it: the match is marked stale when something behind the
 * assessment moved after it ran: the role's requirements or screening
 * questions, a newer CV, edited evidence (database triggers write
 * score_stale / score_stale_reasons; assessFreshness adds timestamp checks).
 * What ends it: the nightly freshness job queues a rescore, the scoring queue
 * runs it within minutes, and the flag clears when the new assessment is
 * stored (clearScoreStaleness). So it normally clears within a day.
 * Pure, for tests.
 */
export const RECHECK_FALLBACK_REASON =
  "The role details or the candidate's CV changed after this assessment.";

export const RECHECK_WHEN_IT_ENDS =
  "We're reassessing this fit. The earlier assessment stays on screen until the new one is ready, normally within a day, and then this note goes away.";

export function recheckExplanation(
  freshness: { state?: string | null; reasons?: Array<{ label?: string | null }> | null } | null | undefined,
): { reason: string; line: string } | null {
  if (freshness?.state !== "stale") return null;
  const raw = freshness.reasons?.find((r) => r?.label?.trim())?.label?.trim() ?? RECHECK_FALLBACK_REASON;
  const reason = /[.!?]$/.test(raw) ? raw : `${raw}.`;
  return { reason, line: `${reason} ${RECHECK_WHEN_IT_ENDS}` };
}
