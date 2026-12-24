import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
import {
  bellEmptyLine,
  countWaiting,
  sumWaiting,
  waitingFromKpis,
  waitingKpiFields,
  waitingParts,
} from "@/lib/kpis/waiting-on-you";
import { hasStandingAnswer, waitingOnYou, type WaitingRow } from "@/lib/client/waiting-on-you";
import { waitingStripModel } from "@/components/client/mission/overview-model";
import { liveRoleRadarHeader } from "@/lib/client/role-radar-header";
import { roleCardModel } from "@/lib/client/mission-role-card";
import { rowNextAction } from "@/components/client/mission/roles-list-model";
import { reviewGroup } from "@/lib/client-candidate-list-filter";

/**
 * Live finding 24 Dec, Northwind Talent, "Senior Full-Stack Engineer": the
 * Overview said "6 waiting on you" with "Review 6" opening a list of 3, the
 * sidebar said 6, the Candidates page 3, the role header "6 decisions" and the
 * bell "Nothing is waiting on you". These rows are that role's visible
 * candidates as the production database held them (names only, no PII).
 */
const ROLE = "ee6d2a82-6122-4026-95e4-45a7821b7b7d";
type Fixture = { name: string; stage: string; delivered_at: string; decisions: Array<{ decision: string; reversed_at?: string | null }> };
const NORTHWIND: Fixture[] = [
  { name: "Joana Teixeira", stage: "delivered", delivered_at: "2026-08-21T10:37:00Z", decisions: [] },
  { name: "Ana Sofia Pinto", stage: "delivered", delivered_at: "2026-08-20T10:06:00Z", decisions: [{ decision: "shortlist", reversed_at: "2026-09-07T23:41:06Z" }] },
  // A shortlist that did not move the stage: still in "Awaiting your review".
  { name: "Catarina Ribeiro", stage: "delivered", delivered_at: "2026-08-18T10:40:00Z", decisions: [{ decision: "shortlist" }] },
  { name: "Diogo Martins", stage: "shortlisted", delivered_at: "2026-08-14T10:39:00Z", decisions: [{ decision: "shortlist" }] },
  { name: "Rui Almeida", stage: "interview_process", delivered_at: "2026-08-10T10:59:00Z", decisions: [{ decision: "request_interview" }] },
  { name: "Marta Nunes", stage: "interview_process", delivered_at: "2026-08-12T10:57:00Z", decisions: [{ decision: "request_interview" }] },
  { name: "Joao Kasprzak", stage: "interview_process", delivered_at: "2026-09-04T00:36:11Z", decisions: [{ decision: "request_interview" }] },
  { name: "Mariana Lopes", stage: "hired", delivered_at: "2026-08-07T10:20:00Z", decisions: [{ decision: "hire" }] },
  { name: "Miguel Costa", stage: "not_moving_forward", delivered_at: "2026-08-19T10:17:00Z", decisions: [{ decision: "not_moving_forward" }] },
];
const rows: WaitingRow[] = NORTHWIND.map((f, i) => ({
  id: `m${i}`,
  position_id: ROLE,
  stage: f.stage,
  delivered_at: f.delivered_at,
  candidate_name: f.name,
  client_decided: hasStandingAnswer(f.decisions),
}));
// Interview stage, no scorecard: what getStageMatchesAwaitingFeedback returns.
const feedback = rows
  .filter((r) => r.stage === "interview_process")
  .map((r) => ({ candidate_match_id: r.id, position_id: ROLE, candidate_name: r.candidate_name, happened_at: r.delivered_at }));
const items = waitingOnYou(rows, feedback, Date.parse("2026-12-24T00:00:00Z"));
const counts = countWaiting(items);
// The Candidates page's "Awaiting your review" list (reviewGroup over the rows).
const awaitingList = rows.filter((r) => reviewGroup({ stage: r.stage } as never) === "awaiting");

