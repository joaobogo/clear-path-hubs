/**
 * QA run 18 Dec (switch on, demo Northwind): role page states, board, share,
 * launch log, loaders and New role reading lines. Pure logic plus source
 * guards; no DOM.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KANBAN_COLUMNS } from "@/components/client/position-detail/constants";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));
vi.mock("@/components/client/restore-role-button", () => ({
  RestoreRoleButton: (p: { positionId: string }) => createElement("button", { "data-restore": p.positionId }, "Restore"),
}));

import {
  ARCHIVED_ROLE_LINE,
  isArchivedRole,
  isUnderReviewRole,
  reviewNextLine,
} from "@/lib/client/role-radar-header";
import { ArchivedRoleCard } from "../role-radar-header";
import { MissionLaunchPanel, SetupStepsDisclosure } from "../launch-panel";
import { RadarScan } from "../radar-scan";
import { RadarLoading, ROLE_NOT_FOUND_LINE, RoleNotFoundCard } from "../radar-loading";
import { funnelWorthShowing, missionLaunchModel } from "@/lib/client/mission-launch";
import { radarScanModel } from "@/lib/client/radar-scan";
import { JD_READING_LINES, jdReadingLineAt } from "@/lib/client/jd-reading-lines";
import { getRoleSelection, setRoleSelection, shareIdsWithSelection } from "@/lib/client/role-selection";
import { shareButtonState } from "@/components/client/position-detail/share-shortlist-button";
import { hasMoreToRight } from "@/components/client/position-detail/pipeline-board";
import { compactBandHeadline } from "@/components/client/candidate-score-badge";
import { launchSequenceModel } from "@/lib/client/launch-sequence";
import type { RoleLaunchState } from "@/lib/role-launch";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = src("src/routes/_authenticated/client.positions.$id.tsx");

describe("role states (findings 1–3)", () => {
  it("names archived and under-review roles", () => {
    expect(isArchivedRole("archived")).toBe(true);
    expect(isArchivedRole("active")).toBe(false);
    expect(isUnderReviewRole("submitted")).toBe(true);
    expect(isUnderReviewRole("under_review")).toBe(true);
    expect(isUnderReviewRole("draft")).toBe(false);
    expect(isUnderReviewRole("approved")).toBe(false);
  });

  it("under review: one line of what happens next, the email only before the blueprint is ready", () => {
    expect(reviewNextLine(false)).toBe(
      "We review your role within 1 business day. You'll get an email when the blueprint is ready.",
    );
    expect(reviewNextLine(true)).not.toMatch(/email/);
  });

  it("the radar scan carries that line", () => {
    const html = renderToStaticMarkup(
      createElement(RadarScan, { model: radarScanModel({ blueprintStatus: "analyzing_jd" }), note: reviewNextLine(false) }),
    );
    expect(html).toContain("radar-scan-note");
    expect(html).toContain("within 1 business day");
    expect(renderToStaticMarkup(createElement(RadarScan, { model: radarScanModel({ blueprintStatus: "analyzing_jd" }) }))).not.toContain(
      "radar-scan-note",
    );
  });

  it("archived: one card with the line and the existing Restore button", () => {
    const html = renderToStaticMarkup(createElement(ArchivedRoleCard, { orgId: "o", positionId: "p1", canEdit: true }));
    expect(html).toContain(ARCHIVED_ROLE_LINE);
    expect(html).toContain('data-restore="p1"');
    expect(html).toContain("mc-orb");
    expect(renderToStaticMarkup(createElement(ArchivedRoleCard, { orgId: "o", positionId: "p1", canEdit: false }))).not.toContain(
      "data-restore",
    );
  });

  it("the role page: draft shows only its card; archived and review drop the setup blocks", () => {
    // A draft is never asked to confirm the blueprint, and its brief is read-only.
    expect(page).toMatch(/const blueprintNeedsYou =\s*experienceV2 && !draftV2 && !archivedV2 && canEdit/);
    expect(page.match(/onlyWhenReady=\{draftV2 \|\| reviewV2\}/g)?.length).toBe(2);
    expect(page.match(/readOnly=\{draftV2\}/g)?.length).toBe(2);
    expect(page).toContain("{archivedV2 ? (\n        <ArchivedRoleCard");
    expect(page).toContain("note={reviewV2 ? reviewNextLine(");
    expect(page).toContain("<SetupStepsDisclosure");
    expect(page).toContain("const quietV2 = draftV2 ||");
    expect(page).toContain("{quietV2 || liveV2 ? null : (\n      <section aria-label=\"Role numbers\"");
    expect(page).toContain("label={draftV2 || archivedV2 || liveV2 ? null :");
  });

  it("the blueprint panel's new options are presentational: hooks run first", () => {
    const panel = src("src/components/positions/generated-blueprint-panel.tsx");
    const guard = panel.indexOf("if (onlyWhenReady && !ready) return null;");
    expect(guard).toBeGreaterThan(0);
    expect(panel.lastIndexOf("useEffect(", guard)).toBeGreaterThan(0);
    expect(panel.indexOf("useEffect(", guard)).toBe(-1);
    expect(panel).toContain("{awaitingReview && onConfirm && !readOnly && (");
  });

  it("the setup steps fold into 'Show setup steps'", () => {
    const html = renderToStaticMarkup(
      createElement(SetupStepsDisclosure, { stages: [{ key: "received", label: "Role received", state: "done", at: null }] as never }),
    );
    expect(html).toContain("<details");
    expect(html).toContain("Show setup steps");
    expect(html).not.toContain(" open");
    expect(renderToStaticMarkup(createElement(SetupStepsDisclosure, { stages: [] }))).toBe("");
  });
});

const launch: RoleLaunchState = {
  headline: "Candidate discovery is active.",
  stages: [{ key: "received", label: "Role received", state: "done", at: null }],
  channels: [],
  firstCandidatesExpected: null,
  delayed: false,
  metrics: {
    identified: null,
    contacted: null,
    engaged: null,
    replied: null,
    applicants: null,
    qualified: 15,
    lastUpdate: null,
    nextAction: "",
    attribution: [],
  },
} as never;

describe("live role (finding 9): no lone tile, no empty card", () => {
  it("a funnel needs two stages with a figure", () => {
    expect(funnelWorthShowing([{ value: 15 }])).toBe(false);
    expect(funnelWorthShowing([{ value: 15 }, { value: null }])).toBe(false);
    expect(funnelWorthShowing([{ value: 120 }, { value: 0 }])).toBe(true);
    expect(funnelWorthShowing([{ value: null }, { value: null }])).toBe(true);
    expect(missionLaunchModel(launch, { positionStatus: "active", hasCandidates: true }).showFunnel).toBe(false);
  });

  it("the panel hides the lone Qualified tile, the empty channels card and an empty next-action card", () => {
    const model = missionLaunchModel(launch, { positionStatus: "active", hasCandidates: false });
    const html = renderToStaticMarkup(
      createElement(MissionLaunchPanel, { model, roleTitle: "Ops", positionId: "p1", collapseSetup: { complete: true } }),
    );
    expect(html).not.toContain("Search numbers");
    expect(html).not.toContain("Search channels</h3>");
    expect(html).toContain("Setup complete");
    expect(html.match(/mc-orb/g)).toBeNull();
  });
});

describe("board (finding 4)", () => {
  it("knows when columns sit past the right edge", () => {
    expect(hasMoreToRight({ scrollLeft: 0, scrollWidth: 1300, clientWidth: 1150 })).toBe(true);
    expect(hasMoreToRight({ scrollLeft: 150, scrollWidth: 1300, clientWidth: 1150 })).toBe(false);
    expect(hasMoreToRight({ scrollLeft: 0, scrollWidth: 1100, clientWidth: 1100 })).toBe(false);
  });

  it("keeps score pills on one line with a shorter label, and fades the right edge, only with the switch on", () => {
    expect(compactBandHeadline("Not recommended")).toBe("Low fit");
    expect(compactBandHeadline("Top")).toBe("Top");
    const board = src("src/components/client/position-detail/pipeline-board.tsx");
    expect(board).toContain("compact={experienceV2}");
    expect(board).toContain("{experienceV2 && moreToRight ? (");
    expect(src("src/components/client/candidate-score-badge.tsx")).toContain('${compact ? "gap-1 px-2 text-[11px] whitespace-nowrap"');
  });

  it("round 2 (item 11): six columns fit at 1440px, short header and pill words", () => {
    // ~1,073px of content at 1440px: 6 × 10rem + 5 gaps = 1,020px.
    expect(6 * 160 + 5 * 12).toBeLessThanOrEqual(1073);
    const board = src("src/components/client/position-detail/pipeline-board.tsx");
    expect(board).toContain("lg:auto-cols-[minmax(10rem,1fr)]");
    expect(board).toContain("{col.short ?? col.label}");
    expect(KANBAN_COLUMNS.find((c) => c.key === "delivered")?.short).toBe("To review");
    // Round 3 (#14): one band vocabulary — the board says Exceptional too.
    expect(compactBandHeadline("Exceptional")).toBe("Exceptional");
    expect(compactBandHeadline("Consider")).toBe("Consider");
  });
});

describe("share shortlist (finding 5)", () => {
  const rows = [{ match_id: "a" }, { match_id: "b" }, { match_id: "c" }];
  it("shares exactly the ticked candidates on the role, else the default", () => {
    expect(shareIdsWithSelection(rows, ["c", "a"], ["a", "b", "c"])).toEqual(["a", "c"]);
    expect(shareIdsWithSelection(rows, [], ["b"])).toEqual(["b"]);
    expect(shareIdsWithSelection(rows, ["gone"], ["b"])).toEqual(["b"]);
  });

  it("the selection store is per role", () => {
    setRoleSelection("r1", ["a", "b"]);
    expect(getRoleSelection("r1")).toEqual(["a", "b"]);
    expect(getRoleSelection("r2")).toEqual([]);
    setRoleSelection("r1", []);
    expect(getRoleSelection("r1")).toEqual([]);
  });

  it("while loading the button looks ready and never gives the wrong reason", () => {
    expect(shareButtonState({ loading: true, count: 0 })).toEqual({ disabled: false, pending: true, title: "Loading…" });
    expect(shareButtonState({ loading: false, count: 0 }).disabled).toBe(true);
    expect(shareButtonState({ loading: false, count: 2 })).toEqual({ disabled: false, pending: false, title: undefined });
  });

  it("the role's list publishes its ticks only with the switch on (nothing pre-ticked then)", () => {
    const list = src("src/components/client/position-detail/role-candidates.tsx");
    expect(list).toContain("setRoleSelection(positionId, experienceV2 ? compareIds : []);");
  });
});

describe("launch page (finding 6)", () => {
  it("a short launch logs clock times, not seconds since the start", () => {
    const T0 = "2026-12-17T10:00:00.000Z";
    const m = launchSequenceModel({
      position: { id: "p1", title: "Role", created_at: T0, blueprint_status: "analyzing_jd" },
      launch: null,
      summary: null,
    });
    const timed = m.log.filter((l) => l.at);
    expect(timed.length).toBeGreaterThan(0);
    for (const l of timed) {
      expect(l.stamp).toMatch(/^\d{1,2}:\d{2}/);
      expect(l.stamp).not.toBe("00:00");
    }
  });

  it("step labels wrap instead of being cut", () => {
    const seq = src("src/components/client/mission/launch-sequence.tsx");
    const at = seq.indexOf('aria-label="Launch progress"');
    expect(seq.slice(at, at + 800)).not.toContain("truncate");
  });
});

describe("loaders and not found (finding 7)", () => {
  it("a radar pulse and one line", () => {
    const html = renderToStaticMarkup(createElement(RadarLoading, { line: "Opening the role…" }));
    expect(html).toContain("mc-orb");
    expect(html).toContain("Opening the role…");
    expect(html).not.toContain("animate-spin");
  });

  it("role not found says why and offers the way back", () => {
    const html = renderToStaticMarkup(createElement(RoleNotFoundCard));
    expect(html).toContain(ROLE_NOT_FOUND_LINE);
    expect(html).toContain("Back to your roles");
    expect(html).toContain('href="/client/positions"');
  });

  it("the role page and candidate page use them with the switch on, bounded", () => {
    expect(page).toContain("pendingComponent: () => <RolePagePending />");
    expect(page).toMatch(/<SkeletonTimeout bare>\s*<RadarLoading line="Opening the role…" \/>/);
    expect(page).toContain("if (experienceV2) return <RoleNotFoundCard />;");
    const cand = src("src/routes/_authenticated/client.candidates.$id.tsx");
    expect(cand).toContain('if (experienceV2) return <RadarLoading line="Opening the candidate…" />;');
  });
});

describe("New role reading lines (finding 8)", () => {
  it("move on every 2.5 s and hold on the last", () => {
    expect(jdReadingLineAt(0)).toBe(JD_READING_LINES[0]);
    expect(jdReadingLineAt(2499)).toBe(JD_READING_LINES[0]);
    expect(jdReadingLineAt(2500)).toBe("Finding the must-haves…");
    expect(jdReadingLineAt(5000)).toBe("Checking salary and location…");
    expect(jdReadingLineAt(7500)).toBe("Building your role…");
    expect(jdReadingLineAt(60_000)).toBe("Building your role…");
    expect(jdReadingLineAt(Number.NaN)).toBe(JD_READING_LINES[0]);
  });

  it("show only in the switch-on form, beside a button that stays disabled", () => {
    const newRole = src("src/routes/_authenticated/client.positions.new.tsx");
    const v2 = newRole.slice(newRole.indexOf("if (experienceV2) {"), newRole.indexOf("return (\n    <div className=\"mx-auto w-full max-w-xl p-6\">"));
    expect(v2).toContain("{jd.reading ? <JdReadingProgress budgetMs={JD_QUICK_START_TIMEOUT_MS} /> : null}");
    expect(v2).toContain("disabled={!valid || busy}");
    expect(newRole.match(/<JdReadingProgress/g)?.length).toBe(1);
  });
});
