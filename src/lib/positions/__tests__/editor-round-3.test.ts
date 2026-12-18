import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { isOutOfView, revealField } from "@/lib/positions/reveal-field";
import {
  answerTypeChoices,
  choicesIssue,
  cleanChoices,
  unmappedQuestionsLine,
} from "@/lib/positions/screening-editor";
import { joinDmy, splitIsoDate } from "@/lib/positions/dmy-date";
import { gapFocusField } from "@/lib/positions/gap-field";
import { choiceList } from "@/lib/positions/role-form";

const read = (f: string) => readFileSync(f, "utf8");

describe("editor rows never jump the page (test report 18 Dec)", () => {
  const el = (top: number, bottom: number) => ({
    focus: vi.fn(),
    getBoundingClientRect: () => ({ top, bottom }),
    scrollIntoView: vi.fn(),
  });
  it("focuses with preventScroll and does not scroll a visible field", () => {
    const e = el(300, 340);
    expect(revealField(e, 800)).toBe("focused");
    expect(e.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(e.scrollIntoView).not.toHaveBeenCalled();
  });
  it("moves the least amount only for a field out of sight", () => {
    const e = el(1200, 1240);
    expect(revealField(e, 800)).toBe("brought-into-view");
    expect(e.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
    expect(isOutOfView({ top: -50, bottom: -1 }, 800)).toBe(true);
    expect(isOutOfView({ top: -50, bottom: 10 }, 800)).toBe(false);
  });
  it("the editor files hold no centring scroll and no focus that scrolls", () => {
    for (const f of [
      "src/components/positions/PositionEditWizard.tsx",
      "src/components/positions/role-inline-edit.tsx",
    ]) {
      const src = read(f);
      expect(src, f).not.toMatch(/scrollIntoView\(/);
      expect(src, f).not.toMatch(/\.focus\(\)/);
    }
  });
  it("the in-place rows use the shared Select, not native selects", () => {
    expect(read("src/components/positions/role-inline-edit.tsx")).not.toMatch(/<select\b/);
  });
});

describe("screening editor wording and answer types", () => {
  it("says needs for one question and need for several", () => {
    expect(unmappedQuestionsLine(1)).toMatch(/^1 question still needs a must-have and a reason\./);
    expect(unmappedQuestionsLine(3)).toMatch(/^3 questions still need a must-have and a reason\./);
    expect(unmappedQuestionsLine(0)).toBe("");
  });
  it("offers Yes / No, Number, Pick one and Short answer, never a stored code", () => {
    const labels = answerTypeChoices("text").map((c) => c.label);
    expect(labels).toEqual(["Yes / No", "Number", "Pick one", "Short answer"]);
    expect(labels.join(" ")).not.toMatch(/boolean|single_choice/);
    // A question saved with another type keeps it, in words.
    expect(answerTypeChoices("long_text").map((c) => c.label)).toContain("Long answer");
  });
  it("a Pick one question needs two choices", () => {
    expect(choicesIssue({ answer_type: "single_choice", options: ["Yes"] })).toMatch(/two choices/);
    expect(choicesIssue({ answer_type: "single_choice", options: ["Office", "Remote"] })).toBeNull();
    expect(choicesIssue({ answer_type: "text", options: [] })).toBeNull();
    expect(cleanChoices([" A ", "a", "", "B"])).toEqual(["A", "B"]);
  });
  it("stored choices load as their labels", () => {
    expect(choiceList([{ label: "Office", value: "office" }, "Remote", null])).toEqual(["Office", "Remote"]);
  });
  it("placeholders are short enough not to be cut off", () => {
    const wiz = read("src/components/positions/PositionEditWizard.tsx");
    expect(wiz).not.toContain('placeholder="e.g. 5+ years Postgres"');
    expect(wiz).not.toContain("Confirms the depth this role needs on day one.");
  });
});

describe("day-month-year dates", () => {
  it("splits and joins YYYY-MM-DD", () => {
    expect(splitIsoDate("2027-03-09")).toEqual({ day: "09", month: "03", year: "2027" });
    expect(joinDmy({ day: "9", month: "3", year: "2027" })).toBe("2027-03-09");
    expect(joinDmy({ day: "", month: "", year: "" })).toBe("");
    expect(joinDmy({ day: "31", month: "2", year: "2027" })).toBeNull();
    expect(joinDmy({ day: "1", month: "2", year: "27" })).toBeNull();
  });
});

describe("checklist Fix goes to the field", () => {
  it("maps items to the editor's fields", () => {
    expect(gapFocusField("title")).toBe("title");
    expect(gapFocusField("must_haves")).toBe("must_have_skills");
    expect(
      gapFocusField("screening_mapping", [
        { must_have: "Figma", why_asked: "Daily tool" },
        { must_have: "Lisbon", why_asked: "" },
      ]),
    ).toBe("screening-why-1");
    expect(gapFocusField("screening_mapping", [{ must_have: "", why_asked: "" }])).toBe("screening-must-have-0");
    expect(gapFocusField("owner")).toBeNull();
  });
});
