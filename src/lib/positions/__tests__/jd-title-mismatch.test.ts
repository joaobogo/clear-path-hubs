import { describe, expect, it } from "vitest";
import { jdTitleMismatch, normalizeRoleTitle } from "@/lib/positions/jd-prefill";

/**
 * QA 18 Dec, finding 4: the role kept "Ops Manager" while the pasted job
 * description was for a Senior Data Engineer. The read title is offered when
 * it clearly differs; it is never applied on its own.
 */
describe("normalizeRoleTitle", () => {
  it("ignores case, punctuation, accents and extra spaces", () => {
    expect(normalizeRoleTitle("  Senior   Data-Engineer (m/f/d) ")).toBe(
      "senior data engineer m f d",
    );
    expect(normalizeRoleTitle("Gérant, Opérations")).toBe("gerant operations");
    expect(normalizeRoleTitle(null)).toBe("");
    expect(normalizeRoleTitle(undefined)).toBe("");
  });
});

describe("jdTitleMismatch", () => {
  it("offers the description's title when it is a different role", () => {
    expect(jdTitleMismatch("Ops Manager", "Senior Data Engineer")).toBe("Senior Data Engineer");
    expect(jdTitleMismatch("Registered nurse", "  Head   of Finance ")).toBe("Head of Finance");
  });

  it("stays quiet when one title contains the other", () => {
    expect(jdTitleMismatch("Data Engineer", "Senior Data Engineer")).toBeNull();
    expect(jdTitleMismatch("Senior Data Engineer", "Data Engineer")).toBeNull();
    expect(jdTitleMismatch("senior data engineer", "Senior Data Engineer.")).toBeNull();
    expect(jdTitleMismatch("Sr. Data-Engineer", "sr data engineer")).toBeNull();
  });

  it("compares whole words, not fragments of words", () => {
    // "engineer" is inside "engineering" as text, but they are different roles.
    expect(jdTitleMismatch("Engineer", "Engineering Manager")).toBe("Engineering Manager");
    expect(jdTitleMismatch("Engineering Manager", "Manager")).toBeNull();
  });

  it("needs both titles", () => {
    expect(jdTitleMismatch("", "Senior Data Engineer")).toBeNull();
    expect(jdTitleMismatch("Ops Manager", "")).toBeNull();
    expect(jdTitleMismatch(null, undefined)).toBeNull();
    expect(jdTitleMismatch("Ops Manager", " ... ")).toBeNull();
  });
});
