/**
 * Wave 5 verify fixes (live re-test 24 Dec 2026): layout that holds its
 * loaded shape while data arrives, Escape on the Radar replay, tap areas and
 * the page h1 on the no-access card.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { latchSkeletonCount } from "../first-build";
import { replayClosesOnKey } from "../radar-replay";
import { StatusTabs } from "@/components/client/position-list/toolbar";
import { PermissionDenied } from "@/components/client/states";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = read("src/styles/mission-control.css");
const block = css.slice(css.indexOf("/* wave 5 verify fixes"));

describe("Overview role skeleton keeps its columns", () => {
  it("latches the first count while the skeleton shows", () => {
    let kept = latchSkeletonCount(null, 3, true);
    expect(kept).toBe(3);
    // The Roles list lands and says two: the columns stay at three.
    kept = latchSkeletonCount(kept, 2, true);
    expect(kept).toBe(3);
  });
  it("lets go once the real cards show, and never latches zero", () => {
    expect(latchSkeletonCount(3, 2, false)).toBeNull();
    expect(latchSkeletonCount(null, 0, true)).toBeNull();
    expect(latchSkeletonCount(null, 0, true) ?? 2).toBe(2);
  });
  it("is what the Overview uses for the skeleton grid", () => {
    const home = read("src/components/client/mission/mission-control-home.tsx");
    expect(home).toContain("roleGridClass(skeletonCols)");
    expect(home).toContain("latchSkeletonCount(");
  });
});

describe("Radar replay closes on Escape", () => {
  it("closes on Escape only when nothing else has the key", () => {
    expect(replayClosesOnKey({ key: "Escape" }, false)).toBe(true);
    expect(replayClosesOnKey({ key: "Esc" }, false)).toBe(true);
    expect(replayClosesOnKey({ key: "Enter" }, false)).toBe(false);
    expect(replayClosesOnKey({ key: "Escape", defaultPrevented: true }, false)).toBe(false);
    // A dialog, menu or popover above the page closes first.
    expect(replayClosesOnKey({ key: "Escape" }, true)).toBe(false);
  });
});

describe("Roles page holds its loaded shape", () => {
  it("tabs keep their loaded width before the counts are in", () => {
    const loading = renderToStaticMarkup(createElement(StatusTabs, { status: "all", setSearch: () => {} }));
    expect(loading).toContain('class="invisible ml-1.5 text-xs" aria-hidden="true">(0)</span>');
    const loaded = renderToStaticMarkup(
      createElement(StatusTabs, { status: "all", setSearch: () => {}, counts: { all: 2 } }),
    );
    expect(loaded).toContain("(2)");
    expect(loaded).not.toContain("invisible");
  });
  it("tabs are one sideways-scrolling row and the phone Radar line reserves its height", () => {
    expect(block).toMatch(/\[data-mc-surface="roles"\] \[data-status-tabs\] \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto/);
    expect(block).toMatch(/\[data-roles-radar-line\] \.mc-radar-line > p \{[^}]*min-height: 5rem/);
  });
  it("the header figures keep two lines and their own row on a phone (switch on)", () => {
    const page = read("src/routes/_authenticated/client.positions.index.tsx");
    expect(page).toContain("min-h-8 basis-full text-left text-xs text-muted-foreground sm:basis-auto sm:text-right");
  });
});

describe("Tap areas and labels", () => {
  it("every rule in the block is scoped to .tf-mc", () => {
    const selectors = block
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("}")
      .map((r) => r.split("{")[0].trim())
      .filter((s) => s && !s.startsWith("@"));
    expect(selectors.length).toBeGreaterThan(5);
    for (const s of selectors) for (const part of s.split(",")) expect(part.trim().startsWith(".tf-mc")).toBe(true);
  });
  it("Replay's hit area is 44px (inside a 1px border) and the small links get one", () => {
    expect(block).toContain(".tf-mc .mc-replay-btn::after { inset: -7px -2px; }");
    expect(block).toContain('.tf-mc [data-testid="recheck-explanation"] > button::after');
    expect(block).toContain(".tf-mc [data-points-tip]::after");
    expect(block).toMatch(/\[data-waiting-strip\] \.mc-btn \{ white-space: nowrap; \}/);
  });
  it("the score table's points buttons are named", () => {
    const src = read("src/components/client/candidate-detail/score-breakdown.tsx");
    expect(src).toContain("aria-label={`${k.label}: ");
    expect(src).toContain('data-points-tip=""');
  });
});

describe("No-access page has an h1", () => {
  it("renders its title as the page h1 when asked, h3 otherwise", () => {
    const page = renderToStaticMarkup(createElement(PermissionDenied, { headingLevel: 1, action: { label: "Back", to: "/client" } }));
    expect(page).toMatch(/<h1 class="mt-4 font-medium text-foreground text-lg">You don(’|'|&#x27;)t have access to this yet<\/h1>/);
    const inPanel = renderToStaticMarkup(createElement(PermissionDenied, { action: { label: "Back", to: "/client" } }));
    expect(inPanel).toContain("<h3");
    expect(inPanel).not.toContain("<h1");
    expect(read("src/routes/_authenticated/client.tsx")).toContain("headingLevel={1}");
  });
});
