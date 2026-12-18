/**
 * Round 3 report → round 4 build, agent "editor": New role and the role
 * editor. Pure helpers plus static renders (vitest runs in node).
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JD_EMPTY_MESSAGE,
  JD_MIN_WORDS,
  JD_TOO_SHORT_MESSAGE,
  jdShortMessage,
  jdTextState,
  jdWordCount,
} from "@/lib/positions/jd-length";
import {
  deployBarLine,
  saveBlockers,
  screeningChoicesField,
  shortQuestion,
  validateRole,
} from "@/lib/positions/deploy-readiness";
import { FIX_TOP_OFFSET, easeOut, fixScrollTarget } from "@/lib/positions/fix-scroll";
import {
  draftFor,
  inlineDisplay,
  inlineError,
  inlinePatch,
  officeDays,
  stepOfficeDays,
  toInlineValues,
  workArrangementLine,
} from "@/lib/positions/role-inline-edit";
import { officeDaysIn } from "@/lib/positions/jd-obvious-facts";
import { blueprintOfficeDays } from "@/lib/positions/role-form";
import { mustHaveChoices } from "@/lib/positions/screening-editor";
import { formatOnThisDevice } from "@/lib/positions/device-time";
import { readinessLines } from "@/components/client/mission/readiness-checklist";
import { EditorDeployBar } from "@/components/client/mission/editor-deploy-bar";
import { blockingSummary } from "@/components/positions/JobQualityPanel";
import { screeningMustHaveField, screeningWhyField } from "@/lib/positions/gap-field";
import type { QualityGap } from "@/lib/requisition-schema";

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

describe("A4 · a description too short to read never creates a role silently", () => {
  it("counts words, ignoring markup and punctuation-only tokens", () => {
    expect(jdWordCount("")).toBe(0);
    expect(jdWordCount("  Designer  ")).toBe(1);
    expect(jdWordCount("<p>Senior</p> <b>Designer</b> — Lisbon")).toBe(3);
  });
  it("empty, one word and 29 words cannot be read; 30 words and a file can", () => {
    expect(jdTextState("", false)).toBe("empty");
    expect(jdTextState("Designer", false)).toBe("short");
    expect(jdTextState(words(JD_MIN_WORDS - 1), false)).toBe("short");
    expect(jdTextState(words(JD_MIN_WORDS), false)).toBe("enough");
    expect(jdTextState("", true)).toBe("file");
  });
  it("says why, in the words the report asks for", () => {
    expect(jdShortMessage("short")).toBe(JD_TOO_SHORT_MESSAGE);
    expect(JD_TOO_SHORT_MESSAGE).toBe(
      "That's too short to read — paste the full description or continue without it.",
    );
    expect(jdShortMessage("empty")).toBe(JD_EMPTY_MESSAGE);
    expect(jdShortMessage("enough")).toBeNull();
    expect(jdShortMessage("file")).toBeNull();
  });
});

describe("A1 / #9 · office days on the work arrangement row", () => {
  const base = { work_model: "hybrid", onsite_days: 3 as number | "", location: "Lisbon, Portugal" };
  it("reads 'Hybrid · 3 days in Lisbon' when the days are known", () => {
    expect(workArrangementLine(base)).toBe("Hybrid · 3 days in Lisbon");
    expect(workArrangementLine({ ...base, onsite_days: 1 })).toBe("Hybrid · 1 day in Lisbon");
    expect(workArrangementLine({ ...base, location: "" })).toBe("Hybrid · 3 days on site");
    expect(workArrangementLine({ ...base, onsite_days: "" })).toBe("Hybrid");
    expect(workArrangementLine({ ...base, work_model: "remote" })).toBe("Remote");
  });
  it("the summary values carry the days from the role form", () => {
    const v = toInlineValues({ work_model: "hybrid", onsite_days: 3, location: "Lisbon" });
    expect(inlineDisplay("work_model", v)).toBe("Hybrid · 3 days in Lisbon");
    expect(toInlineValues({ onsite_days: "" }).onsite_days).toBe("");
    expect(officeDays(7)).toBe("");
    expect(officeDays("2")).toBe(2);
  });
  it("the inline editor's stepper stays between 1 and 5 and never guesses", () => {
    expect(stepOfficeDays("", 1)).toBe(1);
    expect(stepOfficeDays(3, 1)).toBe(4);
    expect(stepOfficeDays(5, 1)).toBe(5);
    expect(stepOfficeDays(1, -1)).toBe(1);
  });
  it("saves work model and days together; any other arrangement clears the days", () => {
    const v = toInlineValues({ work_model: "hybrid", onsite_days: 2, location: "Porto" });
    const d = draftFor("work_model", v)!;
    expect(d).toEqual({ kind: "work", value: "hybrid", days: 2 });
    expect(inlinePatch("work_model", { ...d, days: 4 } as never)).toEqual({ work_model: "hybrid", onsite_days: 4 });
    expect(inlinePatch("work_model", { kind: "work", value: "remote", days: 4 })).toEqual({
      work_model: "remote",
      onsite_days: "",
    });
    expect(inlineError("work_model", { kind: "work", value: "hybrid", days: 9 })).toMatch(/between 1 and 5/);
  });
  it("finds the days the blueprint states in words", () => {
    expect(officeDaysIn("Are you able to work from the Lisbon office 3 days per week?")).toBe(3);
    expect(officeDaysIn("Hybrid, 2 days a week in the office")).toBe(2);
    expect(officeDaysIn("Fully remote")).toBeUndefined();
    expect(
      blueprintOfficeDays({
        role: { location: "Lisbon" },
        screening_questions: [{ question: "Are you able to work from the Lisbon office 3 days per week?" }],
      }),
    ).toBe(3);
    expect(blueprintOfficeDays({}, "<p>We work hybrid, 4 days in our Lisbon office.</p>")).toBe(4);
    expect(blueprintOfficeDays(null)).toBeNull();
  });
});

describe("Spec 3 / #4 · one validate() for checklist, footer bar and Deploy", () => {
  const q = (over: Record<string, unknown> = {}) => ({
    question: "Which backend language have you used most in production in the last 3 years?",
    answer_type: "boolean",
    options: [] as string[],
    must_have: "Python",
    why_asked: "We run Python.",
    ...over,
  });
  const run = (over: Partial<Parameters<typeof validateRole>[0]> = {}) =>
    validateRole({ qualityBlocking: [], formErrors: {}, questions: [], protectedCount: 0, bundledCount: 0, ...over });

  it("nothing missing: ready", () => {
    expect(run({ questions: [q()] })).toEqual([]);
    expect(deployBarLine(0)).toBe("Ready to deploy");
  });
  it("a Pick-one question with one choice blocks Deploy and Save, with its own Fix", () => {
    const items = run({ questions: [q({ answer_type: "single_choice", options: ["Go"] })] });
    expect(items).toHaveLength(1);
    expect(items[0]!.field).toBe(screeningChoicesField(0));
    expect(items[0]!.blocksSave).toBe(true);
    expect(items[0]!.label).toMatch(/needs at least two choices/);
    expect(deployBarLine(items.length)).toBe("1 thing before you deploy");
  });
  it("an unlinked must-have and a missing reason are each listed (Deploy only)", () => {
    const items = run({ questions: [q({ must_have: "", why_asked: "" })] });
    expect(items.map((i) => i.field)).toEqual([screeningMustHaveField(0), screeningWhyField(0)]);
    expect(saveBlockers(items)).toEqual([]);
    expect(deployBarLine(items.length)).toBe("2 things before you deploy");
  });
  it("replaces the checklist's single screening line, and does not list a field twice", () => {
    const blocking: QualityGap[] = [
      { id: "title", severity: "blocking", label: "Job title", why: "w", step: 1 },
      { id: "screening_mapping", severity: "blocking", label: "1 screening question…", why: "w", step: 2 },
    ];
    const items = run({
      qualityBlocking: blocking,
      formErrors: { title: "Give the role a name (at least 2 characters)" },
      questions: [q({ why_asked: "" })],
    });
    expect(items.map((i) => i.id)).toEqual(["title", "screening_why_0"]);
    expect(items[0]!.field).toBe("title");
    expect(items[0]!.blocksSave).toBe(true);
  });
  it("the notices above Save are listed too, so Deploy never fails on them", () => {
    const items = run({ protectedCount: 1, bundledCount: 2 });
    expect(items.map((i) => i.id)).toEqual(["protected_criteria", "bundled_dealbreaker"]);
    expect(saveBlockers(items)).toHaveLength(2);
    // Fixable in the checklist although they have no step.
    expect(readinessLines(items).every((l) => l.fixable)).toBe(true);
  });
  it("shortens a long question for its checklist line", () => {
    expect(shortQuestion("Which backend language have you used most in production?")).toBe(
      "Which backend language have you used…",
    );
    expect(shortQuestion("Postgres?")).toBe("Postgres?");
  });
  it("the panel summary follows the same count", () => {
    expect(blockingSummary(0, true)).toMatch(/^Ready to submit/);
    expect(blockingSummary(2, true)).toMatch(/^2 required answers still missing/);
  });
  it("live roles read 'to keep sourcing'", () => {
    expect(deployBarLine(0, { live: true })).toBe("Nothing is missing");
    expect(deployBarLine(1, { live: true })).toBe("1 thing to add to keep sourcing");
  });
});

describe("Spec 3 · the footer bar", () => {
  const render = (props: Partial<Parameters<typeof EditorDeployBar>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(EditorDeployBar, {
        line: "2 things before you deploy",
        blocked: true,
        onFixFirst: () => {},
        save: { label: "Save", onClick: () => {} },
        deploy: { label: "Deploy sourcing agents", onClick: () => {}, disabled: true },
        ...props,
      }),
    );
  it("left: the line (a Fix); right: Save then Deploy, Deploy disabled while blocked", () => {
    const html = render();
    expect(html).toContain("2 things before you deploy");
    expect(html).toContain('class="mc-deploy-bar"');
    expect(html.indexOf("Save")).toBeLessThan(html.indexOf("Deploy sourcing agents"));
    expect(html).toMatch(/data-testid="deploy-role"[^>]*disabled=""|disabled=""[^>]*data-testid="deploy-role"/);
    expect(html).toContain(">Fix<");
  });
  it("ready: no Fix, Deploy enabled; past Deploy: Save only", () => {
    const ready = render({ line: "Ready to deploy", blocked: false, onFixFirst: undefined, deploy: { label: "Deploy", onClick: () => {} } });
    expect(ready).not.toContain(">Fix<");
    expect(ready).not.toMatch(/data-testid="deploy-role"[^>]*disabled/);
    expect(render({ deploy: undefined })).not.toContain("deploy-role");
  });
});

describe("Spec 3 · Fix scrolls the field to 96px from the top", () => {
  it("computes the target scroll position, clamped to the scroll area", () => {
    expect(FIX_TOP_OFFSET).toBe(96);
    expect(fixScrollTarget({ fieldTop: 600, containerTop: 0, scrollTop: 100, maxScroll: 5000 })).toBe(604);
    expect(fixScrollTarget({ fieldTop: 50, containerTop: 0, scrollTop: 0, maxScroll: 5000 })).toBe(0);
    expect(fixScrollTarget({ fieldTop: 900, containerTop: 64, scrollTop: 200, maxScroll: 500 })).toBe(500);
  });
  it("eases out and ends at 1", () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});

describe("#15 · must-have picker and the device time label", () => {
  it("lists the role's must-haves, keeping an old link that is no longer on the list", () => {
    expect(mustHaveChoices(["Python", "python", " Postgres "], "")).toEqual(["Python", "Postgres"]);
    expect(mustHaveChoices(["Python"], "Kafka")).toEqual(["Python", "Kafka"]);
  });
  it("'Changes kept on this device' is always in one zone and one format", () => {
    const t = Date.UTC(2026, 11, 18, 18, 1);
    expect(formatOnThisDevice(t, "America/Sao_Paulo")).toBe("18 Dec 2026, 15:01 GMT-3");
    expect(formatOnThisDevice(t, "America/Sao_Paulo")).toBe(formatOnThisDevice(t, "America/Sao_Paulo"));
  });
});

import { InlineSummaryRows } from "@/components/positions/role-inline-edit";

describe("Summary rows", () => {
  it("show the office days and top-align every label (must-haves label sat on the last line)", () => {
    const html = renderToStaticMarkup(
      createElement(InlineSummaryRows, {
        rows: ["work_model", "must_have_skills"],
        values: toInlineValues({
          work_model: "hybrid",
          onsite_days: 3,
          location: "Lisbon",
          must_have_skills: ["Five years of Python", "PostgreSQL in production", "REST APIs"],
        }),
      }),
    );
    expect(html).toContain("Hybrid · 3 days in Lisbon");
    expect(html).not.toContain("items-baseline");
    expect(html.match(/flex flex-wrap items-start/g)?.length).toBe(2);
  });
});
