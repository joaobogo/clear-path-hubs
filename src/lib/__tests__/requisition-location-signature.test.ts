import { describe, expect, it } from "vitest";
import { locationsSignature } from "@/lib/requisition.functions";

describe("locationsSignature", () => {
  const stored = [{ country_code: "GB", region: null, city: "London", work_model: "hybrid", is_primary: true }];
  it("reads a resave of the same places as unchanged", () => {
    const form = [{ id: "x", country_code: "GB", region: "", city: "London ", work_model: "hybrid", is_primary: true }];
    expect(locationsSignature(form)).toBe(locationsSignature(stored));
  });
  it("sees a new city, work model, added place or primary switch", () => {
    expect(locationsSignature([{ ...stored[0], city: "Manchester" }])).not.toBe(locationsSignature(stored));
    expect(locationsSignature([{ ...stored[0], work_model: "remote" }])).not.toBe(locationsSignature(stored));
    expect(locationsSignature([...stored, { country_code: "IE", city: "Dublin", work_model: "hybrid" }])).not.toBe(
      locationsSignature(stored),
    );
    const two = [stored[0], { country_code: "IE", city: "Dublin", work_model: "hybrid", is_primary: false }];
    const swapped = [{ ...two[0], is_primary: false }, { ...two[1], is_primary: true }];
    expect(locationsSignature(swapped)).not.toBe(locationsSignature(two));
  });
});
