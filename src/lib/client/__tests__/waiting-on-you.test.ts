import { describe, expect, it } from "vitest";
import {
  hasStandingAnswer,
  waitingCountsByRole,
  waitingForRole,
  waitingOnYou,
  waitingSentence,
  type WaitingRow,
} from "@/lib/client/waiting-on-you";
import { buildPipelineStatusLine } from "@/lib/client-pipeline-language";

// Senior Full-Stack Engineer, Northwind Talent, as seen on 14 Dec 2026.
const ROLE = "role-sfe";
type Fixture = {
  name: string;
  stage: string;
  decisions: { decision: string; reversed_at?: string }[];
};
const NORTHWIND: Fixture[] = [
  // Awaiting review: Ana's shortlist was reversed; Catarina's shortlist never moved her stage.
  {
    name: "Ana Sofia Pinto",
    stage: "delivered",
    decisions: [{ decision: "shortlist", reversed_at: "2026-09-08" }],
  },
  { name: "Catarina Ribeiro", stage: "delivered", decisions: [{ decision: "shortlist" }] },
  { name: "Joana Teixeira", stage: "delivered", decisions: [] },
  { name: "Diogo Martins", stage: "shortlisted", decisions: [{ decision: "shortlist" }] },
  { name: "Filipe Rocha", stage: "shortlisted", decisions: [{ decision: "shortlist" }] },
  { name: "Laura Fernández", stage: "shortlisted", decisions: [{ decision: "shortlist" }] },
  { name: "Sara Mendes", stage: "shortlisted", decisions: [{ decision: "shortlist" }] },
  { name: "Vasco Santos", stage: "shortlisted", decisions: [{ decision: "shortlist" }] },
  {
    name: "Joao Kasprzak",
    stage: "interview_process",
    decisions: [{ decision: "request_interview" }],
  },
  {
    name: "Marta Nunes",
    stage: "interview_process",
    decisions: [{ decision: "request_interview" }],
  },
  {
    name: "Rui Almeida",
    stage: "interview_process",
    decisions: [{ decision: "request_interview" }],
  },
  { name: "Helena Carvalho", stage: "hired", decisions: [{ decision: "offer" }] },
  { name: "Mariana Lopes", stage: "hired", decisions: [{ decision: "hire" }] },
  { name: "Tomás Ferreira", stage: "hired", decisions: [{ decision: "hire" }] },
  {
    name: "Miguel Costa",
    stage: "not_moving_forward",
    decisions: [{ decision: "not_moving_forward" }],
  },
];

const rows: WaitingRow[] = NORTHWIND.map((f, i) => ({
  id: `m${i}`,
  position_id: ROLE,
  stage: f.stage,
  delivered_at: "2026-08-20T00:00:00Z",
  candidate_name: f.name,
  client_decided: hasStandingAnswer(f.decisions),
}));
const feedback = rows
  .filter((r) => r.stage === "interview_process")
  .map((r) => ({
    candidate_match_id: r.id,
    position_id: ROLE,
    candidate_name: r.candidate_name,
    happened_at: "2026-09-01T00:00:00Z",
  }));
// A second interview for the same candidate is still one item.
feedback.push({ ...feedback[0]! });

describe("waiting on you", () => {
  const now = Date.parse("2026-12-14T00:00:00Z");
  const items = waitingOnYou(rows, feedback, now);

  it("counts 3 decisions and 3 feedback for Northwind", () => {
    expect(
      items
        .filter((i) => i.kind === "decision")
        .map((i) => i.candidate_name)
        .sort(),
    ).toEqual(["Ana Sofia Pinto", "Catarina Ribeiro", "Joana Teixeira"]);
    expect(items.filter((i) => i.kind === "feedback")).toHaveLength(3);
  });

  it("gives the same number on every surface", () => {
    const tile = items.length;
    const listHeader = items.length;
    const listLength = items.length;
    const roleChip = waitingCountsByRole(items).get(ROLE);
    const roleTile = waitingForRole(items, ROLE).length;
    const sentence = buildPipelineStatusLine({
      status: "active",
      awaitingReview: items.filter((i) => i.kind === "decision").length,
      feedbackDue: items.filter((i) => i.kind === "feedback").length,
      shortlisted: 5,
      offers: 0,
      hires: 1,
      totalCandidates: 15,
    });
    const sentenceNumber = Number(/(\d+) waiting on you/.exec(sentence)?.[1]);
    expect(new Set([tile, listHeader, listLength, roleChip, roleTile, sentenceNumber])).toEqual(
      new Set([6]),
    );
    expect(waitingSentence(items)).toBe("6 waiting on you (3 to review, 3 feedback)");
  });

  it("closes only on a standing answer that keeps the candidate at review", () => {
    expect(hasStandingAnswer([{ decision: "hold" }])).toBe(true);
    expect(hasStandingAnswer([{ decision: "hold", reversed_at: "2026-09-01" }])).toBe(false);
    expect(hasStandingAnswer([{ decision: "shortlist" }])).toBe(false);
  });

  it("carries the age of each item", () => {
    const joana = items.find((i) => i.candidate_name === "Joana Teixeira");
    expect(joana?.age_days).toBe(116);
  });
});

describe("Roles list banner uses the same waiting count (audit 14 Dec, H1)", () => {
  it("names the full waiting figure, not only candidates to review", async () => {
    const { buildPipelineActionLabel, buildPipelineStatusLine } =
      await import("@/lib/client-pipeline-language");
    const input = {
      status: "active",
      awaitingReview: 3,
      feedbackDue: 3,
      offers: 2,
      shortlisted: 5,
      hires: 1,
      totalCandidates: 12,
    };
    expect(buildPipelineActionLabel(input)).toBe("6 waiting on you (3 to review, 3 feedback)");
    expect(buildPipelineStatusLine(input)).toContain("6 waiting on you (3 to review, 3 feedback)");
    expect(buildPipelineActionLabel({ ...input, feedbackDue: 0 })).toBe("3 awaiting your review");
  });
});