describe("one definition of 'waiting on you' (src/lib/kpis/waiting-on-you.ts)", () => {
  it("Northwind: 3 to review + 3 interview feedback = 6", () => {
    expect(counts).toEqual({ to_review: 3, feedback: 3, total: 6 });
    expect(items.filter((i) => i.kind === "decision").map((i) => i.candidate_name).sort()).toEqual([
      "Ana Sofia Pinto",
      "Catarina Ribeiro",
      "Joana Teixeira",
    ]);
  });

  it("to_review is exactly the Candidates page's 'Awaiting your review' list", () => {
    expect(awaitingList.map((r) => r.candidate_name).sort()).toEqual(
      items.filter((i) => i.kind === "decision").map((i) => i.candidate_name).sort(),
    );
    expect(counts.to_review).toBe(awaitingList.length);
  });

  it("kpis fields round-trip, and an old payload falls back to awaiting_decision", () => {
    expect(waitingKpiFields(counts)).toEqual({ waiting_on_you: 6, waiting_to_review: 3, waiting_feedback: 3 });
    expect(waitingFromKpis(waitingKpiFields(counts))).toEqual(counts);
    expect(waitingFromKpis({ waiting_on_you: 6, awaiting_decision: 3 })).toEqual(counts);
    expect(waitingFromKpis(null)).toBeNull();
    expect(sumWaiting([{ kpis: waitingKpiFields(counts) }, { kpis: { waiting_to_review: 1, waiting_feedback: 0 } }, {}])).toEqual({
      to_review: 4,
      feedback: 3,
      total: 7,
    });
    expect(sumWaiting(undefined)).toBeNull();
    expect(waitingFromKpis({ waiting_on_you: 2 })).toEqual({ to_review: 2, feedback: 0, total: 2 });
  });

  it("names the parts", () => {
    expect(waitingParts(counts)).toEqual(["3 to review", "3 need your feedback"]);
    expect(waitingParts({ to_review: 0, feedback: 1, total: 1 })).toEqual(["1 needs your feedback"]);
  });
});

describe("every surface reads it, and every button number is its list's length", () => {
  it("Overview strip: heading 6, 'Review 3' (the 3 people shown)", () => {
    const strip = waitingStripModel(
      rows.map((r) => ({
        match_id: r.id,
        stage: r.stage,
        delivered_at: r.delivered_at,
        client_decided: r.client_decided,
        score: 80,
        position: { id: ROLE, title: "Senior Full-Stack Engineer" },
        candidate: { display_name: r.candidate_name ?? "" },
      })),
      counts,
    );
    expect(strip.count).toBe(awaitingList.length);
    expect(strip.people).toHaveLength(3);
    expect(strip.feedback).toBe(3);
    expect(strip.total).toBe(6);
  });

  it("sidebar Candidates badge = to review, summed over roles", () => {
    expect(sumWaiting([{ kpis: waitingKpiFields(counts) }])?.to_review).toBe(3);
  });

  it("role header names the parts, never '6 decisions'", () => {
    const h = liveRoleRadarHeader({ waitingOnYou: 6, toReview: 3, feedbackDue: 3, interviewing: 3 });
    expect(h.line).toBe("3 candidates to review · 3 need your feedback · 3 in interviews");
    expect(h.line).not.toContain("decisions");
    // A blueprint to confirm is the one real decision left over.
    expect(liveRoleRadarHeader({ waitingOnYou: 4, toReview: 3, feedbackDue: 0 }).line).toBe(
      "3 candidates to review · 1 decision waiting on you",
    );
  });

  it("role card: pill is the total, 'ready for your review' and its button the 3", () => {
    const m = roleCardModel({ position_id: ROLE, title: "Senior Full-Stack Engineer", ...waitingKpiFields(counts) });
    expect(m.pill?.text).toBe("6 waiting on you");
    expect(m.big).toEqual({ value: 3, label: "candidates ready for your review" });
    expect(m.button.search).toEqual({ position: ROLE, review: "awaiting" });
  });

  it("Roles list row: 'Review 3', and feedback alone gives 'Give feedback'", () => {
    const row = (kpis: Record<string, number>) => ({ id: ROLE, status: "active", kpis, action_target: null }) as never;
    expect(rowNextAction(row(waitingKpiFields(counts)))).toMatchObject({ label: "Review 3" });
    expect(rowNextAction(row(waitingKpiFields({ to_review: 0, feedback: 3, total: 3 })))).toMatchObject({
      label: "Give feedback",
      search: { position: ROLE, stage: "interview_process", view: "board" },
    });
  });

  it("bell: no notifications never claims nothing is waiting while candidates are", () => {
    expect(bellEmptyLine(counts)).toBe("No new notifications. 6 waiting on you: 3 to review, 3 need your feedback.");
    expect(bellEmptyLine({ to_review: 0, feedback: 0, total: 0 })).toBe("Nothing is waiting on you.");
    expect(bellEmptyLine(null)).toBe("No new notifications.");
  });
});
