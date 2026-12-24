/**
 * When a candidate moved INTO the stage they hold today (wave 5 live QA).
 *
 * One rule for every client surface that dates a stage: the first recorded
 * move into that stage (candidate_stage_history), the same moment the Radar
 * replay plays for it ("Hired: Helena · 98" on 20 Aug). The current stage is
 * the client lane (a `hired` stage without a confirmed hire is an open offer),
 * so a candidate shown "moved to Offer" is dated by their move into Offer,
 * never by a later move into `hired` that the offer record does not support.
 *
 * No recorded move into today's stage → null. Callers then show no date
 * rather than a delivery date or an unrelated event's date.
 */
export type StageMove = { to_stage: string | null | undefined; created_at: string | null | undefined };

export function stageReachedAt(moves: readonly StageMove[], currentStage: string | null | undefined): string | null {
  if (!currentStage) return null;
  let best: string | null = null;
  let bestMs = Infinity;
  for (const m of moves) {
    if (m.to_stage !== currentStage || !m.created_at) continue;
    const t = Date.parse(m.created_at);
    if (!Number.isFinite(t)) continue;
    if (t < bestMs) {
      bestMs = t;
      best = m.created_at;
    }
  }
  return best;
}
