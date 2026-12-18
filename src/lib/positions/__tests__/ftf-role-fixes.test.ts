import { describe, expect, it } from "vitest";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { blueprintHasContent, hasJobDescription } from "@/lib/positions/blueprint-review";
import { roleDetailsReassurance } from "@/lib/client/role-details-copy";
import { awaitingBlueprintConfirm } from "@/components/client/mission/confirm-blueprint-card";

describe("lifecycleFailureMessage (A0 / F-28)", () => {
  it("keeps a sentence the server wrote for the reader", () => {
    const msg = "Deleting drafts isn't available for workspaces yet. Archive the role instead: it moves to Closed and you can restore it.";
    expect(lifecycleFailureMessage(new Error(msg), "delete", "REF1")).toBe(msg);
  });
  it("replaces policy errors with a plain line and the reference", () => {
    const e = new Error('new row violates row-level security policy for table "positions"');
    expect(lifecycleFailureMessage(e, "archive", "ABC123")).toBe(
      "We couldn't archive this role. Try again, or contact us with reference ABC123.",
    );
  });
  it("never blames workspace access", () => {
    const out = lifecycleFailureMessage(new Error("forbidden"), "delete", "X");
    expect(out).toBe("We couldn't delete this role. Try again, or contact us with reference X.");
    expect(out).not.toMatch(/workspace access/i);
  });
  it("handles non-Error values", () => {
    expect(lifecycleFailureMessage(null, "archive", "R")).toMatch(/^We couldn't archive this role/);
  });
});

describe("blueprintHasContent / hasJobDescription (A1 / F-35, B8 / F-27)", () => {
  it("is false for empty blueprints", () => {
    expect(blueprintHasContent(null)).toBe(false);
    expect(blueprintHasContent({})).toBe(false);
    expect(blueprintHasContent({ role: { summary: "  " }, must_have_skills: [] })).toBe(false);
  });
  it("is true when any section has content", () => {
    expect(blueprintHasContent({ role: { summary: "Senior accountant" } })).toBe(true);
    expect(blueprintHasContent({ must_have_skills: ["IFRS"] })).toBe(true);
    expect(blueprintHasContent({ screening_questions: [{ question: "?" }] })).toBe(true);
  });
  it("treats unknown description as present", () => {
    expect(hasJobDescription({ id: "x" })).toBe(true);
  });
  it("detects a draft with no JD", () => {
    expect(hasJobDescription({ description: "", jd_file_name: null, jd_source: "none" })).toBe(false);
    expect(hasJobDescription({ description: "<p> </p>" })).toBe(false);
  });
  it("detects a JD from text, file or source", () => {
    expect(hasJobDescription({ description: "<p>We need…</p>" })).toBe(true);
    expect(hasJobDescription({ description: "", jd_file_name: "jd.pdf" })).toBe(true);
    expect(hasJobDescription({ description: "", jd_source: "paste" })).toBe(true);
  });
});

describe("awaitingBlueprintConfirm never offers Confirm for an empty blueprint (F-35)", () => {
  const base = { status: "submitted", blueprint_status: "ready", blueprint_confirmed_at: null, approved_at: null };
  it("false when blueprint is present but empty", () => {
    expect(awaitingBlueprintConfirm({ ...base, blueprint: {} })).toBe(false);
    expect(awaitingBlueprintConfirm({ ...base, blueprint: null })).toBe(false);
  });
  it("true when blueprint has content", () => {
    expect(awaitingBlueprintConfirm({ ...base, blueprint: { role: { summary: "x" } } })).toBe(true);
  });
});

describe("roleDetailsReassurance follows status (B5 / F-17)", () => {
  it("never says sourcing is moving for a draft, even with other live roles", () => {
    const out = roleDetailsReassurance([{ status: "draft" }], true);
    expect(out).not.toMatch(/already moving/);
    expect(out).toMatch(/isn't deployed yet/);
  });
  it("plural drafts", () => {
    expect(roleDetailsReassurance([{ status: "draft" }, { status: "draft" }], false)).toMatch(/These roles are drafts/);
  });
  it("never calls a role under review a draft (QA Review 3)", () => {
    const review = roleDetailsReassurance([{ status: "submitted" }], false);
    expect(review).not.toMatch(/draft/i);
    expect(review).toMatch(/under review/);
    const mixed = roleDetailsReassurance([{ status: "draft" }, { status: "under_review" }], false);
    expect(mixed).not.toMatch(/drafts/);
    expect(mixed).toMatch(/None of these roles is live yet/);
  });
  it("says sourcing is moving only when every listed role is live", () => {
    expect(roleDetailsReassurance([{ status: "active" }], true)).toMatch(/already moving/);
    expect(roleDetailsReassurance([{ status: "active" }, { status: "draft" }], true)).not.toMatch(/already moving/);
    expect(roleDetailsReassurance([{ status: "active" }], false)).not.toMatch(/already moving/);
    expect(roleDetailsReassurance([{ status: "paused" }], true)).not.toMatch(/already moving/);
  });
});

import { isPreparingOnRolePage } from "@/lib/client/radar-scan";

describe("radar does not 'analyse' a draft with no JD (F-27)", () => {
  it("false when the description is loaded and empty", () => {
    expect(isPreparingOnRolePage({ status: "draft", blueprint_status: "analyzing_jd", description: "" })).toBe(false);
  });
  it("true when a JD is present", () => {
    expect(isPreparingOnRolePage({ status: "draft", blueprint_status: "analyzing_jd", description: "JD" })).toBe(true);
  });
});
