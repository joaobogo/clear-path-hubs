import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children?: unknown; to?: string; [k: string]: unknown }) => {
    const { params: _p, search: _s, preload: _pr, ...attrs } = rest as Record<string, unknown>;
    return <a href={String(to)} {...(attrs as object)}>{children as never}</a>;
  },
}));

import {
  describeActivity,
  initialsOf,
  roleGridClass,
  waitingStripModel,
} from "@/components/client/mission/overview-model";
import { WaitingStrip } from "@/components/client/mission/waiting-strip";
import { briefingStatusWord, buildRadarBriefing } from "@/lib/client/radar-briefing";
import { rolesRadarSentence, rowDotTone, rowNextAction } from "@/components/client/mission/roles-list-model";
import { stageChips } from "@/components/client/mission/stage-chips";
import {
  evidenceQuotes,
  profileEvidenceCount,
  whyFitSnippet,
} from "@/components/client/mission/candidate-evidence-model";
import { reviewKeyAction, reviewKeyHint } from "@/components/client/mission/review-keys";
import { ScoreRing } from "@/components/client/mission/score-ring";

const cand = (over: Record<string, unknown> = {}) =>
  ({
    match_id: "m1",
    stage: "delivered",
    delivered_at: "2026-12-10T10:00:00Z",
    client_decided: false,
    published: true,
    score: 91,
    unicorn: false,
    position: { id: "p1", title: "Senior Full-Stack Engineer" },
    candidate: { display_name: "Ana Sofia Pinto" },
    ...over,
  }) as never;

describe("round 3 · Overview waiting strip", () => {
  it("initials", () => {
    expect(initialsOf("Ana Sofia Pinto")).toBe("AP");
    expect(initialsOf("Rita")).toBe("R");
    expect(initialsOf("")).toBe("?");
  });

  it("top three waiting candidates, best score first, count from the one waiting figure", () => {
    const rows = [
      cand({ match_id: "a", score: 70, candidate: { display_name: "Low Score" } }),
      cand({ match_id: "b", score: 97, unicorn: true, candidate: { display_name: "Top Person" } }),
      cand({ match_id: "c", score: 88 }),
      cand({ match_id: "d", score: 80 }),
      cand({ match_id: "e", score: 99, stage: "shortlisted" }), // answered
      cand({ match_id: "f", score: 99, client_decided: true }), // standing answer
      cand({ match_id: "g", score: 99, published: false }),
    ];
    const w = (to_review: number, feedback = 0) => ({ to_review, feedback, total: to_review + feedback });
    const m = waitingStripModel(rows, w(6));
    expect(m.people.map((p) => p.match_id)).toEqual(["b", "c", "d"]);
    expect(m.people[0]).toMatchObject({ initials: "TP", score: 97, unicorn: true, role: "Senior Full-Stack Engineer" });
    expect(m.count).toBe(6);
    // Never fewer than the people listed.
    expect(waitingStripModel(rows, w(1)).count).toBe(4);
    // A role filter narrows the people.
    expect(waitingStripModel(rows, w(0), { positionId: "other" }).people).toEqual([]);
  });

  it("renders chips and ONE Review N button; nothing when nobody waits", () => {
    const html = renderToStaticMarkup(<WaitingStrip model={waitingStripModel([cand()], { to_review: 3, feedback: 0, total: 3 })} />);
    expect(html).toContain("Ana Sofia Pinto");
    expect(html).toContain(">AP<");
    expect(html).toContain("Review 3");
    expect(html.match(/Review \d/g)).toHaveLength(1);
    expect(renderToStaticMarkup(<WaitingStrip model={{ people: [], count: 0 }} />)).toBe("");
  });
});

describe("round 3 · Overview activity is specific", () => {
  const lookup = {
    matches: new Map([["m1", { name: "Ana Sofia Pinto", role: "Senior Full-Stack Engineer" }]]),
    roles: new Map([["p1", "Senior Full-Stack Engineer"]]),
  };
  it("names the candidate and the role", () => {
    expect(
      describeActivity({ id: 1, action: "client.shortlist", created_at: "", entity_id: "m1" }, lookup),
    ).toBe("You shortlisted Ana Sofia Pinto for Senior Full-Stack Engineer");
    expect(
      describeActivity({ id: 2, action: "position.activated", created_at: "", entity_id: "p1" }, lookup),
    ).toBe("Deep Search Radar started searching for Senior Full-Stack Engineer");
    expect(
      describeActivity({ id: 3, action: "candidate_match.stage_changed", created_at: "", entity_id: "m1" }, lookup),
    ).toContain("Ana Sofia Pinto");
  });
  it("falls back to the generic line when the name is not known", () => {
    expect(
      describeActivity({ id: 1, action: "client.shortlist", created_at: "", entity_id: "zzz" }, lookup),
    ).toBe("You shortlisted a candidate");
  });
  it("the server sends the event's subject", () => {
    const src = readFileSync("src/lib/client-overview.functions.ts", "utf8");
    // The second read also carries who made the change, for "While you were away".
    expect(src.match(/select\("id, action, entity_type, entity_id, created_at(, actor_user_id)?"\)/g)?.length).toBe(2);
  });
});

