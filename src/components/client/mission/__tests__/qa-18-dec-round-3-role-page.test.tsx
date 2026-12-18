/**
 * QA 18 Dec round 3 · role page (items 2, 3, 11/13, part F, board, share).
 */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { roleBriefStatus, sentenceCase } from "@/lib/client/role-brief-status";
import { arrangementInText, roleWorkArrangement, roleWorkArrangementLabel } from "@/lib/client/role-work-arrangement";
import { liveRoleFacts } from "@/lib/client/role-radar-header";
import { channelCountLine, launchSequenceModel, launchTimingLines, LIVE_EYEBROW } from "@/lib/client/launch-sequence";
import { buildMilestone } from "@/lib/client/role-story";
import { StageBar } from "../stage-bar";
import { ChannelRow } from "../channel-row";
import { LiveRoleRadarHeader } from "../role-radar-header";
import { MissionLaunchPanel } from "../launch-panel";
import { briefRowRuns, BRIEF_QUICK_ROWS, MUST_HAVE_SCORED_NOTE } from "../brief-quick-edit";
import { draftBriefKeyDetailsShown, generatedBriefShowsKeyRows } from "../role-brief-key-details";
import type { MissionLaunchModel } from "@/lib/client/mission-launch";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const src = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("item 2 · the brief's badge follows the real status", () => {
  it("never says In review or approved for a draft", () => {
    const d = roleBriefStatus({ status: "draft" });
    expect(d.label).toBe("Draft");
    expect(d.note).not.toMatch(/approved/i);
    expect(roleBriefStatus({ status: "submitted" }).label).toBe("In review");
    expect(roleBriefStatus({ status: "under_review" }).label).toBe("In review");
    expect(roleBriefStatus({ status: "approved" }).label).toBe("Approved");
    expect(roleBriefStatus({ status: "active" }).label).toBe("Live");
    expect(roleBriefStatus({ status: "archived" }).label).toBe("Archived");
    expect(roleBriefStatus({ status: "needs_clarification" }).key).toBe("needs_input");
  });

  it("the brief component reads it, not approved_at alone", () => {
    const brief = src("src/components/product/role-blueprint.tsx");
    expect(brief).toContain("roleBriefStatus(");
    expect(brief).not.toMatch(/>\s*Kept in sync with your approved brief\s*</);
    // No title-casing of values ("As Per Local Law").
    expect(brief).not.toMatch(/font-medium capitalize|muted-foreground capitalize/);
  });

  it("keeps sentence case as typed", () => {
    expect(sentenceCase("as per local law")).toBe("As per local law");
    expect(sentenceCase("As per local law")).toBe("As per local law");
    expect(sentenceCase("")).toBe("");
  });

  it("a draft's milestone is not 'We are finishing your role brief'", () => {
    const m = buildMilestone({ status: "draft", candidates: [], firstShortlistExpectedAt: null, openings: 1, hires: 0 });
    expect(m.headline).not.toMatch(/finishing your role brief/i);
    expect(m.headline).toMatch(/draft/i);
  });

  it("shows Key details on a draft, once, for someone who can edit", () => {
    const draft = { status: "draft", blueprint_status: "none" };
    expect(draftBriefKeyDetailsShown({ draftV2: true, canEdit: true, position: draft })).toBe(true);
    expect(draftBriefKeyDetailsShown({ draftV2: false, canEdit: true, position: draft })).toBe(false);
    expect(draftBriefKeyDetailsShown({ draftV2: true, canEdit: false, position: draft })).toBe(false);
    const awaiting = { status: "draft", blueprint_status: "ready", blueprint_confirmed_at: null, blueprint: { role: { title: "X", summary: "Y" }, must_haves: ["a"] } };
    if (generatedBriefShowsKeyRows(awaiting)) {
      expect(draftBriefKeyDetailsShown({ draftV2: true, canEdit: true, position: awaiting })).toBe(false);
    }
  });

  it("a zero-count dealbreakers column is neutral, not pink", () => {
    const brief = src("src/components/product/role-blueprint.tsx");
    expect(brief).toContain('tone === "nice" || items.length === 0');
  });
});

