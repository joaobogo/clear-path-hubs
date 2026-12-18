/**
 * New role (QA 18 Dec): the test-record rule before the read (account 2),
 * one readiness state (1a), a read that never hangs (1a), a locked action row
 * (5), and a message for every failure.
 */
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_TITLE_MESSAGE, newRoleTitleProblem } from "@/lib/positions/new-role-title-guard";
import { newRoleFailure } from "@/lib/positions/new-role-error";
import { briefHintLine } from "@/lib/positions/brief-hint";
import {
  JD_READING_SLOW_LINE,
  JD_READING_SLOW_MS,
  jdReadingFraction,
  jdReadingStatusAt,
} from "@/lib/client/jd-reading-lines";
import { JD_INTERACTIVE_TIMEOUT_MS, requestJdParse } from "@/lib/jd-parse-client";

const src = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("test-record titles are caught before the read (account 2)", () => {
  const live = { testTitlesAllowed: false };
  it("flags the titles the server refuses", () => {
    expect(newRoleTitleProblem("TEST - Operations Coordinator", live)).toBe(TEST_TITLE_MESSAGE);
    expect(newRoleTitleProblem("QA Operations Coordinator", live)).toBe(TEST_TITLE_MESSAGE);
  });
  it("leaves real titles alone, including ones that only contain the letters", () => {
    expect(newRoleTitleProblem("Operations Coordinator", live)).toBeNull();
    expect(newRoleTitleProblem("Latest Tech Lead", live)).toBeNull();
    expect(newRoleTitleProblem("", live)).toBeNull();
  });
  it("says nothing for a QA-safe workspace or an internal tester, or while unknown", () => {
    expect(newRoleTitleProblem("TEST - Designer", { testTitlesAllowed: true })).toBeNull();
    expect(newRoleTitleProblem("TEST - Designer", undefined)).toBeNull();
  });
  it("the page checks the typed title and the read title, and the server guard stays", () => {
    const page = src("src/routes/_authenticated/client.positions.new.tsx");
    expect(page).toContain("newRoleTitleProblem(title, ruleQuery.data)");
    expect(page).toContain("newRoleTitleProblem(finalTitle, ruleQuery.data)");
    // Checked before jd.read() is ever called.
    expect(page.indexOf("if (typedTitleProblem) {")).toBeLessThan(page.indexOf("await jd.read("));
    const fns = src("src/lib/client-positions.functions.ts");
    expect(fns).toContain("export const getNewRoleTitleRule");
    expect(fns).toMatch(/createWorkspacePosition[\s\S]*decideTestTitle\(\{ orgIsQaSafe, guard, tester \}\)/);
  });
});

