/**
 * QA 18 Dec, round 2 (report items 10, 11, 13, 14, live role overview,
 * archived card, "Being re-checked"). Pure helpers and static markup only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));
vi.mock("@/components/client/restore-role-button", () => ({
  RestoreRoleButton: () => createElement("button", null, "Restore"),
}));

import { radarScanModel } from "@/lib/client/radar-scan";
import { RadarScan } from "@/components/client/mission/radar-scan";
import { LiveRoleRadarHeader } from "@/components/client/mission/role-radar-header";
import { liveRolePrimaryAction, withoutRepeatedNextStep } from "@/lib/client/role-radar-header";
import { candidatesPendingLine } from "@/components/client/mission/radar-loading";
import { archivedRoleCaption } from "@/lib/positions/role-archive";
import { recheckExplanation, RECHECK_FALLBACK_REASON } from "@/lib/client/recheck-explanation";
import { NOT_FOUND_CRUMB } from "@/lib/workspace/crumb-label";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("item 10 · under review: no '…' tiles before the blueprint exists", () => {
  it.each(["queued", "analyzing_jd", "researching_company", "drafting_blueprint"])("%s: checklist only", (status) => {
    const html = renderToStaticMarkup(createElement(RadarScan, { model: radarScanModel({ blueprintStatus: status }) }));
    expect(html).not.toContain("mc-scan__tiles");
    for (const label of ["Must-haves found", "Blueprint confidence", "Shortlist size", "First shortlist", "mc-stat"]) {
      expect(html).not.toContain(label);
    }
    expect(html).toContain('aria-label="Preparation steps"');
  });

  it("ready: the tiles come back with real numbers", () => {
    const m = radarScanModel({ blueprintStatus: "ready", summary: { mustHaves: 4, screeningQuestions: 2, confidence: 0 } });
    expect(m.tiles.map((t) => t.label)).toEqual(["Must-haves found", "Screening questions", "Status"]);
  });
});

describe("live role overview · one radar card, one button, a slim stage bar", () => {
  const base = { actionRequired: null, target: null, positionId: "p1" };

  it("review target wins and keeps its search", () => {
    expect(
      liveRolePrimaryAction({
        ...base,
        waitingOnYou: 6,
        actionRequired: "6 waiting on you",
        target: { kind: "review_candidates", search: { position: "p1", review: "awaiting", stage: "delivered" } },
      }),
    ).toEqual({ label: "Review candidates", search: { position: "p1", review: "awaiting", stage: "delivered" } });
  });

  it("an offer to track, feedback, or nothing", () => {
    expect(
      liveRolePrimaryAction({
        ...base,
        waitingOnYou: 0,
        actionRequired: "Offer out",
        target: { kind: "offer_response", search: { position: "p1", stage: "offer", view: "board" } },
      })?.label,
    ).toBe("Track the offer");
    expect(liveRolePrimaryAction({ ...base, waitingOnYou: 0, actionRequired: "Feedback due" })).toEqual({
      label: "Give feedback",
      search: { position: "p1", stage: "interview_process", view: "board" },
    });
    expect(liveRolePrimaryAction({ ...base, waitingOnYou: 2 })?.label).toBe("Review candidates");
    expect(liveRolePrimaryAction({ ...base, waitingOnYou: 0 })).toBeNull();
  });

  it("the search panel drops its repeated next step only on a live role", () => {
    const m = { nextAction: "New candidates require review", seeCandidates: true, expectedLine: "x" };
    expect(withoutRepeatedNextStep(m, true)).toEqual({ nextAction: null, seeCandidates: false, expectedLine: "x" });
    expect(withoutRepeatedNextStep(m, false)).toBe(m);
  });

  it("the radar card carries the stage bar", () => {
    const html = renderToStaticMarkup(
      createElement(LiveRoleRadarHeader, {
        model: { line: "6 decisions waiting on you", orb: "attention" },
        stage: { index: 2, count: 5, inactive: false, caption: "Screening since 12 Mar 2026" },
      }),
    );
    expect(html).toContain('data-testid="role-stage-strip"');
    expect(html).toContain("Stage 3 of 5");
    expect(html).toContain("Screening since 12 Mar 2026");
    expect(html.match(/waiting on you/g)?.length).toBe(1);
  });

  it("the role page hides the Next step row, Where we are and the Waiting tile on a live role", () => {
    const page = src("src/routes/_authenticated/client.positions.$id.tsx");
    expect(page).toContain("label={draftV2 || archivedV2 || liveV2 ? null :");
    expect(page).toContain("{draftV2 || archivedV2 || reviewV2 || liveV2 ? null : (\n        <RoleStatusSection");
    expect(page).toMatch(/\{liveV2 \? null : \(\s*<RoleNumber\s*label="Waiting on you"/);
    expect(page).toContain("withoutRepeatedNextStep(");
  });
});

describe("item 14 · loading", () => {
  it("the candidate route's own pending is the radar with the switch on", () => {
    const page = src("src/routes/_authenticated/client.candidates.$id.tsx");
    expect(page).toContain("pendingComponent: CandidatePagePending");
    expect(page).toMatch(/<SkeletonTimeout bare>\s*<RadarLoading line="Opening the candidate…" \/>/);
    expect(src("src/routes/_authenticated/client.candidates.tsx")).toContain("<CandidatesRoutePending>");
  });

  it("names what is opening under /client/candidates", () => {
    expect(candidatesPendingLine("/client/candidates/ab12")).toBe("Opening the candidate…");
    expect(candidatesPendingLine("/client/candidates")).toBe("Opening your candidates…");
    expect(candidatesPendingLine("/client/candidates/reveal")).toBe("Opening your candidates…");
  });

  it("a deleted role's breadcrumb says Not found", () => {
    expect(NOT_FOUND_CRUMB).toBe("Not found");
    expect(src("src/routes/_authenticated/client.positions.$id.tsx")).toMatch(
      /function RoleNotFound\(\) \{[\s\S]*?useDetailCrumb\(NOT_FOUND_CRUMB\)/,
    );
  });
});

describe("archived card wording", () => {
  it("says what the role was", () => {
    expect(archivedRoleCaption({})).toBe("Archived draft");
    expect(archivedRoleCaption({ submittedAt: "2026-12-01" })).toBe("Archived — was under review");
    expect(archivedRoleCaption({ submittedAt: "2026-12-01", approvedAt: "2026-12-02" })).toBe("Archived — was live");
  });
});

describe("Being re-checked is explained", () => {
  it("nothing when current", () => {
    expect(recheckExplanation({ state: "current", reasons: [] })).toBeNull();
    expect(recheckExplanation(null)).toBeNull();
  });
  it("names the reason and when it ends", () => {
    const r = recheckExplanation({ state: "stale", reasons: [{ label: "A newer CV was added" }] })!;
    expect(r.reason).toBe("A newer CV was added.");
    expect(r.line).toMatch(/^A newer CV was added\. We're reassessing this fit\./);
    expect(r.line).toMatch(/within a day/);
    expect(recheckExplanation({ state: "stale" })!.reason).toBe(RECHECK_FALLBACK_REASON);
  });
});
