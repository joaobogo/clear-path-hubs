import { describe, expect, it } from "vitest";
import {
  DRAFT_ROLE_LINE,
  isDraftRole,
  isLiveRole,
  launchSetupComplete,
  liveRoleRadarHeader,
} from "@/lib/client/role-radar-header";
import { shareNamesSummary } from "@/lib/client/share-names";
import { blueprintReadyNotificationTitle, blueprintReadyRoleTitle } from "@/lib/blueprint-ready-title";
import { fixActionLabel } from "@/lib/positions/fix-label";
import { oversightReviewRow, roleSummaryReviewRow, CONTACT_DETAILS_SENTENCE } from "@/lib/onboarding/review-rows";
import { resolveFilteredRolesEmptyState } from "@/lib/empty-states/empty-state-catalogue";
import { listeningNumbers } from "@/lib/client/listening-strip";

describe("role page radar header (QA review 3)", () => {
  it("knows a draft from a live role", () => {
    expect(isDraftRole("draft")).toBe(true);
    expect(isDraftRole("submitted")).toBe(false);
    expect(isLiveRole("active")).toBe(true);
    expect(isLiveRole("draft")).toBe(false);
    expect(DRAFT_ROLE_LINE).toBe("Draft — nothing is running yet. Finish the role and deploy when ready.");
  });

  it("leads with decisions and offers, with the offer age when known", () => {
    const h = liveRoleRadarHeader({ waitingOnYou: 6, offers: 2, offerDays: 126 });
    expect(h.line).toBe("6 decisions waiting on you · 2 offers out for 126 days");
    expect(h.orb).toBe("attention");
  });

  it("uses singulars and omits an unknown offer age", () => {
    expect(liveRoleRadarHeader({ waitingOnYou: 1, offers: 1 }).line).toBe("1 decision waiting on you · 1 offer out");
  });

  it("caps the line at three parts", () => {
    const h = liveRoleRadarHeader({ waitingOnYou: 2, offers: 1, interviewing: 3, shortlisted: 4, hires: 1 });
    expect(h.line.split(" · ")).toHaveLength(3);
  });

  it("falls back to candidates in progress, then the pipeline line", () => {
    expect(liveRoleRadarHeader({ waitingOnYou: 0, inProgress: 4 }).line).toBe("4 candidates in progress");
    expect(liveRoleRadarHeader({ waitingOnYou: 0, pipelineLine: "Sourcing is running." }).line).toBe("Sourcing is running.");
    const quiet = liveRoleRadarHeader({ waitingOnYou: null });
    expect(quiet.line).toMatch(/Nothing needs you right now/);
    expect(quiet.orb).toBe("working");
  });

  it("folds the setup steps only when every step is done", () => {
    expect(launchSetupComplete([{ state: "done" }, { state: "done" }])).toBe(true);
    expect(launchSetupComplete([{ state: "done" }, { state: "active" }])).toBe(false);
    expect(launchSetupComplete([])).toBe(false);
    expect(launchSetupComplete(null)).toBe(false);
  });
});

describe("blueprint-ready title uses the role's own title (QA M6)", () => {
  it("prefers positions.title over the JD's title", () => {
    expect(blueprintReadyRoleTitle("Ops Manager (review run)", "x", "Senior Data Engineer")).toBe("Ops Manager (review run)");
    expect(blueprintReadyRoleTitle("  ", "Ops Manager", "Senior Data Engineer")).toBe("Ops Manager");
    expect(blueprintReadyRoleTitle(null, null, "Senior Data Engineer")).toBe("Senior Data Engineer");
    expect(blueprintReadyRoleTitle(null, null, null)).toBe("your role");
    expect(blueprintReadyNotificationTitle("Ops Manager (review run)")).toBe("Role blueprint ready — Ops Manager (review run)");
  });
});

describe("Fix labels (QA L4)", () => {
  it("lower-cases the first letter after Fix, keeps acronyms", () => {
    expect(fixActionLabel("At least one must-have requirement")).toBe("Fix at least one must-have requirement");
    expect(fixActionLabel("JD text")).toBe("Fix JD text");
    expect(fixActionLabel("")).toBe("Fix this");
  });
});

describe("Setup configuration rows agree with the step ticks (QA M8)", () => {
  it("role summary", () => {
    expect(roleSummaryReviewRow({ blueprint_confirmed_at: "2026-12-01" }, false)).toEqual({ value: "Confirmed", done: true });
    expect(roleSummaryReviewRow({ blueprint_confirmed_at: null }, true)).toEqual({ value: "Agreed when the role went live", done: true });
    expect(roleSummaryReviewRow({ blueprint_confirmed_at: null }, false)).toEqual({ value: "Not confirmed", done: false });
    expect(roleSummaryReviewRow(null, true).done).toBe(false);
  });

  it("oversight", () => {
    expect(oversightReviewRow({ oversight: { offer_review: true } }, false)).toEqual({ value: "Configured", done: true });
    expect(oversightReviewRow({ oversight: {} }, true)).toEqual({ value: "Standard sign-offs", done: true });
    expect(oversightReviewRow({ oversight: {} }, false)).toEqual({ value: "Not configured", done: false });
  });

  it("never says contact details come separately", () => {
    expect(CONTACT_DETAILS_SENTENCE).not.toMatch(/separately/);
  });
});

describe("Roles list no-results state talks about roles (QA L1)", () => {
  it("names roles and the way back", () => {
    const s = resolveFilteredRolesEmptyState(["Paused"]);
    const text = [s.title, s.why, s.expected, s.populates, s.activity].join(" ");
    expect(s.title).toBe("No roles match these filters");
    expect(s.why).toContain("Clear filters to see all roles.");
    expect(text).not.toMatch(/candidate|searching|display filter/i);
  });
});

describe("Share dialog names who is selected (QA L6)", () => {
  it("lists up to ten names, then +N more", () => {
    const names = Array.from({ length: 13 }, (_, i) => `Person ${i + 1}`);
    const s = shareNamesSummary(names);
    expect(s.shown).toHaveLength(10);
    expect(s.more).toBe(3);
    expect(shareNamesSummary(["A", "", null, "B"])).toEqual({ shown: ["A", "B"], more: 0 });
  });
});

describe("Listening strip counts every scored candidate (QA L3)", () => {
  it("counts the rows it is given, so the page passes all loaded rows", () => {
    const all = [{ score: 80 }, { score: 70 }, { score: null }];
    const scored = listeningNumbers({ rows: all, spineRole: null }).find((n) => /scor/i.test(n.label));
    expect(scored?.value).toBe(2);
  });
});
