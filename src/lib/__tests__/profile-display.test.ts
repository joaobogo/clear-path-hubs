import { describe, expect, it } from "vitest";
import { availabilityText, workAuthorizationText } from "@/lib/profile-display";

describe("availability on the client card", () => {
  it("reads every stored shape", () => {
    expect(availabilityText("Immediately")).toBe("Immediately");
    expect(availabilityText({ status: "Can start in 2–3 months", source: "Candidate" })).toBe(
      "Can start in 2–3 months",
    );
    expect(availabilityText({ note: "Available in 6 weeks" })).toBe("Available in 6 weeks");
    expect(availabilityText({ value: "1 month" })).toBe("1 month");
  });
  it("prefers the notice period over a bare status code", () => {
    expect(
      availabilityText({ note: "6 weeks' notice", notice: "6 weeks' notice", status: "available" }),
    ).toBe("6 weeks' notice");
    expect(availabilityText({ status: "available" })).toBe("Available");
  });
  it("empty shapes stay empty", () => {
    expect(availabilityText({})).toBeNull();
    expect(availabilityText(null)).toBeNull();
    expect(availabilityText({ note: "  " })).toBeNull();
  });
});

describe("work authorisation on the client card", () => {
  it("reads every stored shape", () => {
    expect(workAuthorizationText("UK citizen")).toBe("UK citizen");
    expect(workAuthorizationText({ note: "UAE Golden Visa" })).toBe("UAE Golden Visa");
    expect(
      workAuthorizationText({
        notes: "EU right to work, no sponsorship needed.",
        eu_right_to_work: true,
      }),
    ).toBe("EU right to work, no sponsorship needed.");
    expect(
      workAuthorizationText({ value: "Can work in the Netherlands", source: "Screening" }),
    ).toBe("Can work in the Netherlands");
  });
  it("shows the status but never the source or the recruiter's open question", () => {
    const wa = {
      source: "Screening answer; owner research",
      status: "UK Graduate visa: authorised to work full-time until 12/01/2027",
      to_confirm: "Whether the end date is 12 Jan 2027; Hughes offers sponsorship",
    };
    const out = workAuthorizationText(wa)!;
    expect(out).toBe(wa.status);
    expect(out).not.toContain("Hughes");
    expect(
      workAuthorizationText({ status: "needs_sponsorship", to_confirm: "x", visa_required: true }),
    ).toBe("Needs sponsorship");
  });
  it("hides demo seed markers", () => {
    expect(workAuthorizationText("TAASFLOW_DEMO_SEED")).toBeNull();
    expect(workAuthorizationText({ notes: "TAASFLOW_DEMO_SEED", value: "Citizen" })).toBe(
      "Citizen",
    );
  });
});