describe("round 3 · Overview hero and role cards", () => {
  it("LIVE only while a search runs", () => {
    const empty = buildRadarBriefing({
      roles: [],
      queue: [],
      waitingOnYou: 0,
      activeRoles: 0,
      newThisWeek: 0,
      rolesNeedingDetails: [],
      pendingPaymentRoles: [],
      paymentsEnabled: false,
      workspaceHasRoles: false,
    });
    expect(empty.headline).toBe("Let's start your first search.");
    expect(briefingStatusWord(empty.rule, false)).toBe("READY");
    expect(briefingStatusWord(6, true)).toBe("LIVE");
    expect(briefingStatusWord(9, false)).toBe("IN REVIEW");
  });
  it("one role card is not squeezed to a third", () => {
    expect(roleGridClass(1)).not.toContain("grid-cols-3");
    expect(roleGridClass(2)).not.toContain("grid-cols-3");
    expect(roleGridClass(4)).toContain("lg:grid-cols-3");
  });
  it("the briefing card hides the live dot and can drop its primary", () => {
    const src = readFileSync("src/components/client/mission/radar-briefing-card.tsx", "utf8");
    expect(src).toContain("{live && !loading ? <span aria-hidden=\"true\" className=\"mc-live-dot\" /> : null}");
    expect(src).toContain("hidden md:contents");
    const home = readFileSync("src/components/client/mission/mission-control-home.tsx", "utf8");
    expect(home).toMatch(/<RadarBriefingCard[\s\S]{0,200}statusWord=\{statusWord\}/);
    expect(home).toContain("<WaitingStrip");
  });
});

const roleRow = (over: Record<string, unknown> = {}) =>
  ({
    id: "p1",
    title: "Senior Full-Stack Engineer",
    status: "active",
    location: "Lisbon",
    work_model: null,
    employment_type: null,
    seniority: null,
    updated_at: null,
    kpis: { delivered: 5, top: 1, shortlisted: 1, interviewing: 1, offers: 0, hires: 1, active_positions: 1, waiting_on_you: 3 },
    pipeline_line: null,
    progress: null,
    client_status: { key: "active", label: "Active" },
    next_milestone: "First interviews",
    action_required: null,
    ...over,
  }) as never;

