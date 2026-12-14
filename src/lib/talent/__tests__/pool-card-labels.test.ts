import { describe, expect, it } from "vitest";
import { poolCardLabels } from "@/lib/talent/active-stage";

describe("talent pool card labels", () => {
  it("never shows a live candidate as passed over for that role", () => {
    for (const stage of ["delivered", "shortlisted", "interview_process"]) {
      const l = poolCardLabels({
        status: "active",
        reason_category: "better_fit_selected",
        live_stage: stage,
      });
      expect(l.live).toBe(true);
      expect(l.showReason).toBe(false);
      expect(l.badge).not.toMatch(/Previously shortlisted/);
    }
  });
  it("keeps a reason that describes the person", () => {
    const l = poolCardLabels({
      status: "active",
      reason_category: "level_mismatch",
      live_stage: "delivered",
    });
    expect(l.showReason).toBe(true);
    expect(l.badge).toBe("Still in play · Awaiting your review");
  });
  it("labels a closed-out candidate as before", () => {
    const l = poolCardLabels({
      status: "active",
      reason_category: "better_fit_selected",
      live_stage: null,
    });
    expect(l).toEqual({ badge: "Previously shortlisted", showReason: true, live: false });
  });
});
