/**
 * The three numbers shown once a role blueprint is ready: must-haves found,
 * screening questions drafted, and the reader's overall confidence (0–1).
 * One rule for the public confirmation endpoint and the signed-in role page,
 * so both always agree. Null unless the blueprint is ready.
 */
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
    screeningQuestions: Array.isArray(bp.screening_questions) ? bp.screening_questions.length : 0,
    confidence: Number(conf.overall) || 0,
  };
}
