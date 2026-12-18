import { describe, expect, it } from "vitest";
import {
  roleValueLabel,
  salaryRangeLabel,
  seniorityLabel,
} from "@/lib/positions/role-value-labels";

/** QA 18 Dec, finding 5: the role brief printed "senior", "full_time", "remote", "EUR 65000–80000". */
describe("role brief values in words", () => {
  it("seniority uses the role editor's options", () => {
    expect(seniorityLabel("senior")).toBe("Senior");
    expect(seniorityLabel("executive")).toBe("C-Level");
    expect(seniorityLabel("c_level")).toBe("C-Level");
    expect(seniorityLabel("mid")).toBe("Mid");
    expect(seniorityLabel("Senior")).toBe("Senior");
    expect(seniorityLabel("entry_level")).toBe("Entry level");
    expect(seniorityLabel(null)).toBe("");
    expect(seniorityLabel("  ")).toBe("");
  });

  it("employment type", () => {
    expect(roleValueLabel("full_time")).toBe("Full-time");
    expect(roleValueLabel("part_time")).toBe("Part-time");
    expect(roleValueLabel("contract")).toBe("Contract");
    expect(roleValueLabel("temporary")).toBe("Temporary");
    expect(roleValueLabel("internship")).toBe("Internship");
    expect(roleValueLabel("Full-time")).toBe("Full-time");
  });

  it("work model", () => {
    expect(roleValueLabel("remote")).toBe("Remote");
    expect(roleValueLabel("hybrid")).toBe("Hybrid");
    expect(roleValueLabel("onsite")).toBe("On-site");
    expect(roleValueLabel("on_site")).toBe("On-site");
    expect(roleValueLabel("On-site")).toBe("On-site");
  });

  it("never returns a raw token for an unknown value", () => {
    expect(roleValueLabel("fixed_term")).toBe("Fixed term");
    expect(roleValueLabel(undefined)).toBe("");
  });

  it("salary with thousands separators", () => {
    expect(salaryRangeLabel("EUR", 65000, 80000)).toBe("EUR 65,000–80,000");
    expect(salaryRangeLabel("eur", "65000", "80000", "per year")).toBe(
      "EUR 65,000–80,000 per year",
    );
    expect(salaryRangeLabel("USD", 120000, null)).toBe("From USD 120,000");
    expect(salaryRangeLabel("USD", null, 90000)).toBe("Up to USD 90,000");
    expect(salaryRangeLabel("USD", null, null)).toBe("");
  });
});