describe("every failure says something, on the page (account 2, finding 5)", () => {
  it("puts a refused test title under Role title", () => {
    const f = newRoleFailure(
      new Error("This looks like a test record (TEST - Ops). It cannot be created in a live workspace."),
      "fallback",
    );
    expect(f).toEqual({ field: "title", message: TEST_TITLE_MESSAGE });
  });
  it("keeps a sentence written for people, hides raw database text behind a reference", () => {
    expect(newRoleFailure(new Error("Give the role a title"), "fallback")).toEqual({
      field: "form",
      message: "Give the role a title",
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const raw = newRoleFailure(
      new Error('duplicate key value violates unique constraint "positions_org_title_dept_open_uidx"'),
      "We couldn't create the role.",
    );
    spy.mockRestore();
    expect(raw.field).toBe("form");
    expect(raw.message).toMatch(/^We couldn't create the role\. Reference: /);
    expect(raw.message).not.toMatch(/constraint|positions_/);
  });
  it("the page shows errors inline, never as a toast over Cancel", () => {
    const page = src("src/routes/_authenticated/client.positions.new.tsx");
    expect(page).not.toContain("toastError(");
    expect(page).not.toContain("toast.error(");
    expect(page).toContain('role="alert"');
  });
});

describe("one readiness state (finding 1a)", () => {
  it("words missing answers as optional when nothing blocks submitting", () => {
    const line = briefHintLine(["Where the role is based", "Remote, hybrid or on-site"], { blockingCount: 0 });
    expect(line).not.toMatch(/incomplete/i);
    expect(line).toMatch(/^Optional: adding these would improve your shortlist: Where the role is based/);
  });
  it("keeps Brief incomplete only while something blocks submitting", () => {
    expect(briefHintLine(["Salary band"], { blockingCount: 2 })).toMatch(/^Brief incomplete/);
    expect(briefHintLine([], { blockingCount: 0 })).toBeNull();
  });
});

describe("the read never hangs (finding 1a)", () => {
  it("the status line moves on, then says the read is slow", () => {
    expect(jdReadingStatusAt(0)).toBe("Reading your job description…");
    expect(jdReadingStatusAt(JD_READING_SLOW_MS - 1)).not.toBe(JD_READING_SLOW_LINE);
    expect(jdReadingStatusAt(JD_READING_SLOW_MS)).toBe(JD_READING_SLOW_LINE);
  });
  it("the bar keeps moving and never claims done", () => {
    const a = jdReadingFraction(1000, JD_INTERACTIVE_TIMEOUT_MS);
    const b = jdReadingFraction(9000, JD_INTERACTIVE_TIMEOUT_MS);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(jdReadingFraction(60_000, JD_INTERACTIVE_TIMEOUT_MS)).toBe(0.95);
    expect(jdReadingFraction(Number.NaN, 0)).toBe(0);
  });
  it("gives up within 20 s and reports a timeout the page falls back from", async () => {
    expect(JD_INTERACTIVE_TIMEOUT_MS).toBeLessThanOrEqual(20_000);
    const never = (_: string, init: RequestInit) =>
      new Promise<Response>((_, reject) =>
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
      );
    const out = await requestJdParse(
      { roleTitle: "x", jobDescriptionText: "y".repeat(300) },
      { timeoutMs: 30, fetchImpl: never, useCache: false },
    );
    expect(out).toMatchObject({ kind: "failed", error: "timeout" });
  });
  it("the server's model call gives up before the page does", () => {
    const api = src("src/routes/api/public/jd-requirements.ts");
    const ms = Number(/const MODEL_TIMEOUT_MS = ([\d_]+);/.exec(api)![1]!.replace(/_/g, ""));
    expect(ms).toBeLessThan(JD_INTERACTIVE_TIMEOUT_MS - 2000);
  });
  it("the editor does not read the handed-over description a second time", () => {
    const wiz = src("src/components/positions/PositionEditWizard.tsx");
    expect(wiz).toContain("readJdText.current = handedOver;");
    expect(wiz).toContain("timeoutMs: JD_INTERACTIVE_TIMEOUT_MS");
  });
});

describe("the action row is locked (finding 5)", () => {
  const page = src("src/routes/_authenticated/client.positions.new.tsx");
  const rows = page.split('data-testid="new-role-actions"').slice(1);
  it("both looks: buttons never wrap, have fixed widths, and the status has reserved space", () => {
    expect(rows.length).toBe(2);
    for (const r of rows) {
      const row = r.slice(0, r.indexOf('data-testid="new-role-status"'));
      expect(row).toContain("flex-nowrap");
      expect(row).not.toContain("flex-wrap ");
      expect(row).toMatch(/className="w-24 shrink-0/);
      expect(row).toMatch(/sm:w-(60|64) sm:flex-none/);
      expect(r).toMatch(/data-testid="new-role-status"/);
    }
    expect(page).toMatch(/min-h-\[2\.75rem\][^"]*" data-testid="new-role-status"/);
  });
  it("the reading line sits below the buttons, not beside them, and carries no second orb", () => {
    const actions = rows[0]!;
    expect(actions.indexOf("Cancel")).toBeLessThan(actions.indexOf("<JdReadingProgress"));
    expect(src("src/components/client/mission/jd-reading-progress.tsx")).not.toContain("<RadarOrb");
  });
  it("Work arrangement uses the app's Select, not a native <select>", () => {
    const qs = src("src/components/positions/jd-quick-start.tsx");
    expect(qs).not.toMatch(/<select\b/);
    expect(qs).toContain("<SelectTrigger id=\"new-role-work\"");
  });
});
