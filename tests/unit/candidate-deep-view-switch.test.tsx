import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

import {
  SectionPanel,
  SectionTabs,
  SectionsRoot,
  SECTION_ORDER,
  TAB_OF_PANEL,
  tabFromHash,
} from "@/components/client/mission/candidate-sections";
import { buildInterviewPlan } from "@/components/client/mission/interview-plan";
import { neighbours } from "@/components/client/mission/candidate-prev-next";

const FILE = "src/routes/_authenticated/client.candidates.$id.tsx";
const src = readFileSync(FILE, "utf8");
const TABS = ["summary", "facts", "score", "evidence", "confirm", "profile", "interview"];

describe("Screen 9 · candidate deep view: seven tabs grouped into five, nothing removed", () => {
  it("switch off renders today's Tabs; switch on the section stand-ins", () => {
    expect(src).toMatch(/const Root = experienceV2 \? SectionsRoot : Tabs;/);
    expect(src).toMatch(/const Panel = experienceV2 \? SectionPanel : TabsContent;/);
    // Every tab still has its trigger (switch off) and its panel (both).
    for (const t of TABS) {
      expect(src, t).toContain(`<TabsTrigger value="${t}">`);
      expect(src, t).toMatch(new RegExp(`<Panel\\s+value="${t}"`));
    }
    expect(src).not.toMatch(/<TabsContent\b/);
    expect(src).toMatch(/\{experienceV2 \? \(\s*<SectionTabs values=\{sectionValues\} active=\{activeTab\} onSelect=\{setActiveTab\} \/>\s*\) : \(\s*<div className="relative">/);
  });

  it("sections show the same set the tabs show, with the same gates", () => {
    const list = src.slice(src.indexOf("const sectionValues = ["), src.indexOf("];", src.indexOf("const sectionValues = [")));
    expect(list).toMatch(/assessmentVisible \? \["score", "evidence"\]/);
    expect(list).toMatch(/assessmentVisible && candidate\.stage !== "hired" \? \["confirm"\]/);
    for (const t of TABS) expect(list).toContain(`"${t}"`);
  });

  it("five tabs; only the open tab's panels render; Overview by default", () => {
    const render = (value?: string) =>
      renderToStaticMarkup(
        createElement(SectionsRoot, { id: "sec-profile", value }, [
          createElement(SectionTabs, {
            key: "t",
            values: ["summary", "facts", "score", "evidence", "confirm", "profile", "interview"],
            active: value ?? "summary",
            onSelect: () => {},
          }),
          createElement(SectionPanel, { key: "a", value: "summary" }, "SUMMARY"),
          createElement(SectionPanel, { key: "s", value: "score", id: "sec-score" }, "SCORE"),
          createElement(SectionPanel, { key: "c", value: "confirm" }, "CONFIRM"),
          createElement(SectionPanel, { key: "i", value: "interview" }, "INTERVIEW"),
        ]),
      );
    const html = render();
    for (const label of ["Overview", "Evidence", "Interview", "Profile", "Pay and availability"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(html.match(/role="tab"/g)?.length).toBe(5);
    expect(html).toMatch(/aria-selected="true"[^>]*>Overview</);
    expect(html).toContain("SUMMARY");
    expect(html).toContain('id="sec-score"');
    expect(html).not.toContain("INTERVIEW");
    const iv = render("interview");
    expect(iv).toContain("INTERVIEW");
    expect(iv).toContain("CONFIRM");
    expect(iv).not.toContain("SUMMARY");
    expect(TAB_OF_PANEL.score).toBe("overview");
    expect(SECTION_ORDER.summary).toBeLessThan(SECTION_ORDER.score);
    expect(tabFromHash("#tab-interview")).toBe("interview");
    expect(tabFromHash("#tab-nope")).toBeNull();
  });

  it("switch on: each gap appears once, with its question; no 'To check' or 'What holds it back' repeat", () => {
    expect(src).toMatch(/!experienceV2 && \(\s*<Panel value="confirm"/);
    expect(src).toMatch(/hideWatch=\{experienceV2\}/);
    expect(src).toMatch(/experienceV2 \? \(\s*<InterviewPlan/);
    const q = (id: string, label: string) =>
      ({ id, requirement_label: label, question: `Q ${id}`, why: "w", followUp: null, group: "g", importance: "preferred", indicators: [] }) as never;
    const plan = buildInterviewPlan(
      [
        { id: "1", label: "Multi-tenant SaaS", status: "partial", sentence: "partly", tone: "warning" },
        { id: "2", label: null, status: null, sentence: "note", tone: "neutral" },
      ],
      [q("a", "multi-tenant saas"), q("b", "Postgres")],
    );
    expect(plan.gaps[0].questions.map((x) => (x as { id: string }).id)).toEqual(["a"]);
    expect(plan.gaps[1].questions).toEqual([]);
    expect(plan.more.map((x) => (x as { id: string }).id)).toEqual(["b"]);
  });

  it("no video: the overview is titled 'Why'", () => {
    expect(src).toMatch(/title: candidate\.intro_video \? "Video and why" : "Why"/);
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
