import { describe, expect, it } from "vitest";
import { advanceFor, nextStepLinkFor } from "@/components/client/candidate-primary-action";
import { PIPELINE_LANES } from "@/lib/client-pipeline-lane";

// Dashboard v2, F4: the Action column on the candidate list was blank for
// every stage without a one-click decision.
describe("candidate list next action", () => {
  it("names a next step for every stage a client can see", () => {
    for (const stage of PIPELINE_LANES) {
      const label = advanceFor(stage)?.label ?? nextStepLinkFor(stage)?.label;
      expect(label, stage).toBeTruthy();
    }
  });

  it("sends interview-stage feedback to the Interview tab", () => {
    expect(nextStepLinkFor("interview_process")).toEqual({
      label: "Give feedback",
      hash: "interview",
    });
  });

  it("keeps the one-click decisions where they exist", () => {
    expect(advanceFor("delivered")?.label).toBe("Shortlist");
    expect(nextStepLinkFor("delivered")).toBeNull();
  });
});