describe("item 3 · 'Candidates are scored against these.'", () => {
  it("sits right under the must-haves in the in-place rows", () => {
    const runs = briefRowRuns(BRIEF_QUICK_ROWS);
    expect(runs[0][runs[0].length - 1]).toBe("must_have_skills");
    expect(runs.flat()).toEqual([...BRIEF_QUICK_ROWS]);
    expect(briefRowRuns(["title"])).toEqual([["title"]]);
    expect(MUST_HAVE_SCORED_NOTE).toBe("Candidates are scored against these.");
  });

  it("and under the must-have column of the read-only brief", () => {
    expect(src("src/components/product/role-blueprint.tsx")).toContain("Candidates are scored against these.");
  });
});

describe("items 11/13 · live role overview", () => {
  it("reads the real work arrangement", () => {
    const desc = "Location: Lisbon, Portugal. Hybrid, 3 days a week in our Lisbon office.";
    expect(arrangementInText(desc)).toBe("hybrid");
    expect(roleWorkArrangementLabel({ work_model: "remote", description: desc })).toBe("Hybrid");
    // A stored hybrid or on-site value is never overridden.
    expect(roleWorkArrangement({ work_model: "onsite", description: "Fully remote" })).toBe("onsite");
    // Ambiguous or silent text leaves the stored value.
    expect(roleWorkArrangement({ work_model: "remote", description: "Hybrid or on-site" })).toBe("remote");
    expect(roleWorkArrangement({ work_model: "remote", description: "" })).toBe("remote");
    expect(roleWorkArrangementLabel({ work_model: null, description: null })).toBe("");
    expect(roleWorkArrangementLabel({ work_model: "remote", description: "Work on-site in Porto" })).toBe("On-site");
  });

  it("folds the stat tiles into one strip, without repeating the Radar line", () => {
    expect(liveRoleFacts({ line: "6 decisions waiting on you", inProgress: 13, hires: 1, openings: 2 })).toEqual([
      "13 in progress",
      "1 of 2 hired",
    ]);
    expect(liveRoleFacts({ line: "6 decisions waiting on you · 1 of 2 hired", inProgress: 13, hires: 1, openings: 2 })).toEqual([
      "13 in progress",
    ]);
    expect(liveRoleFacts({ line: "x", inProgress: 0, hires: 0, openings: 1 })).toEqual([]);
  });

  it("the Radar card carries the strip and the plain line", () => {
    const html = renderToStaticMarkup(
      createElement(LiveRoleRadarHeader, {
        model: { line: "6 decisions waiting on you", orb: "attention" },
        facts: ["13 in progress", "1 of 2 hired"],
        note: "First candidates delivered 31 Jul.",
      }),
    );
    expect(html).toContain("13 in progress · 1 of 2 hired");
    expect(html).toContain("First candidates delivered 31 Jul.");
  });

  it("the search panel under the Radar has no status heading and no second orb card", () => {
    const model: MissionLaunchModel = {
      headline: "New candidates require review.",
      stages: [],
      channels: [{ key: "talent_database", label: "TaaSFlow talent database", state: "active", evidence: "15 matched profiles from our database.", at: null, count: 15, countLabel: "matched" }],
      metrics: [],
      nextAction: null,
      expectedLine: "First candidates delivered 31 Jul.",
      delayed: false,
      orb: "working",
      seeCandidates: false,
      showFunnel: false,
    };
    const under = renderToStaticMarkup(createElement(MissionLaunchPanel, { model, roleTitle: "Eng", positionId: "p1", underRadar: true }));
    expect(under).not.toContain("New candidates require review.");
    expect(under).not.toContain("First candidates delivered");
    expect(under).not.toContain("mc-orb");
    expect(under).toContain("Search channels");
    const before = renderToStaticMarkup(createElement(MissionLaunchPanel, { model, roleTitle: "Eng", positionId: "p1" }));
    expect(before).toContain("New candidates require review.");
    expect(before).toContain("First candidates delivered");
  });

  it("the role page wires it under the switch", () => {
    const page = src("src/routes/_authenticated/client.positions.$id.tsx");
    expect(page).toContain("underRadar={launchUnderRadar}");
    expect(page).toContain("{quietV2 || liveV2 ? null : (");
  });

  it("stage labels live in the same column as their segment", () => {
    const html = renderToStaticMarkup(createElement(StageBar, { index: 2, count: 5, tone: "cyan" }));
    const cells = html.match(/class="mc-stagebar__cell"[\s\S]*?<\/span><\/span>/g) ?? [];
    expect(cells.length).toBe(5);
    expect(cells[2]).toContain("mc-stagebar__seg");
    expect(cells[2]).toContain("Screening");
    expect(html).toContain("repeat(5, minmax(0, 1fr))");
    const three = renderToStaticMarkup(createElement(StageBar, { index: 0, count: 3, tone: "cyan" }));
    expect(three).toContain("repeat(3, minmax(0, 1fr))");
  });
});

