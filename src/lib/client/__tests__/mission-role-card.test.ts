import { describe, expect, it, vi } from "vitest";
import { roleCardModel, rolesSummary, type CardRole } from "../mission-role-card";

const base: CardRole = {
  position_id: "r1",
  title: "Operations Manager",
  waiting_on_you: 0,
  at_risk: false,
  client_status: { key: "searching", label: "Searching" },
  stage_index: 1,
  stage_count: 5,
  stage_inactive: false,
  stage_caption: "Sourcing since 1 Dec",
  stage_hint: "We're reaching out to candidates",
  promised_shortlist_by: null,
};

describe("mission role card (spec section 5 · role-card)", () => {
  it("waiting: green pill, waiting number, Review candidates for that role", () => {
    const m = roleCardModel({ ...base, waiting_on_you: 4, stage_index: 3 });
    expect(m.pill).toEqual({ tone: "green", text: "4 waiting on you" });
    expect(m.stage).toEqual({ index: 3, count: 5, inactive: false, tone: "green" });
    expect(m.big).toEqual({ value: 4, label: "candidates ready for your review" });
    expect(m.button).toEqual({ label: "Review candidates", to: "/client/candidates", search: { position: "r1" } });
    expect(m.emphasis).toBe("needs-you");
  });

  it("waiting beats outreach for the big number", () => {
    const m = roleCardModel({ ...base, waiting_on_you: 1 }, { position_id: "r1", people_contacted: 40, people_replied: 6 });
    expect(m.big).toEqual({ value: 1, label: "candidate ready for your review" });
  });

  it("at risk: amber pill and bar, Open role", () => {
    const m = roleCardModel({ ...base, at_risk: true });
    expect(m.pill).toEqual({ tone: "amber", text: "Needs attention" });
    expect(m.stage?.tone).toBe("amber");
    expect(m.button).toEqual({ label: "Open role", to: "/client/positions/$id", params: { id: "r1" } });
    expect(m.emphasis).toBe("attention");
  });

  it("active with outreach: replies from people contacted", () => {
    const m = roleCardModel(base, { position_id: "r1", people_contacted: 40, people_replied: 6 });
    expect(m.pill).toEqual({ tone: "neutral", text: "Searching" });
    expect(m.big).toEqual({ value: 6, label: "replies from 40 people contacted" });
  });

  it("active with outreach but no replies yet: people contacted", () => {
    const m = roleCardModel(base, { position_id: "r1", people_contacted: 1, people_replied: 0 });
    expect(m.big).toEqual({ value: 1, label: "person contacted" });
  });

  it("active without outreach: no number at all (never a placeholder)", () => {
    expect(roleCardModel(base).big).toBeNull();
    expect(roleCardModel(base, { position_id: "r1", people_contacted: 0, people_replied: 0 }).big).toBeNull();
    // Outreach for another role is never borrowed.
    expect(roleCardModel(base, { position_id: "other", people_contacted: 9, people_replied: 3 }).big).toBeNull();
  });

  it("paused: status label from client_status, bar marked inactive", () => {
    const m = roleCardModel({ ...base, client_status: { key: "paused", label: "Paused" }, stage_inactive: true });
    expect(m.pill).toEqual({ tone: "neutral", text: "Paused" });
    expect(m.stage?.inactive).toBe(true);
    expect(m.button.label).toBe("Open role");
  });

  it("closed: status label, no stage when the role reports none", () => {
    const m = roleCardModel({ ...base, client_status: { key: "closed", label: "Closed" }, stage_index: null, stage_count: null });
    expect(m.pill).toEqual({ tone: "neutral", text: "Closed" });
    expect(m.stage).toBeNull();
  });

  it("sentence: caption, else hint, plus the promised date in the workspace zone", () => {
    expect(roleCardModel(base).sentence).toBe("Sourcing since 1 Dec.");
    expect(roleCardModel({ ...base, stage_caption: "" }).sentence).toBe("We're reaching out to candidates.");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T09:00:00.000Z"));
    try {
      const s = roleCardModel({ ...base, promised_shortlist_by: "2026-12-21T10:00:00.000Z" }).sentence ?? "";
      expect(s).toMatch(/^Sourcing since 1 Dec\. Shortlist promised by Mon 21 Dec\.$/);
      // A promise already past is not repeated (QA 17 Dec).
      expect(roleCardModel({ ...base, promised_shortlist_by: "2026-12-01T10:00:00.000Z" }).sentence).toBe(
        "Sourcing since 1 Dec.",
      );
    } finally {
      vi.useRealTimers();
    }
    expect(roleCardModel({ ...base, stage_caption: "", stage_hint: "" }).sentence).toBeNull();
  });

  it("section summary", () => {
    expect(rolesSummary(3, 3)).toBe("3 open roles");
    expect(rolesSummary(6, 9)).toBe("6 of 9 open roles");
    expect(rolesSummary(1, null)).toBe("1 open role");
  });
  it("top fit (decision 10A): best score from bestScoreByRole, unicorn at 95 or more", () => {
    expect(roleCardModel(base).topFit).toBeNull();
    expect(roleCardModel(base, null, { score: 88.6 }).topFit).toEqual({ score: 89, unicorn: false });
    expect(roleCardModel(base, null, { score: 95 }).topFit).toEqual({ score: 95, unicorn: true });
    expect(roleCardModel(base, null, { score: 94.4 }).topFit).toEqual({ score: 94, unicorn: false });
  });
});
