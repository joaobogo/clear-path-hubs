import { describe, expect, it } from "vitest";
import { formatPeriod } from "@/lib/format/datetime";

describe("formatPeriod keeps year-only data as a year (audit 14 Dec, L17)", () => {
  it("prints a bare year and a year range unchanged", () => {
    expect(formatPeriod("2014")).toBe("2014");
    expect(formatPeriod("2010 – 2014")).toBe("2010 – 2014");
  });
  it("prints a year-month as month and year", () => {
    expect(formatPeriod("2014-06")).toMatch(/Jun 2014/);
  });
});
