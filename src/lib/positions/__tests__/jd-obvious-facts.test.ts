/**
 * QA 18 Dec, finding 1a: a pasted job description that states Senior, Hybrid
 * 3 days, Lisbon, EUR 55–70k and four must-haves filled only Salary and Job
 * description. These are the reads that must now fill all of them, whatever
 * the model returns.
 */
import { describe, expect, it } from "vitest";
import { readObviousFacts } from "@/lib/positions/jd-obvious-facts";
import { applyJdPrefill, prefillFromRead, withTypedBasics } from "@/lib/positions/jd-prefill";
import { cleanBlueprint, cleanRequirements } from "@/lib/jd-blueprint";
import { summaryRows } from "@/components/positions/jd-read-summary";

/** Written the way the QA tester pasted it: running prose, no headings. */
export const QA_PROSE_JD = `TEST - Senior Product Designer at Northwind Talent. We are looking for a Senior Product Designer to join our team in Lisbon, Portugal. This is a hybrid role: 3 days a week in our Lisbon office, the rest from home. Salary: EUR 55,000–70,000 per year. You will own the end-to-end design of our B2B SaaS platform, working closely with product and engineering. Must-haves: 6+ years of product design experience in B2B SaaS; strong Figma and design systems skills; a portfolio showing shipped web apps; fluent English. Nice to have: Portuguese, experience with data-heavy dashboards, basic HTML/CSS. You will run user interviews, build prototypes, and maintain our design system. We offer flexible hours, 25 days holiday, a learning budget and private health insurance.`;

/** The same role written as a structured posting. */
export const QA_STRUCTURED_JD = `Senior Product Designer

Location: Lisbon, Portugal
Work arrangement: Hybrid (3 days in the office)
Salary: EUR 55k–70k per year

About the role
You will own the end-to-end design of our B2B SaaS platform, working closely with product and engineering.

Must-haves:
- 6+ years of product design experience in B2B SaaS
- Strong Figma and design systems skills
- A portfolio showing shipped web apps
- Fluent English

Nice to have:
- Portuguese
- Experience with data-heavy dashboards`;

const MUST = [
  "6+ years of product design experience in B2B SaaS",
  "Strong Figma and design systems skills",
  "A portfolio showing shipped web apps",
  "Fluent English",
];

/** The editor's empty state for the fields the summary shows. */
const EMPTY = {
  title: "TEST - Senior Product Designer",
  description: "",
  seniority: "",
  work_model: "",
  onsite_days: "" as number | "",
  location: "",
  must_have_skills: [] as string[],
  nice_to_have_skills: [] as string[],
  budget_min: "",
  budget_max: "",
  currency: "USD",
  budget_period: "year",
};

describe("plain facts in a prose description", () => {
  it("reads seniority, hybrid, office days, the city and the must-haves", () => {
    const f = readObviousFacts(QA_PROSE_JD, "TEST - Senior Product Designer");
    expect(f.seniority).toBe("senior");
    expect(f.workModel).toBe("hybrid");
    expect(f.onsiteDays).toBe(3);
    expect(f.location).toBe("Lisbon, Portugal");
    expect(f.mustHaves).toEqual(MUST);
    expect(f.niceToHaves).toEqual(["Portuguese", "Experience with data-heavy dashboards", "Basic HTML/CSS"]);
  });

  it("finds the seniority in the text when the title has none", () => {
    expect(readObviousFacts("We are hiring a Senior Data Engineer to join us.", "Data Engineer").seniority).toBe("senior");
    // "lead the design" is a verb, not a level.
    expect(readObviousFacts("You will lead the design of our new app.", "Designer").seniority).toBeUndefined();
  });

  it("says nothing when the text disagrees with itself", () => {
    const f = readObviousFacts("Offices in Lisbon, Portugal and in Berlin, Germany. Remote or on-site.", "Engineer");
    expect(f.location).toBeUndefined();
    expect(f.workModel).toBeUndefined();
    expect(readObviousFacts("This is not a remote role. On-site in Porto.", null).workModel).toBe("onsite");
  });

  it("never takes tools or languages for a place", () => {
    expect(readObviousFacts("Experience in Figma, Sketch and Miro.", null).location).toBeUndefined();
    expect(readObviousFacts("Fluent in English, Portuguese.", null).location).toBeUndefined();
  });

  it("reads remote and on-site on their own", () => {
    expect(readObviousFacts("This is a fully remote position across the EU.", null).workModel).toBe("remote");
    expect(readObviousFacts("This is an on-site role at our Porto plant.", null).workModel).toBe("onsite");
    expect(readObviousFacts("Join our remote-first company in a fully on-site role.", null).workModel).toBe("onsite");
  });

  it("is bounded and never throws", () => {
    const junk = "Must-haves: ".repeat(5000) + "a; ".repeat(5000);
    const t0 = Date.now();
    expect(() => readObviousFacts(junk, "x".repeat(10_000))).not.toThrow();
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(readObviousFacts("", null)).toEqual({});
  });
});

