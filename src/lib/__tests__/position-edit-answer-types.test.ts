import { describe, expect, it } from "vitest";
import { savePositionEditValidate } from "@/lib/position-edit.functions";

describe("savePositionEditValidate screening answer types", () => {
  it("accepts a long-text question as stored", () => {
    let err: unknown = null;
    try {
      savePositionEditValidate({
        id: "a781288f-cf6f-45d6-b78f-5db5a846bc15",
        screening_questions: [{ question: "Tell us about your largest deal", answer_type: "long_text" }],
      });
    } catch (e) {
      err = e;
    }
    const issues = (err as { issues?: Array<{ path: unknown[] }> } | null)?.issues ?? [];
    expect(issues.some((i) => i.path[0] === "screening_questions")).toBe(false);
  });
});
