import { describe, expect, it } from "vitest";
import { planKindLabel } from "@/lib/plan-kind";
import { findPlan } from "@/lib/payments-catalog";

describe("planKindLabel", () => {
  it("names a subscription a monthly plan", () => {
    expect(planKindLabel({ subscription: { priceId: "x" }, allowance: null })).toBe("Monthly plan");
  });
  it("names the pilot package", () => {
    const label = findPlan("oneoff_pkg_pilot")?.label ?? "Pilot — 1 position";
    expect(planKindLabel({ subscription: null, allowance: { source: "package", label } })).toBe(
      "Pilot (1 role)",
    );
  });
  it("names other packages a role bundle", () => {
    expect(
      planKindLabel({ subscription: null, allowance: { source: "package", label: "5 positions" } }),
    ).toBe("Role bundle");
  });
  it("says nothing when no record says", () => {
    expect(planKindLabel({ subscription: null, allowance: null })).toBeNull();
    expect(
      planKindLabel({ subscription: null, allowance: { source: "manual", label: "Custom" } }),
    ).toBeNull();
  });
});