describe("a read fills every part the description states (finding 1a)", () => {
  const modelSalaryOnly = {
    blueprint: cleanBlueprint({
      salaryMin: { value: 55000, confidence: "high" },
      salaryMax: { value: 70000, confidence: "high" },
      currency: { value: "EUR", confidence: "high" },
      compensationPeriod: { value: "year", confidence: "high" },
    }),
    requirements: [],
  };

  for (const [name, read] of [
    ["the model returned only the salary", modelSalaryOnly],
    ["the model read failed or timed out", null],
  ] as const) {
    it(`prose description, ${name}`, () => {
      const prefill = withTypedBasics(
        prefillFromRead(read, QA_PROSE_JD, { title: "TEST - Senior Product Designer" }),
        { title: "TEST - Senior Product Designer" },
      );
      expect(prefill.seniority).toBe("Senior");
      expect(prefill.work_model).toBe("hybrid");
      expect(prefill.onsite_days).toBe(3);
      expect(prefill.location).toBe("Lisbon, Portugal");
      expect(prefill.must_have_skills).toEqual(MUST);
      expect(prefill.budget_min).toBe("55000");
      expect(prefill.budget_max).toBe("70000");
      expect(prefill.currency).toBe("EUR");

      const { filled } = applyJdPrefill(EMPTY, prefill);
      for (const k of ["seniority", "work_model", "onsite_days", "location", "must_have_skills", "budget_min", "description"]) {
        expect(filled).toContain(k);
      }
      // The first summary: seniority, arrangement, location, salary, must-haves, description (+ nice-to-haves).
      const rows = summaryRows(filled, applyJdPrefill(EMPTY, prefill).state, false);
      expect(rows).toEqual(
        expect.arrayContaining(["seniority", "work_model", "location", "salary", "must_have_skills", "description"]),
      );
      expect(rows.length).toBeGreaterThanOrEqual(6);
    });
  }

  it("structured description, model read failed", () => {
    const prefill = prefillFromRead(null, QA_STRUCTURED_JD, { title: "" });
    expect(prefill.title).toBe("Senior Product Designer");
    expect(prefill.seniority).toBe("Senior");
    expect(prefill.work_model).toBe("hybrid");
    expect(prefill.onsite_days).toBe(3);
    expect(prefill.location).toBe("Lisbon, Portugal");
    expect(prefill.must_have_skills).toEqual(MUST);
    expect(prefill.budget_min).toBe("55000");
  });

  it("the model's own answer wins over the fallbacks; they only fill gaps", () => {
    const read = {
      blueprint: cleanBlueprint({ seniority: { value: "lead", confidence: "high" }, location: { value: "Porto", confidence: "high" } }),
      requirements: cleanRequirements([{ text: "Ten years in design", tag: "must_have" }]),
    };
    const prefill = prefillFromRead(read, QA_PROSE_JD, { title: "Product Designer" });
    expect(prefill.seniority).toBe("Lead");
    expect(prefill.location).toBe("Porto");
    expect(prefill.must_have_skills).toEqual(["Ten years in design"]);
    expect(prefill.work_model).toBe("hybrid");
  });

  it("never overwrites what the role already holds", () => {
    const prefill = prefillFromRead(null, QA_PROSE_JD, { title: "Senior Product Designer" });
    const { state, filled } = applyJdPrefill({ ...EMPTY, location: "Remote, EU", work_model: "remote" }, prefill);
    expect(state.location).toBe("Remote, EU");
    expect(state.work_model).toBe("remote");
    expect(filled).not.toContain("location");
  });
});

describe("the model's answer is no longer dropped for its shape (finding 1a root cause)", () => {
  it("takes bare values and the model's own casing", () => {
    const b = cleanBlueprint({
      seniority: "Senior",
      workModel: "Hybrid",
      location: "Lisbon, Portugal",
      employmentType: "Full-time",
      salaryMin: 55000,
      salaryMax: "70,000",
      currency: "€",
      compensationPeriod: "annual",
    });
    expect(b.seniority?.value).toBe("senior");
    expect(b.workModel?.value).toBe("hybrid");
    expect(b.location?.value).toBe("Lisbon, Portugal");
    expect(b.employmentType?.value).toBe("full_time");
    expect(b.salaryMin?.value).toBe(55000);
    expect(b.salaryMax?.value).toBe(70000);
    expect(b.currency?.value).toBe("EUR");
    expect(b.compensationPeriod?.value).toBe("year");
    expect(b.seniority?.confidence, "a bare value is low confidence").toBe("low");
    expect(cleanBlueprint({ workModel: { value: "On-site", confidence: "high" } }).workModel?.value).toBe("onsite");
  });

  it("takes must-have tags however the model spells them, and grouped lists", () => {
    const out = cleanRequirements([
      { text: "Fluent English", tag: "must-have" },
      { text: "Strong Figma skills", tag: "Must Have" },
      { text: "Portuguese", tag: "nice-to-have" },
      { text: "HTML/CSS", tag: "preferred" },
    ]);
    expect(out.map((r) => r.tag)).toEqual(["must_have", "must_have", "nice_to_have", "nice_to_have"]);
    const grouped = cleanRequirements({ must_have: ["Fluent English"], nice_to_have: ["Portuguese"] });
    expect(grouped).toEqual([
      { text: "Fluent English", tag: "must_have" },
      { text: "Portuguese", tag: "nice_to_have" },
    ]);
  });

  it("still refuses placeholders and words outside the vocabulary", () => {
    expect(cleanBlueprint({ title: { value: "<title>", confidence: "high" } }).title).toBeUndefined();
    expect(cleanBlueprint({ location: "<city, country>" }).location).toBeUndefined();
    expect(cleanBlueprint({ seniority: "rockstar", workModel: "work-from-anywhere" })).toEqual({});
    expect(cleanRequirements([{ text: "<requirement>", tag: "must_have" }])).toEqual([]);
  });
});
