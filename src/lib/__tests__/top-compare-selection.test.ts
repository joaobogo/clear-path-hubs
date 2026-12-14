import { describe, expect, it } from "vitest";
import { topCompareSelection } from "@/lib/client-compare";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";

const row = (
  id: string,
  score: number | null,
  stage = "delivered",
  hire_confirmed: boolean | null = null,
) =>
  ({
    match_id: id,
    score,
    stage,
    hire_confirmed,
    fit: { band: "strong" },
    position: { id: "p1", title: "Role" },
  }) as unknown as ClientCandidateDTO;

describe("topCompareSelection", () => {
  it("picks the three best scores still in play, best first", () => {
    const rows = [row("a", 70), row("b", 92), row("c", 85), row("d", 88), row("e", 60)];
    expect(topCompareSelection(rows)).toEqual(["b", "d", "c"]);
  });

  it("leaves out declined and confirmed hires but keeps unconfirmed offers", () => {
    const rows = [
      row("declined", 99, "not_moving_forward"),
      row("hired", 98, "hired", true),
      row("offer", 97, "hired", false),
      row("x", 80),
      row("y", 75, "shortlisted"),
    ];
    expect(topCompareSelection(rows)).toEqual(["offer", "x", "y"]);
  });

  it("selects nothing when fewer than two can be compared", () => {
    expect(topCompareSelection([row("a", 90), row("b", 80, "not_moving_forward")])).toEqual([]);
  });
});
