import { describe, expect, it } from "vitest";
import { REVIEW_SENTENCE } from "@/config/cta";
import { sentForReview, toSetupRoles, UNTITLED_ROLE } from "../roles-in-setup";
import { rolesSummary, setupRoleCardModel } from "../mission-role-card";
import { buildRadarBriefing, type BriefingInput } from "../radar-briefing";

/**
 * QA 18 Dec, finding 1: a workspace whose only role was submitted read
 * "Let's start your first search." on the Overview. Drafts and roles under
 * review are read beside whats_next and shown as role cards.
 */
describe("toSetupRoles", () => {
  it("keeps drafts and roles sent for review, with one client status each", () => {
    const roles = toSetupRoles([
      {
        id: "s1",
        title: "Senior Data Engineer",
        status: "submitted",
        updated_at: "2026-12-18T09:00:00Z",
      },
      { id: "s2", title: "Finance Lead", status: "under_review" },
      { id: "s3", title: "Nurse", status: "needs_clarification" },
      { id: "d1", title: "  ", status: "draft" },
    ]);
    expect(roles.map((r) => [r.position_id, r.title, r.state, r.client_status.label])).toEqual([
      ["s1", "Senior Data Engineer", "under_review", "Under review"],
      ["s2", "Finance Lead", "under_review", "Under review"],
      ["s3", "Nurse", "under_review", "Under review"],
      ["d1", UNTITLED_ROLE, "draft", "Draft"],
    ]);
    expect(roles[0].updated_at).toBe("2026-12-18T09:00:00Z");
    expect(sentForReview(roles).map((r) => r.position_id)).toEqual(["s1", "s2", "s3"]);
  });

  it("drops live, closed, malformed and QA fixture rows", () => {
    expect(
      toSetupRoles([
        { id: "a", title: "Live", status: "active" },
        { id: "b", title: "Closed", status: "closed" },
        { id: null, title: "No id", status: "submitted" },
        { id: "q", title: "[QA test — ignore] Cert Role", status: "submitted" },
      ]),
    ).toEqual([]);
    expect(toSetupRoles(null)).toEqual([]);
  });
});

describe("setupRoleCardModel", () => {
  const [review, draft] = toSetupRoles([
    { id: "s1", title: "Senior Data Engineer", status: "submitted" },
    { id: "d1", title: "Ops Manager", status: "draft" },
  ]);

  it("under review: the pill, when the agents start, and the role page", () => {
    const m = setupRoleCardModel(review);
    expect(m.pill).toEqual({ tone: "neutral", text: "Under review" });
    expect(m.sentence).toBe(REVIEW_SENTENCE);
    expect(m.button).toEqual({
      label: "Open role",
      to: "/client/positions/$id",
      params: { id: "s1" },
    });
    // Nothing has started, so nothing is counted or claimed.
    expect(m.stage).toBeNull();
    expect(m.big).toBeNull();
    expect(m.topFit).toBeNull();
    expect(m.emphasis).toBe("default");
  });

  it("draft: finish it in the editor", () => {
    const m = setupRoleCardModel(draft);
    expect(m.pill).toEqual({ tone: "neutral", text: "Draft" });
    expect(m.button).toEqual({
      label: "Finish role",
      to: "/client/positions/$id/edit",
      params: { id: "d1" },
    });
  });
});

describe("rolesSummary with roles not live yet", () => {
  it("unchanged without them", () => {
    expect(rolesSummary(3, 3)).toBe("3 open roles");
    expect(rolesSummary(6, 9, {})).toBe("6 of 9 open roles");
  });
  it("a role under review is never counted as open", () => {
    expect(rolesSummary(0, 0, { underReview: 1 })).toBe("1 under review");
    expect(rolesSummary(0, 0, { underReview: 1, drafts: 2 })).toBe("1 under review · 2 drafts");
    expect(rolesSummary(2, 2, { underReview: 1 })).toBe("2 open roles · 1 under review");
    expect(rolesSummary(0, null, { drafts: 1 })).toBe("1 draft");
  });
});

describe("briefing with roles not live yet", () => {
  const base: BriefingInput = {
    roles: [],
    queue: [],
    waitingOnYou: 0,
    activeRoles: 0,
    newThisWeek: 0,
    rolesNeedingDetails: [],
    pendingPaymentRoles: [],
    paymentsEnabled: false,
    workspaceHasRoles: true,
  };
  const [review, review2, draft] = toSetupRoles([
    { id: "s1", title: "Senior Data Engineer", status: "submitted" },
    { id: "s2", title: "Finance Lead", status: "under_review" },
    { id: "d1", title: "Ops Manager", status: "draft" },
  ]);

  it("9 · a role under review is named, never 'first search'", () => {
    const b = buildRadarBriefing({ ...base, rolesInSetup: [review, draft] });
    expect(b.rule).toBe(9);
    expect(b.headline).toBe("We're reviewing Senior Data Engineer.");
    expect(b.support).toBe(REVIEW_SENTENCE);
    expect(b.primary).toEqual({
      label: "Open Senior Data Engineer",
      to: "/client/positions/$id",
      params: { id: "s1" },
    });
    expect(buildRadarBriefing({ ...base, rolesInSetup: [review, review2] }).headline).toBe(
      "We're reviewing 2 of your roles.",
    );
  });

  it("10 · only drafts: finish the role", () => {
    const b = buildRadarBriefing({ ...base, rolesInSetup: [draft] });
    expect(b.rule).toBe(10);
    expect(b.headline).toBe("Finish Ops Manager to start the search.");
    expect(b.primary).toEqual({
      label: "Finish role",
      to: "/client/positions/$id/edit",
      params: { id: "d1" },
    });
  });

  it("live roles and the earlier rules still come first", () => {
    expect(
      buildRadarBriefing({
        ...base,
        roles: [{ position_id: "a", title: "Account Executive" }],
        activeRoles: 1,
        rolesInSetup: [review],
      }).rule,
    ).toBe(6);
    expect(
      buildRadarBriefing({
        ...base,
        rolesNeedingDetails: [{ positionId: "s1", title: "Senior Data Engineer" }],
        rolesInSetup: [review],
      }).rule,
    ).toBe(3);
  });

  it("7 only when there is truly no role", () => {
    expect(buildRadarBriefing({ ...base, workspaceHasRoles: false, rolesInSetup: [] }).rule).toBe(
      7,
    );
  });
});
