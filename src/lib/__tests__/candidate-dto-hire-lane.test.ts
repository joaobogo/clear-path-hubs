import { describe, expect, it } from "vitest";
import { toClientCandidateDTO } from "@/lib/client-kpi.server";

// Dashboard v2, F1: the candidate list said Hired x3 while every hire count
// said 1, because two candidates sat in the `hired` stage with an offer that
// was only drafted or sent. The client DTO now carries the lane, so every
// screen reading `stage` agrees with the counts.

function row(over: Record<string, unknown> = {}) {
  return {
    id: "m1",
    stage: "hired",
    delivered_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    candidate_profiles: { full_name: "Ada Lovelace", updated_at: "2026-01-01T00:00:00Z" },
    positions: { id: "p1", title: "Engineer", requirements: [], preferred_requirements: [] },
    score_runs: { score: 80, fit_label: "strong", completed_at: "2026-01-02T00:00:00Z" },
    ...over,
  };
}

describe("client candidate DTO stage follows the hire record", () => {
  it("shows a hired stage with no confirmed offer as Offer", () => {
    const dto = toClientCandidateDTO(row({ hire_confirmed: false }) as never);
    expect(dto.stage).toBe("offer");
    expect(dto.hire_confirmed).toBe(false);
  });

  it("keeps a confirmed hire as Hired", () => {
    const dto = toClientCandidateDTO(row({ hire_confirmed: true }) as never);
    expect(dto.stage).toBe("hired");
    expect(dto.hire_confirmed).toBe(true);
  });

  it("never demotes when the offer record was not read", () => {
    const dto = toClientCandidateDTO(row() as never);
    expect(dto.stage).toBe("hired");
    expect(dto.hire_confirmed).toBeNull();
  });

  it("leaves every other stage as stored", () => {
    for (const stage of [
      "delivered",
      "shortlisted",
      "interview_process",
      "offer",
      "not_moving_forward",
    ]) {
      expect(toClientCandidateDTO(row({ stage, hire_confirmed: false }) as never).stage).toBe(
        stage,
      );
    }
  });
});