describe("channels show real numbers only", () => {
  it("prints a count only when the record has one", () => {
    expect(channelCountLine({ count: 15, countLabel: "matched" })).toBe("15 matched");
    expect(channelCountLine({ count: 0, countLabel: "applications" })).toBe("0 applications");
    expect(channelCountLine({ count: null, countLabel: "matched" })).toBeNull();
    expect(channelCountLine({})).toBeNull();
    const row = renderToStaticMarkup(
      createElement(ChannelRow, { channel: { key: "x", label: "Job board", state: "planned", evidence: "Not yet.", at: null } }),
    );
    expect(row).not.toContain("channel-count");
    const counted = renderToStaticMarkup(
      createElement(ChannelRow, { channel: { key: "x", label: "DB", state: "active", evidence: "e", at: null, count: 15, countLabel: "matched" } }),
    );
    expect(counted).toContain("15");
    expect(counted).toContain("matched");
  });

  it("the server takes them from the match and application counts", () => {
    const server = src("src/lib/role-launch.server.ts");
    expect(server).toContain("count: matchCount > 0 || isLive ? matchCount : null");
    expect(server).toContain("count: publiclyListed ? applicationCount : null");
  });
});

describe("part F · launch page", () => {
  const base = {
    position: { id: "p1", title: "Ops", status: "submitted", blueprint_status: "ready", created_at: "2026-12-18T10:00:00Z" },
    launch: {
      stages: [],
      channels: [{ key: "talent_database", label: "TaaSFlow talent database", state: "preparing" as const, evidence: "Matching.", at: null, count: 4, countLabel: "matched" }],
      firstCandidatesExpected: null,
      delayed: false,
    },
    summary: null,
  };

  it("each channel chip carries its real count", () => {
    const m = launchSequenceModel(base);
    expect(m.nodes[0].countLine).toBe("4 matched");
  });

  it("the calm card uses the offer's business days and no invented numbers", () => {
    const m = launchSequenceModel(base);
    const lines = launchTimingLines({ model: m, briefApproved: false, shortlistBusinessDays: 5 });
    expect(lines).toEqual([
      "Refinement — about 12 hours.",
      "First shortlist within 5 business days of an approved brief.",
      "Outreach starts on the right channels after your brief is approved.",
    ]);
    expect(launchTimingLines({ model: { phase: "running", eyebrow: LIVE_EYEBROW }, briefApproved: true, shortlistBusinessDays: 5 })).toBeNull();
    expect(launchTimingLines({ model: { phase: "failed", eyebrow: "x" }, briefApproved: false, shortlistBusinessDays: 5 })).toBeNull();
  });

  it("the page opens at the top and is not pulled down", () => {
    const page = src("src/routes/_authenticated/client.positions.$id_.launch.tsx");
    expect(page).toContain("window.scrollTo({ top: 0, left: 0 })");
    expect(page).toContain('overflowAnchor: "none"');
    expect(page).toContain("FIRST_SHORTLIST_BUSINESS_DAYS");
  });
});

describe("board, share", () => {
  it("the board's second heading is for screen readers only, with the switch on", () => {
    const board = src("src/components/client/position-detail/pipeline-board.tsx");
    expect(board).toContain('<h2 className="sr-only">Candidates by stage');
    expect(board).toContain("{byStage[col.key].length}");
  });

  it("a dialog title shows one icon under the switch", () => {
    expect(src("src/styles/mission-control.css")).toContain(".tf-mc .mc-portal__title > svg { display: none; }");
  });

  it("no Share shortlist on a draft or a role under review with no candidates", () => {
    const page = src("src/routes/_authenticated/client.positions.$id.tsx");
    expect(page).toContain("hideShare={");
    expect(src("src/components/client/position-detail/header.tsx")).toContain("!hideShare && (");
  });
});
