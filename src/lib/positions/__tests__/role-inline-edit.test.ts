import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  addChips,
  draftFor,
  filledRows,
  inlineAckLine,
  inlineDisplay,
  inlineError,
  inlinePatch,
  inlinePillOptions,
  removeChip,
  toInlineValues,
} from "@/lib/positions/role-inline-edit";
import { answerTypeLabel } from "@/lib/positions/answer-type-label";
import { buildRoleSavePayload } from "@/lib/positions/role-save-payload";
import { briefCriteria } from "@/lib/positions/brief-criteria";
import { positionToEditForm } from "@/lib/positions/role-form";
import { JdReadSummary, prefillRow, summaryRows } from "@/components/positions/jd-read-summary";
import { InlineSummaryRows } from "@/components/positions/role-inline-edit";

const src = (p: string) => readFileSync(p, "utf8");

const role = toInlineValues({
  title: "Ops Manager",
  seniority: "Senior",
  work_model: "hybrid",
  employment_type: "full_time",
  location: "Lisbon",
  currency: "EUR",
  budget_min: "65000",
  budget_max: "80000",
  budget_period: "year",
  must_have_skills: ["Python", "FastAPI"],
  nice_to_have_skills: [],
  description: "<p>Run operations.</p>",
});

describe("edit in place: rows, drafts and saves", () => {
  it("chips: commas split, blanks and repeats (any case) are dropped, × removes", () => {
    expect(addChips(["Python"], "python, FastAPI ,, Terraform")).toEqual(["Python", "FastAPI", "Terraform"]);
    expect(removeChip(["a", "b", "c"], 1)).toEqual(["a", "c"]);
  });

  it("salary needs both ends, top not below bottom; both empty is allowed", () => {
    const d = draftFor("salary", role)!;
    expect(d).toMatchObject({ kind: "salary", currency: "EUR", min: "65000", max: "80000", period: "year" });
    expect(inlineError("salary", { kind: "salary", currency: "EUR", min: "1", max: "", period: "year" })).toMatch(
      /both ends/,
    );
    expect(inlineError("salary", { kind: "salary", currency: "EUR", min: "9", max: "1", period: "year" })).toMatch(
      /below/,
    );
    expect(inlineError("salary", { kind: "salary", currency: "EUR", min: "", max: "", period: "year" })).toBeNull();
    expect(
      inlinePatch("salary", { kind: "salary", currency: "GBP", min: "50,000", max: "60000", period: "month" }),
    ).toEqual({ currency: "GBP", budget_min: "50000", budget_max: "60000", budget_period: "month" });
  });

  it("must-haves keep at least one; a title needs two characters", () => {
    expect(inlineError("must_have_skills", { kind: "chips", value: [] })).toMatch(/at least one/);
    expect(inlineError("nice_to_have_skills", { kind: "chips", value: [] })).toBeNull();
    expect(inlineError("title", { kind: "text", value: " a " })).toMatch(/title/);
    expect(inlinePatch("location", { kind: "text", value: "  Porto " })).toEqual({ location: "Porto" });
  });

  it("pills are the role editor's own options", () => {
    expect(inlinePillOptions("work_model").map((o) => o.value)).toEqual(["remote", "hybrid", "onsite"]);
    expect(inlinePillOptions("seniority").map((o) => o.value)).toContain("Senior");
    expect(inlinePillOptions("location")).toEqual([]);
  });

  it("Radar says what it understood", () => {
    expect(inlineAckLine("seniority", role)).toBe("Got it — Senior, hybrid, Lisbon.");
    expect(inlineAckLine("must_have_skills", role)).toBe("Got it — 2 must-haves to screen against.");
    expect(inlineAckLine("salary", role)).toMatch(/^Got it — EUR 65,000/);
  });

  it("values read in words, never raw codes", () => {
    expect(inlineDisplay("work_model", role)).toBe("Hybrid");
    expect(inlineDisplay("employment_type", role)).toBe("Full-time");
    expect(inlineDisplay("must_have_skills", role)).toBe("Python · FastAPI");
    expect(filledRows(role)).toEqual([
      "title",
      "seniority",
      "employment_type",
      "work_model",
      "location",
      "salary",
      "must_have_skills",
      "description",
    ]);
  });
});