describe("round 3 · Roles list rows", () => {
  it("one next action per row", () => {
    expect(rowNextAction(roleRow())).toMatchObject({ kind: "link", label: "Review 3", needsYou: true });
    expect(rowNextAction(roleRow({ kpis: { delivered: 0, top: 0, shortlisted: 0, interviewing: 0, offers: 0, hires: 0, active_positions: 1, waiting_on_you: 0 } }))).toMatchObject({
      label: "Open role",
      needsYou: false,
    });
    expect(rowNextAction(roleRow({ status: "draft", kpis: { delivered: 0, top: 0, shortlisted: 0, interviewing: 0, offers: 0, hires: 0, active_positions: 0 } }))).toMatchObject({ label: "Finish role" });
    expect(rowNextAction(roleRow({ status: "archived" }))).toEqual({ kind: "restore" });
  });
  it("status dot", () => {
    expect(rowDotTone(roleRow())).toBe("progress");
    expect(rowDotTone(roleRow({ client_status: { key: "paused", label: "Paused" } }))).toBe("paused");
    expect(rowDotTone(roleRow({ status: "archived" }))).toBe("closed");
  });
  it("workspace figures live in the Radar line", () => {
    expect(rolesRadarSentence([roleRow(), roleRow({ id: "p2", status: "paused" })])).toBe(
      "1 active role · 6 waiting on you · 2 hires",
    );
  });
  it("the page swaps boxes and the amber banner for the Radar line and rows, switch on only", () => {
    const src = readFileSync("src/routes/_authenticated/client.positions.index.tsx", "utf8");
    expect(src).toMatch(/experienceV2 \? \([\s\S]{0,400}RadarLineView[\s\S]{0,900}<PortfolioSnapshot[\s\S]{0,120}<ActionRequiredBanner/);
    expect(src).toContain("<MissionRolesList");
  });
});

describe("round 3 · Candidates list", () => {
  it("stage chips read the stage partition", () => {
    const chips = stageChips(
      { awaiting: 3, shortlisted: 5, interviewing: 3, offer: 2, hired: 1, closed: 0, elsewhere: 1 },
      14,
    );
    expect(chips.map((c) => [c.key, c.count])).toEqual([
      ["all", 14],
      ["delivered", 3],
      ["shortlisted", 5],
      ["interview_process", 3],
      ["offer", 2],
      ["hired", 1],
    ]);
  });
  it("header order: eyebrow, H1, then the Radar line", () => {
    const src = readFileSync("src/routes/_authenticated/client.candidates.index.tsx", "utf8");
    const eyebrow = src.indexOf("Deep Search Radar · candidates");
    const h1 = src.indexOf("<h1", eyebrow);
    const strip = src.indexOf("<ListeningStrip");
    expect(eyebrow).toBeGreaterThan(0);
    expect(h1).toBeGreaterThan(eyebrow);
    expect(strip).toBeGreaterThan(h1);
  });
  it("Scored does not follow the fit-band filter", () => {
    const src = readFileSync("src/routes/_authenticated/client.candidates.index.tsx", "utf8");
    expect(src).toMatch(/"any-fit"/);
    expect(src).toMatch(/rows=\{scoredRows\}/);
  });
  it("score ring prints the number, and a dash without one", () => {
    expect(renderToStaticMarkup(<ScoreRing score={91.4} />)).toContain(">91<");
    expect(renderToStaticMarkup(<ScoreRing score={null} />)).toContain("No fit score yet");
  });
});

const quote = "Led the migration of a payments platform to TypeScript and React across four product teams.";
const reqRows = [
  { id: "r1", label: "TypeScript", importance: "must_have", status: "met", evidence: [{ label: "", snippet: quote, source: null }], explanation: null, interpretation: null, contradictions: [], context: [] },
  { id: "r2", label: "Team leadership", importance: "must_have", status: "partial", evidence: [{ label: "", snippet: "Mentored three junior engineers through their first production releases.", source: null }], explanation: null, interpretation: null, contradictions: [], context: [] },
  { id: "r3", label: "Kubernetes", importance: "preferred", status: "met", evidence: [], explanation: null, interpretation: null, contradictions: [], context: [] },
] as never;

describe("round 3 · candidate profile", () => {
  it("one count, from the same resolver as the header chip", () => {
    const c = profileEvidenceCount(reqRows);
    expect(c).toMatchObject({ evidenced: 2, met: 1, partial: 1, total: 3 });
    expect(c.line).toBe("2 of 3 requirements evidenced (1 fully, 1 partly)");
  });
  it("evidence quotes come from quoted requirements, met first; snippet for list rows", () => {
    const q = evidenceQuotes({ requirement_rows: reqRows, evidence_card: null }, 3);
    expect(q.map((x) => x.requirement)).toEqual(["TypeScript", "Team leadership"]);
    expect(whyFitSnippet({ requirement_rows: reqRows, summary: null } as never)).toMatch(/^TypeScript: “Led the migration/);
    expect(whyFitSnippet({ requirement_rows: [], summary: "Strong backend engineer." } as never)).toBe(
      "Strong backend engineer.",
    );
  });
  it("keys: S, N and → only when allowed, never while typing or with modifiers", () => {
    const can = { shortlist: true, notAFit: true, next: true };
    expect(reviewKeyAction({ key: "s" }, can)).toBe("shortlist");
    expect(reviewKeyAction({ key: "N" }, can)).toBe("not_a_fit");
    expect(reviewKeyAction({ key: "ArrowRight" }, can)).toBe("next");
    expect(reviewKeyAction({ key: "s", metaKey: true }, can)).toBeNull();
    expect(reviewKeyAction({ key: "s", target: { tagName: "INPUT" } as never }, can)).toBeNull();
    expect(reviewKeyAction({ key: "s" }, { ...can, shortlist: false })).toBeNull();
    expect(reviewKeyAction({ key: "s" }, { ...can, blocked: true })).toBeNull();
    expect(reviewKeyHint(can)).toBe("Keys: S shortlist · N not a fit · → next");
    expect(reviewKeyHint({ shortlist: false, notAFit: false, next: false })).toBeNull();
  });
  it("the route wires the hero, the folded table and the keys behind the switch", () => {
    const src = readFileSync("src/routes/_authenticated/client.candidates.$id.tsx", "utf8");
    expect(src).toMatch(/experienceV2 \? \([\s\S]{0,120}<MissionScoreHero/);
    expect(src).toMatch(/<HowScoreIsMade>\s*<ScoreBreakdown/);
    expect(src).toMatch(/if \(!experienceV2\) return;\s*const onKey/);
    // The phone sticky bar stays.
    expect(src).toContain("<MobileActionBar");
  });
});
