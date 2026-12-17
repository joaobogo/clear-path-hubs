import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { shortlistShareIds } from "@/components/client/position-detail/share-shortlist-button";

describe("Share shortlist", () => {
  it("shares candidates still in play, never hired or not moving forward", () => {
    const ids = shortlistShareIds([
      { match_id: "a", stage: "shortlisted" },
      { match_id: "b", stage: "interview_process" },
      { match_id: "c", stage: "offer" },
      { match_id: "d", stage: "hired" },
      { match_id: "e", stage: "not_moving_forward" },
      { match_id: "f", stage: "delivered" },
    ] as never);
    expect(ids).toEqual(["a", "b", "c"]);
  });
  it("falls back to delivered candidates before anyone is shortlisted", () => {
    expect(
      shortlistShareIds([
        { match_id: "f", stage: "delivered" },
        { match_id: "e", stage: "not_moving_forward" },
      ] as never),
    ).toEqual(["f"]);
  });
  it("is on the role page header, and the dead-link page is branded with room for the cookie banner", () => {
    const header = readFileSync("src/components/client/position-detail/header.tsx", "utf8");
    expect(header).toMatch(/<ShareShortlistButton /);
    const share = readFileSync("src/routes/share.$token.tsx", "utf8");
    const gate = share.slice(share.indexOf("function ShareGate("), share.indexOf("function ShareShell("));
    expect(gate).toMatch(/<RadarOrb /);
    expect(gate).toMatch(/taasflowLogo/);
    expect(gate).toMatch(/pb-40/);
  });
});
