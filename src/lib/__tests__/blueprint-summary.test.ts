import { describe, expect, it } from "vitest";
import { blueprintSummary } from "../blueprint-summary";

describe("blueprintSummary (one rule for the confirmation page and the role page)", () => {
  const bp = { must_have_skills: ["a", "b", "c"], screening_questions: ["q1", "q2"], confidence: { overall: 0.82 } };
  it("counts must-haves and screening questions and reads overall confidence when ready", () => {
    expect(blueprintSummary("ready", bp)).toEqual({ mustHaves: 3, screeningQuestions: 2, confidence: 0.82 });
  });
  it("is null before ready, and zero for missing parts", () => {
    expect(blueprintSummary("drafting_blueprint", bp)).toBeNull();
    expect(blueprintSummary("ready", null)).toEqual({ mustHaves: 0, screeningQuestions: 0, confidence: 0 });
  });
});
