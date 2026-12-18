import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  SCREENING_QUESTION_LIMIT,
  generatedQuestionCount,
  planScreeningMerge,
  questionOrigin,
} from "@/lib/positions/screening-merge";
import { blueprintSummary } from "@/lib/blueprint-summary";

const pickOne = {
  id: "q-client",
  question: "Which office would you work from?",
  answer_type: "single_choice",
  required: true,
  dealbreaker: false,
  must_have: "Office presence",
  why_asked: "We need to know the office.",
  options: ["Lisbon", "Porto"],
  display_order: 0,
};

const gen = (n: number, extra: Record<string, unknown> = {}) =>
  Array.from({ length: n }, (_, i) => ({
    question: `Do you have skill ${i + 1}?`,
    answer_type: "boolean",
    required: true,
    dealbreaker: true,
    must_have: `Skill ${i + 1}`,
    rationale: `Checks skill ${i + 1}.`,
    ...extra,
  }));

describe("blueprint screening merge (QA 18 Dec round 3, #3 data loss)", () => {
  it("keeps the client's Pick-one untouched and fills only up to five", () => {
    const { insert, final } = planScreeningMerge({ existing: [pickOne], generated: gen(5) });
    expect(insert).toHaveLength(SCREENING_QUESTION_LIMIT - 1);
    expect(insert.map((r) => r.display_order)).toEqual([1, 2, 3, 4]);
    expect(final).toHaveLength(5);
    expect(final[0]).toMatchObject({
      question: pickOne.question,
      answer_type: "single_choice",
      options: ["Lisbon", "Porto"],
      origin: "client",
    });
    expect(final.slice(1).every((q) => q.origin === "generated")).toBe(true);
  });

  it("a role with five questions of its own gets none added", () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ ...pickOne, id: `c${i}`, question: `Own ${i}?`, display_order: i }));
    const { insert, final } = planScreeningMerge({ existing: five, generated: gen(5) });
    expect(insert).toEqual([]);
    expect(final.map((q) => q.origin)).toEqual(Array(5).fill("client"));
  });

  it("every added question names its must-have and why it is asked (publish gate)", () => {
    const { insert } = planScreeningMerge({
      existing: [],
      generated: [
        { question: "Do you have React experience?", answer_type: "boolean", rationale: "" },
        { question: "Unlinked question with no must-haves at all?", answer_type: "boolean" },
      ],
      mustHaves: ["React experience"],
    });
    expect(insert).toHaveLength(2);
    for (const r of insert) {
      expect(r.must_have.trim()).not.toBe("");
      expect(r.why_asked.trim()).not.toBe("");
    }
    expect(insert[0].must_have).toBe("React experience");
    // No must-have anywhere: the question could never publish, so it is not added.
    expect(planScreeningMerge({ existing: [], generated: [{ question: "Anything?" }] }).insert).toEqual([]);
  });

  it("skips a generated question the role already asks, and excluded ones", () => {
    const { insert } = planScreeningMerge({
      existing: [{ ...pickOne, question: "Do you have skill 1?" }],
      generated: gen(3),
      exclude: (q) => q.question.includes("2"),
    });
    expect(insert.map((r) => r.question)).toEqual(["Do you have skill 3?"]);
  });

  it("a re-run knows which stored questions it drafted before", () => {
    const { final } = planScreeningMerge({
      existing: [pickOne, { ...pickOne, id: "old", question: "Old drafted question?", display_order: 1 }],
      generated: [],
      previouslyGenerated: ["Old drafted question?"],
    });
    expect(final.map((q) => q.origin)).toEqual(["client", "generated"]);
  });

  it("the summary counts drafted questions only; 'Yours' is read from the blueprint", () => {
    const { final } = planScreeningMerge({ existing: [pickOne], generated: gen(2) });
    const bp = { must_have_skills: ["a"], screening_questions: final };
    expect(generatedQuestionCount(final)).toBe(2);
    expect(blueprintSummary("ready", bp)?.screeningQuestions).toBe(2);
    expect(questionOrigin("Which office would you work from?", bp)).toBe("client");
    expect(questionOrigin("Do you have skill 1?", bp)).toBe("generated");
    // A blueprint from before the merge lists only drafted questions.
    expect(questionOrigin("Do you have skill 1?", { screening_questions: gen(1) })).toBe("generated");
    expect(questionOrigin("Anything", null)).toBe("client");
  });

  it("the pipeline merges instead of skipping when the role has questions", () => {
    const src = readFileSync("src/lib/blueprint-pipeline.server.ts", "utf8");
    expect(src).toContain("planScreeningMerge(");
    expect(src).not.toContain("never overwrite questions a human already set");
    expect(src).toContain("screening_questions: screening");
  });
});
