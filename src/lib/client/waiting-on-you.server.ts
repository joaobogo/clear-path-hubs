/**
 * Server reader for the "answered" side of waiting-on-you.ts: the matches whose
 * client decisions include a standing answer. Every surface that asks "has the
 * client answered this delivered candidate?" reads this, so a reversed answer
 * or a stage move that never took is treated the same everywhere.
 */
import { hasStandingAnswer, type DecisionRecord } from "@/lib/client/waiting-on-you";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = any;

export async function loadAnsweredMatchIds(
  supabase: AnyClient,
  matchIds: readonly string[],
): Promise<Set<string>> {
  const answered = new Set<string>();
  if (matchIds.length === 0) return answered;
  const { data } = await supabase
    .from("client_decisions")
    .select("candidate_match_id, decision, reversed_at")
    .in("candidate_match_id", matchIds as string[]);
  const byMatch = new Map<string, DecisionRecord[]>();
  for (const d of (data as Array<Record<string, unknown>> | null) ?? []) {
    const id = d.candidate_match_id as string | null;
    if (!id) continue;
    if (!byMatch.has(id)) byMatch.set(id, []);
    byMatch.get(id)!.push({
      decision: String(d.decision),
      reversed_at: (d.reversed_at as string | null) ?? null,
    });
  }
  for (const [id, list] of byMatch) if (hasStandingAnswer(list)) answered.add(id);
  return answered;
}
