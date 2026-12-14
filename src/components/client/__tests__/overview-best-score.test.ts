import { describe, expect, it } from "vitest";
import { bestScoreByRole } from "@/components/client/overview/role-cards";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";

const row = (role: string, score: number | null, stage = "delivered", fit = "strong") =>
  ({
    match_id: `${role}-${score}-${stage}`,
    score,
    fit_label: fit,
    stage,
    hire_confirmed: null,
    position: { id: role, title: role },
  }) as unknown as ClientCandidateDTO;

describe("bestScoreByRole", () => {
  it("keeps the highest published score per role", () => {
    const best = bestScoreByRole([row("a", 70), row("a", 91, "shortlisted", "top"), row("b", 64)]);
    expect(best.get("a")).toEqual({ score: 91, fitLabel: "top" });
    expect(best.get("b")?.score).toBe(64);
  });

  it("ignores declined and unscored candidates", () => {
    const best = bestScoreByRole([
      row("a", 99, "not_moving_forward"),
      row("a", null),
      row("a", 80),
    ]);
    expect(best.get("a")?.score).toBe(80);
    expect(bestScoreByRole([row("c", null)]).has("c")).toBe(false);
  });
});
