/**
 * Wave 5 live QA (taasflow.com at 390 / 768 / 1024, 24 Dec 2026): the
 * candidate tabs on one row, the role editor's bar, the shell's tablet
 * drawer, phone tap targets and the 13px floor.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { deployBarLine, deployBarShown } from "@/lib/positions/deploy-readiness";
import { EditorDeployBar } from "../editor-deploy-bar";
import { ReadinessChecklist, readinessNote } from "../readiness-checklist";
import { BRIEF_COMPLETE_SUMMARY, READY_TO_SUBMIT_SUMMARY } from "@/lib/requisition-schema";

const src = (p: string) => readFileSync(p, "utf8");
const css = src("src/styles/mission-control.css");
const block = css.slice(css.indexOf("/* wave 5 live · phone & tablet"));

describe("1 · candidate profile tabs", () => {
  it("one row that scrolls sideways, painted edge to edge, at every width", () => {
    expect(block.length).toBeGreaterThan(100);
    expect(block).toMatch(/\[data-candidate-sections\] > \[role="tablist"\] \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/);
    expect(block).toMatch(/box-shadow: 0 0 0 100vmax var\(--mc-bg\)/);
    // The block comes after the old phone rule that wrapped the tabs.
    expect(css.indexOf("/* wave 5 live · phone & tablet")).toBeGreaterThan(
      css.indexOf('.tf-mc [data-candidate-sections] > [role="tablist"] { flex-wrap: wrap;'),
    );
  });
  it("every selector in the block starts with .tf-mc", () => {
    const selectors = block
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@media[^{]+\{/g, "")
      .split("}")
      .map((r) => r.split("{")[0].trim())
      .filter(Boolean);
    // Split on commas outside :is(...).
    const top = (sel: string) => {
      const out: string[] = [];
      let depth = 0;
      let cur = "";
      for (const ch of sel) {
        if (ch === "(") depth++;
        if (ch === ")") depth--;
        if (ch === "," && depth === 0) {
          out.push(cur);
          cur = "";
        } else cur += ch;
      }
      return [...out, cur];
    };
    for (const sel of selectors) for (const one of top(sel)) expect(one.trim()).toMatch(/^\.tf-mc/);
  });
});

describe("2 · role editor bar", () => {
  it("is fixed full width to the bottom of the screen below 1024px, the page keeps room", () => {
    expect(block).toMatch(/@media \(max-width: 1023\.98px\) \{\s*\.tf-mc \.mc-deploy-bar \{\s*position: fixed;\s*left: 0;\s*right: 0;\s*bottom: 0;/);
    expect(block).toContain("env(safe-area-inset-bottom");
    expect(block).toMatch(/:has\(\.mc-deploy-bar\) #workspace-main > div \{\s*padding-bottom/);
  });
  it("hides when there is nothing to fix, save or deploy", () => {
    expect(deployBarShown({ count: 0, canDeploy: false, dirty: false })).toBe(false);
    expect(deployBarShown({ count: 0, canDeploy: false, dirty: true })).toBe(true);
    expect(deployBarShown({ count: 0, canDeploy: false, dirty: false, busy: true })).toBe(true);
    expect(deployBarShown({ count: 0, canDeploy: false, dirty: false, note: "Fix this" })).toBe(true);
    expect(deployBarShown({ count: 1, canDeploy: false, dirty: false })).toBe(true);
    expect(deployBarShown({ count: 0, canDeploy: true, dirty: false })).toBe(true);
  });
  it("a live role with changes says so; Save alone is the primary button", () => {
    expect(deployBarLine(0, { live: true, dirty: true })).toBe("Unsaved changes");
    expect(deployBarLine(0, { live: true })).toBe("Nothing is missing");
    const html = renderToStaticMarkup(
      createElement(EditorDeployBar, {
        line: "Unsaved changes",
        blocked: false,
        save: { label: "Save", onClick: () => {} },
      }),
    );
    expect(html).toMatch(/mc-btn--primary[^>]*data-testid="save-role"|data-testid="save-role"[^>]*mc-btn--primary/);
  });
  it("the editor shows the bar only when deployBarShown says so", () => {
    const wizard = src("src/components/positions/PositionEditWizard.tsx");
    expect(wizard).toMatch(/quickEdit &&\s*deployBarShown\(/);
  });
  it("the checklist says “Nothing is missing” once", () => {
    expect(readinessNote("Nothing is missing.", BRIEF_COMPLETE_SUMMARY)).toBe(
      "You've answered everything we need to rank candidates.",
    );
    expect(readinessNote("Ready to deploy.", READY_TO_SUBMIT_SUMMARY)).toBe(
      "You've answered everything we need to rank candidates.",
    );
    expect(readinessNote("Ready to deploy.", "Ready to submit.")).toBe("Ready to submit.");
    expect(readinessNote("Nothing is missing.", "Nothing is missing.")).toBe("");
    expect(readinessNote("Before you deploy", "Something else.")).toBe("Something else.");
    const html = renderToStaticMarkup(
      createElement(ReadinessChecklist, { blocking: [], summary: BRIEF_COMPLETE_SUMMARY, live: true }),
    );
    expect(html.match(/Nothing is missing/g)).toHaveLength(1);
  });
});

describe("3 · tablet shell", () => {
  const shell = src("src/components/workspace/workspace-shell.tsx");
  it("the sidebar shows from 1024px; below it the menu button opens the drawer", () => {
    expect(shell).toContain("hidden h-dvh shrink-0 lg:block");
    expect(shell).toContain('className="fixed inset-0 z-50 lg:hidden"');
    expect(shell).toMatch(/hover:bg-muted lg:hidden"\s*aria-label="Open navigation"/);
    expect(shell).not.toMatch(/md:block|"fixed inset-0 z-50 md:hidden"/);
    expect(shell).toContain('matchMedia?.("(min-width: 1024px)")');
  });
  it("the loader frame and the page back link follow the same breakpoint", () => {
    expect(src("src/styles/app-frame.css")).toMatch(/@media \(min-width: 1024px\) \{\s*\.taas-frame__side \{ display: flex;/);
    expect(src("src/styles/client-mobile.css")).toMatch(
      /@media \(max-width: 1023\.98px\) \{\s*\[data-workspace-role\]:has\(\[data-shell-back\]\)/,
    );
    expect(block).toMatch(/\(min-width: 768px\) and \(max-width: 1023\.98px\)[^{]*\{\s*\.tf-mc \.mc-compare-tray \{ left: 50%;/);
  });
});

describe("4 / 5 · tap targets and the 13px floor", () => {
  it("compare boxes, stage chips, section Edit links and contact links get 44px boxes", () => {
    expect(block).toMatch(/label\.mc-tap \{[^}]*min-width: 44px;[^}]*min-height: 44px;[^}]*margin: -12px;/);
    expect(block).toMatch(/\.mc-stage-chip \{ min-height: 44px; \}/);
    expect(block).toMatch(/a\[data-section-edit\] \{[^}]*min-height: 44px;/);
    expect(block).toMatch(/a\[href\^="mailto:"\], a\[href\^="tel:"\]\) \{[^}]*min-height: 44px;/);
    expect(src("src/components/positions/generated-blueprint-panel.tsx")).toContain("data-section-edit");
  });
  it("score badges, avatars, the demo bar and While-you-were-away chips read at 13px", () => {
    expect(block).toMatch(/\[data-candidate-row\], \[data-candidate-card\]\) :is\(\.text-xs, [^{]*\{ font-size: 13px; \}/);
    expect(block).toMatch(/\.mc-chip-person__avatar \{ font-size: 13px; \}/);
    expect(block).toMatch(/\[data-testid="demo-workspace-label"\] \{ font-size: 13px; \}/);
    expect(block).toMatch(/\[data-while-away\] \.mc-pill/);
  });
});