describe("summary on every visit", () => {
  it("what was read wins; persistent shows every filled part otherwise", () => {
    expect(prefillRow("budget_max")).toBe("salary");
    expect(prefillRow("read_title")).toBeNull();
    expect(summaryRows(["seniority", "budget_min", "budget_max"], role, true)).toEqual(["seniority", "salary"]);
    expect(summaryRows([], role, false)).toEqual([]);
    expect(summaryRows([], role, true)).toContain("must_have_skills");
  });

  it("renders with a Change on each row and the 'at a glance' heading on a later visit", () => {
    const html = renderToStaticMarkup(
      createElement(JdReadSummary, {
        filled: [],
        values: role as unknown as Record<string, unknown>,
        onChange: () => undefined,
        onDismiss: () => undefined,
        persistent: true,
        onSave: async () => "saved" as const,
      }),
    );
    expect(html).toContain("Your role at a glance");
    expect(html.match(/>Change</g)?.length).toBe(filledRows(role).length);
    expect(html).toContain("Senior");
  });

  it("rows without a save are read-only text with Change", () => {
    const html = renderToStaticMarkup(
      createElement(InlineSummaryRows, { rows: ["work_model"], values: role }),
    );
    expect(html).toContain("Hybrid");
    expect(html).toContain("Change");
  });
});

describe("one save path", () => {
  it("the editor's payload is built by one function: unique lists, location_changed", () => {
    const payload = buildRoleSavePayload(
      {
        ...positionToEditForm({ id: "x", title: "Ops Manager" }),
        location: "Lisbon",
        must_have_skills: ["Python", "python", " FastAPI "],
      } as never,
      "Porto",
    );
    expect(payload.must_have_skills).toEqual(["Python", "FastAPI"]);
    expect(payload.location_changed).toBe(true);
    expect(payload.id).toBe("x");
  });

  it("the role editor and the brief both save through savePositionEdit with that payload", () => {
    expect(src("src/components/positions/PositionEditWizard.tsx")).toContain(
      "save({ data: buildRoleSavePayload(form, initial.location) as never })",
    );
    const brief = src("src/components/client/mission/brief-quick-edit.tsx");
    expect(brief).toContain("saveFn({ data: buildRoleSavePayload(form, loaded.location) as never })");
    expect(brief).toContain("savePositionEdit");
  });
});

describe("one source of truth for must-haves", () => {
  it("the brief shows the role's requirements (what scoring reads), not the analysis list", () => {
    const position = {
      id: "p",
      requirements: [{ label: "Run month-end close" }, { label: "5+ years in ops" }],
      preferred_requirements: [{ label: "SAP" }, { label: "Excel", kind: "trainable" }],
      blueprint: { must_have_skills: ["Python", "FastAPI", "Terraform"], nice_to_have_skills: ["Go"] },
    };
    expect(briefCriteria(position)).toEqual({
      mustHaves: ["Run month-end close", "5+ years in ops"],
      niceToHaves: ["SAP"],
    });
    // A role with none yet shows the analysis's list, as the editor does.
    expect(briefCriteria({ id: "q", requirements: [], blueprint: { must_have_skills: ["Python"] } }).mustHaves).toEqual([
      "Python",
    ]);
    // Scoring reads positions.requirements.
    expect(src("src/lib/scoring/offline-rescore.ts")).toContain("map(position.requirements");
  });
});

describe("brief wording", () => {
  it("answer types read in words", () => {
    expect(answerTypeLabel("boolean")).toBe("Yes / No");
    expect(answerTypeLabel("single_choice")).toBe("Pick one");
    expect(answerTypeLabel("long_text")).toBe("Long answer");
    expect(answerTypeLabel("weird_code")).toBe("Answer");
    const panel = src("src/components/positions/generated-blueprint-panel.tsx");
    expect(panel).toContain("answerTypeLabel(q?.answer_type)");
    expect(panel).toContain('"Draft · check and deploy"');
  });

  it("New role: the submit button keeps its width while it reads", () => {
    // Fixed widths since QA 18 Dec finding 5 (Cancel jumped 232 px): new-role-flow.test.ts.
    expect(src("src/routes/_authenticated/client.positions.new.tsx")).toMatch(/sm:w-60 sm:flex-none/);
  });
});
