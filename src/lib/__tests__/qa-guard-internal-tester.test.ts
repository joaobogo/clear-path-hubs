import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { decideTestTitle, isInternalTester, qaGuardValues } from "@/lib/qa-guard";

const tester = { email: "test@flowgroupventures.com", verified: true };

describe("internal tester rule", () => {
  it("allows only a confirmed address on the company domain", () => {
    expect(isInternalTester(tester)).toBe(true);
    expect(isInternalTester({ email: " Jane@FlowGroupVentures.com ", verified: true })).toBe(true);
    expect(isInternalTester({ ...tester, verified: false })).toBe(false);
    expect(isInternalTester({ email: "jane@acme.com", verified: true })).toBe(false);
    expect(isInternalTester({ email: "jane@flowgroupventures.com.evil.io", verified: true })).toBe(
      false,
    );
    expect(isInternalTester({ email: "jane@notflowgroupventures.com", verified: true })).toBe(
      false,
    );
    expect(isInternalTester({ email: "jane@sub.flowgroupventures.com", verified: true })).toBe(
      false,
    );
    expect(isInternalTester({ email: null, verified: true })).toBe(false);
    expect(isInternalTester({ email: "@flowgroupventures.com", verified: true })).toBe(false);
  });
});

describe("decideTestTitle", () => {
  const dirty = qaGuardValues(["TEST - Controller"]);

  it("the guard still trips on a TEST title", () => {
    expect(dirty.ok).toBe(false);
    expect(dirty.reason).toMatch(/cannot be created in a live workspace/);
  });

  it("creates ordinary titles as real roles, without asking who the caller is", () => {
    expect(
      decideTestTitle({ orgIsQaSafe: false, guard: qaGuardValues(["Controller"]), tester: null }),
    ).toEqual({ action: "create", isTestRecord: false });
  });

  it("keeps the existing QA-safe org behaviour", () => {
    expect(decideTestTitle({ orgIsQaSafe: true, guard: dirty, tester: null })).toEqual({
      action: "create",
      isTestRecord: false,
    });
  });

  it("creates a TEST title as a test record for a confirmed internal tester", () => {
    expect(decideTestTitle({ orgIsQaSafe: false, guard: dirty, tester })).toEqual({
      action: "create",
      isTestRecord: true,
    });
  });

  it("refuses everyone else with the guard's reason", () => {
    for (const t of [
      null,
      { email: "jane@acme.com", verified: true },
      { email: "test@flowgroupventures.com", verified: false },
    ]) {
      const d = decideTestTitle({ orgIsQaSafe: false, guard: dirty, tester: t });
      expect(d.action).toBe("refuse");
      if (d.action === "refuse") expect(d.reason).toBe(dirty.reason);
    }
  });
});

describe("in-app role creation wiring", () => {
  const src = readFileSync("src/lib/client-positions.functions.ts", "utf8");
  const body = src.slice(src.indexOf("export const createWorkspacePosition"));

  it("reads the tester from the auth record, not the token", () => {
    expect(body).toMatch(/auth\.admin\.getUserById\(context\.userId\)/);
    expect(body).toMatch(/email_confirmed_at/);
    expect(body).not.toMatch(/claims\.email/);
  });

  it("flags the row is_test_record only on the tester path", () => {
    expect(body).toMatch(/decision\.isTestRecord \? \{ is_test_record: true \} : \{\}/);
  });
});

describe("the public board hides test records", () => {
  it("filters is_test_record on the list and the detail read", () => {
    const jobs = readFileSync("src/lib/jobs.functions.ts", "utf8");
    const matches = jobs.match(/is_test_record\.is\.null,is_test_record\.eq\.false/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});
