import { describe, expect, it } from "vitest";
import { employmentHistorySource } from "../employment-history-gate";
import { stampRecruiterEdit } from "../profile-text";

const asOf = new Date("2026-11-30T19:44:00Z");
const cv = "Commercial leader. Employment dates listed as grouped ranges only.";
const experience = [{ company: "HANAN IT Solutions", title: "Client Partner", start: "2024-03", end: "present" }];
const consent = stampRecruiterEdit({}, ["experience"], {
  user_id: "e60fd0fc-3f4d-4911-b469-c672ca0ca369",
  at: "2026-11-30T19:43:42.473Z",
  note: "Recruiter verified role dates from candidate's public LinkedIn; CV listed grouped ranges only",
});

describe("employment-history readiness gate", () => {
  it("passes a CV with no dated roles when the audited recruiter edit supplies a dated profile role", () => {
    expect(employmentHistorySource(cv, { experience, consent }, asOf)).toBe("recruiter_verified_profile");
  });

  it("still blocks a CV with no dates and no verified profile dates", () => {
    expect(employmentHistorySource(cv, { experience }, asOf)).toBeNull();
    expect(employmentHistorySource(cv, { experience: [], consent }, asOf)).toBeNull();
  });

  it.each(["cv_parsed", "enriched", "user_confirmed", "candidate_provided"])("does not accept %s profile dates", (source) => {
    expect(employmentHistorySource(cv, { experience, consent: { provenance: { experience: { source } } } }, asOf)).toBeNull();
  });

  it("does not accept an admin label without the edit's actor, timestamp and reason", () => {
    expect(employmentHistorySource(cv, { experience, consent: { provenance: { experience: { source: "admin_corrected" } } } }, asOf)).toBeNull();
  });

  it.each(["", "unknown", "2024-13", "2027-01"])("does not accept missing, invalid or future start date %s", (start) => {
    expect(employmentHistorySource(cv, { experience: [{ start }], consent }, asOf)).toBeNull();
  });

  it("keeps the existing CV path unchanged and gives it precedence", () => {
    expect(employmentHistorySource("Work Experience\nClient Partner, HANAN Mar 2024 – Present", { experience, consent }, asOf)).toBe("cv");
  });
});