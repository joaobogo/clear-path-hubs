import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

import { SectionChips, SectionPanel, SectionsRoot, SECTION_ORDER } from "@/components/client/mission/candidate-sections";
import { neighbours } from "@/components/client/mission/candidate-prev-next";

const FILE = "src/routes/_authenticated/client.candidates.$id.tsx";
const src = readFileSync(FILE, "utf8");
const TABS = ["summary", "facts", "score", "evidence", "confirm", "profile", "interview"];

describe("Screen 9 · candidate deep view: today's tabs become sections, nothing removed", () => {
  it("switch off renders today's Tabs; switch on the section stand-ins", () => {
    expect(src).toMatch(/const Root = experienceV2 \? SectionsRoot : Tabs;/);
    expect(src).toMatch(/const Panel = experienceV2 \? SectionPanel : TabsContent;/);
    // Every tab still has its trigger (switch off) and its panel (both).
    for (const t of TABS) {
      expect(src, t).toContain(`<TabsTrigger value="${t}">`);
      expect(src, t).toMatch(new RegExp(`<Panel value="${t}"`));
    }
    expect(src).not.toMatch(/<TabsContent\b/);
    expect(src).toMatch(/\{experienceV2 \? \(\s*<SectionChips values=\{sectionValues\} \/>\s*\) : \(\s*<div className="relative">/);
  });

  it("sections show the same set the tabs show, with the same gates", () => {
    const list = src.slice(src.indexOf("const sectionValues = ["), src.indexOf("];", src.indexOf("const sectionValues = [")));
    expect(list).toMatch(/assessmentVisible \? \["score", "evidence"\]/);
    expect(list).toMatch(/assessmentVisible && candidate\.stage !== "hired" \? \["confirm"\]/);
    for (const t of TABS) expect(list).toContain(`"${t}"`);
  });

  it("a section is titled, ordered as the spec lists them, and keeps the tab's id", () => {
    const html = renderToStaticMarkup(
      createElement(SectionsRoot, { id: "sec-profile" }, [
        createElement(SectionChips, { key: "c", values: ["facts", "summary", "score"] }),
        createElement(SectionPanel, { key: "s", value: "score", id: "sec-score", className: "mt-4" }, "SCORE"),
      ]),
    );
    expect(html).toContain('id="sec-score"');
    expect(html).toContain(">Score</h2>");
    expect(html).toContain("SCORE");
    expect(html.indexOf("Video and why")).toBeLessThan(html.indexOf("Pay and availability"));
    expect(html).toContain('href="#cand-score"');
    expect(SECTION_ORDER.summary).toBeLessThan(SECTION_ORDER.score);
    expect(SECTION_ORDER.interview).toBeLessThan(SECTION_ORDER.facts);
  });

  it("prev / next follow the role page's score order", () => {
    const row = (id: string, score: number) => ({ match_id: id, score, candidate: { display_name: id } }) as never;
    const n = neighbours([row("a", 70), row("b", 90), row("c", 80)], "c");
    expect(n?.index).toBe(1);
    expect((n?.prev as { match_id: string }).match_id).toBe("b");
    expect((n?.next as { match_id: string }).match_id).toBe("a");
    expect(neighbours([row("a", 1)], "zzz")).toBeNull();
  });

  it("prev / next only with the switch on", () => {
    expect(src).toMatch(/\{experienceV2 && orgId && candidate\.position\?\.id \? \(\s*<CandidatePrevNext/);
  });
});
