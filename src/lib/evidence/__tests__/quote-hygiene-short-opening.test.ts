import { describe, expect, it } from "vitest";
import { renderQuote } from "@/lib/evidence/quote-hygiene";

// Wave 5 QA: the evidence card showed "…certification work; projects were
// research prototypes." for "No formal safety certification work; …": the
// leading "No" was dropped as junk, which turned a gap into a claim.
describe("renderQuote keeps a short word that opens the sentence", () => {
  it("keeps a negation", () => {
    expect(renderQuote("No formal safety certification work; projects were research prototypes.")).toBe(
      "No formal safety certification work; projects were research prototypes.",
    );
  });

  it("keeps I / At / My", () => {
    for (const s of [
      "I led the migration of the payments platform to TypeScript across four teams.",
      "At Bosch I built the ROS 2 navigation stack for a fleet of 120 robots.",
      "My team shipped the warehouse robot fleet software to production in 2023.",
    ]) {
      expect(renderQuote(s)).toBe(s);
    }
  });

  it("still drops a bullet letter or a digit stub", () => {
    expect(renderQuote("o Built the ROS 2 navigation stack for a fleet of 120 warehouse robots.")).toBe(
      "Built the ROS 2 navigation stack for a fleet of 120 warehouse robots.",
    );
    expect(renderQuote("1 Built the ROS 2 navigation stack for a fleet of 120 warehouse robots.")).toBe(
      "Built the ROS 2 navigation stack for a fleet of 120 warehouse robots.",
    );
  });
});
