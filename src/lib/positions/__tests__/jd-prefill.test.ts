import { describe, expect, it } from "vitest";
import { applyJdPrefill, blueprintToPrefill, withTypedBasics } from "@/lib/positions/jd-prefill";

const H = "high" as const;

describe("jd-prefill", () => {
  it("maps the reader's blueprint and requirements onto the role's own fields", () => {
    const p = blueprintToPrefill(
      {
        title: { value: "Senior Accountant", confidence: H },
        seniority: { value: "executive", confidence: H },
        workModel: { value: "hybrid", confidence: H },
        employmentType: { value: "full_time", confidence: H },
        location: { value: "Lisbon", confidence: H },
        salaryMin: { value: 50000, confidence: H },
        salaryMax: { value: 70000, confidence: H },
        currency: { value: "EUR", confidence: H },
      },
      [
        { text: "IFRS reporting", tag: "must_have" },
        { text: "ifrs reporting", tag: "must_have" },
        { text: "SAP", tag: "nice_to_have" },
        { text: "Our close process", tag: "trainable" },
      ],
      "  The full description  ",
    );
    expect(p).toMatchObject({
      title: "Senior Accountant",
      seniority: "C-Level",
      work_model: "hybrid",
      employment_type: "full_time",
      location: "Lisbon",
      budget_min: "50000",
      budget_max: "70000",
      currency: "EUR",
      description: "The full description",
      must_have_skills: ["IFRS reporting"],
      nice_to_have_skills: ["SAP"],
      trainable_skills: ["Our close process"],
    });
  });

  it("drops a salary with only one end", () => {
    const p = blueprintToPrefill({ salaryMax: { value: 90000, confidence: H } }, [], "");
    expect(p.budget_max).toBeUndefined();
    expect(p.budget_min).toBeUndefined();
  });

  it("typed basics win over what was read; blanks do not", () => {
    const p = withTypedBasics({ title: "Read", location: "Porto" }, { title: "Typed", location: "  " });
    // The read title is kept aside (never applied) so it can be offered.
    expect(p).toEqual({ title: "Typed", location: "Porto", read_title: "Read" });
    expect(withTypedBasics({ title: "Same" }, { title: "Same" })).toEqual({ title: "Same" });
    expect(withTypedBasics({ location: "Porto" }, { title: "Typed" })).toEqual({ title: "Typed", location: "Porto" });
  });

  it("read_title is never written to the role", () => {
    const r = applyJdPrefill({ title: "Ops Manager" }, { title: "Ops Manager", read_title: "Senior Data Engineer" });
    expect(r.state).toEqual({ title: "Ops Manager" });
    expect(r.filled).toEqual([]);
  });

  it("fills only empty fields and never overwrites", () => {
    const state = {
      title: "Kept",
      location: "",
      currency: "USD",
      must_have_skills: [] as string[],
      seniority: "Senior",
    };
    const r = applyJdPrefill(state, {
      title: "Other",
      location: "Lisbon",
      currency: "EUR",
      must_have_skills: ["IFRS"],
      seniority: "Junior",
      department: "not a field of this state",
    });
    expect(r.state).toEqual({
      title: "Kept",
      location: "Lisbon",
      currency: "EUR",
      must_have_skills: ["IFRS"],
      seniority: "Senior",
    });
    expect(r.filled.sort()).toEqual(["currency", "location", "must_have_skills"]);
  });
});
