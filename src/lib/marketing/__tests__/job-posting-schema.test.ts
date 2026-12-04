import { describe, expect, it } from "vitest";
import { buildJobPostingJsonLd, type JobPostingSource } from "@/lib/marketing/job-posting-schema";

const BASE: JobPostingSource = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  title: "Senior Account Executive",
  description: "Own a new-logo territory and close mid-market deals across the UK.",
  requirements: ["5+ years of B2B SaaS closing"],
  preferred_requirements: [],
  employment_type: "full_time",
  work_model: "onsite",
  location: "London, United Kingdom",
  locations: [{ city: "London", region: null, country: "United Kingdom", work_model: "onsite" }],
  published_at: "2026-11-01T09:00:00+00:00",
  application_deadline: "2027-01-31",
  organization_name: "Acme Ltd",
  organization_logo_url: "https://cdn.example.com/acme.png",
  openings: 1,
};
const URL = "https://taasflow.com/jobs/senior-account-executive-london-123e4567-e89b-42d3-a456-426614174000";

describe("JobPosting JSON-LD", () => {
  it("carries every field Google requires for an on-site role", () => {
    const ld = buildJobPostingJsonLd(BASE, URL);
    expect(ld["@type"]).toBe("JobPosting");
    expect(ld.title).toBe(BASE.title);
    expect(String(ld.description)).toContain(BASE.description);
    expect(ld.datePosted).toBe(BASE.published_at);
    expect(ld.validThrough).toBe("2027-01-31T23:59:59");
    expect(ld.employmentType).toBe("FULL_TIME");
    expect(ld.hiringOrganization).toEqual({
      "@type": "Organization",
      name: "Acme Ltd",
      logo: "https://cdn.example.com/acme.png",
    });
    expect(ld.jobLocation).toEqual({
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: "London", addressCountry: "United Kingdom" },
    });
    expect(ld.jobLocationType).toBeUndefined();
    expect(ld.url).toBe(URL);
  });

  it("marks a remote role TELECOMMUTE with the countries applicants may live in", () => {
    const ld = buildJobPostingJsonLd(
      {
        ...BASE,
        work_model: "remote",
        locations: [
          { city: null, region: null, country: "Portugal", work_model: "remote" },
          { city: null, region: null, country: "Spain", work_model: "remote" },
          { city: "Lisbon", region: null, country: "Portugal", work_model: "remote" },
        ],
      },
      URL,
    );
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.applicantLocationRequirements).toEqual([
      { "@type": "Country", name: "Portugal" },
      { "@type": "Country", name: "Spain" },
    ]);
  });

  it("invents no applicant country for a remote role with none on record", () => {
    const ld = buildJobPostingJsonLd({ ...BASE, work_model: "remote", locations: [], location: null }, URL);
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.applicantLocationRequirements).toBeUndefined();
    expect(ld.jobLocation).toBeUndefined();
  });

  it("a confidential role names only the confidential employer label and no logo", () => {
    // The route passes `organization_title_name` and a null logo for a confidential posting.
    const ld = buildJobPostingJsonLd(
      { ...BASE, organization_name: "Confidential employer", organization_logo_url: null },
      URL,
    );
    expect(ld.hiringOrganization).toEqual({ "@type": "Organization", name: "Confidential employer" });
    expect(JSON.stringify(ld)).not.toContain("Acme");
  });

  it("never advertises a window that has already closed when no deadline is set", () => {
    const ld = buildJobPostingJsonLd(
      { ...BASE, application_deadline: null, published_at: "2020-01-01T00:00:00Z" },
      URL,
    );
    expect(Date.parse(String(ld.validThrough))).toBeGreaterThan(Date.now());
  });

  it("maps each employment type to the schema.org vocabulary", () => {
    const map = {
      full_time: "FULL_TIME",
      part_time: "PART_TIME",
      contract: "CONTRACTOR",
      temporary: "TEMPORARY",
      internship: "INTERN",
    };
    for (const [from, to] of Object.entries(map)) {
      expect(buildJobPostingJsonLd({ ...BASE, employment_type: from }, URL).employmentType).toBe(to);
    }
  });
});
