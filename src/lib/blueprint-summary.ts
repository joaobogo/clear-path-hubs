/**
 * The three numbers shown once a role blueprint is ready: must-haves found,
 * screening questions drafted, and the reader's overall confidence (0–1).
 * One rule for the public confirmation endpoint and the signed-in role page,
 * so both always agree. Null unless the blueprint is ready.
 */
import { generatedQuestionCount } from "@/lib/positions/screening-merge";

export type BlueprintSummary = { mustHaves: number; screeningQuestions: number; confidence: number };

export function blueprintSummary(
  blueprintStatus: string | null | undefined,
  blueprint: unknown,
): BlueprintSummary | null {
  if (blueprintStatus !== "ready") return null;
  const bp = (blueprint ?? {}) as Record<string, unknown>;
  const conf = (bp.confidence ?? {}) as Record<string, unknown>;
  return {
    mustHaves: Array.isArray(bp.must_have_skills) ? bp.must_have_skills.length : 0,
    // "Drafted N screening questions": the ones we drafted, not the client's
    // own, which the stored blueprint now lists too (round 3, #3).
    screeningQuestions: generatedQuestionCount(bp.screening_questions),
    confidence: Number(conf.overall) || 0,
  };
}
