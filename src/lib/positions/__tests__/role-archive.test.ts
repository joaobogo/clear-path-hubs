import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  ARCHIVE_UNDO_TOAST_MS,
  SUBMITTED_ROLE_DELETE_EXPLANATION,
  applyRoleStatusChange,
  CANDIDATES_ROLE_DELETE_EXPLANATION,
  LIVE_ROLE_DELETE_EXPLANATION,
  canDeleteRole,
  canPauseRole,
  isRoleArchived,
  roleDeleteEligibility,
  withDetailStatus,
  restoreTargetStatus,
  roleLifecycleCaches,
  roleRestoredMessage,
  withRoleStatus,
  withoutRole,
} from "@/lib/positions/role-archive";
import { roleTabForRow } from "@/lib/client-role-status-tabs";
import { computeClientRoleStatus } from "@/lib/client-role-status";

const ORG = "11111111-1111-4111-8111-111111111111";
const ROLE = "d428f0b3-0000-4000-8000-000000000000";

const row = (over: Record<string, unknown> = {}) => ({
  id: ROLE,
  title: "Ops Manager",
  status: "submitted",
  client_status: computeClientRoleStatus({ status: "submitted" }),
  kpis: { hires: 0, offers: 0, interviewing: 0, shortlisted: 0, delivered: 0 },
  ...over,
});

describe("archive rules", () => {
  it("keeps the Undo toast up for 10 seconds", () => {
    expect(ARCHIVE_UNDO_TOAST_MS).toBe(10_000);
  });

  it("only an archived role is archived, only a draft can be deleted", () => {
    expect(isRoleArchived("archived")).toBe(true);
    for (const s of ["closed", "filled", "submitted", "draft", null, undefined]) {
      expect(isRoleArchived(s)).toBe(false);
    }
    expect(canDeleteRole({ status: "draft" })).toBe(true);
    for (const s of ["submitted", "needs_clarification", "active", "paused", "closed", null]) {
      expect(canDeleteRole({ status: s })).toBe(false);
    }
  });

  it("explains a refused delete in plain words, without a dash", () => {
    expect(SUBMITTED_ROLE_DELETE_EXPLANATION).toBe(
      "This role has already been submitted, so it can only be archived, not deleted.",
    );
    expect(SUBMITTED_ROLE_DELETE_EXPLANATION).not.toMatch(/[—–]/);
  });
});

describe("restoreTargetStatus (mirrors tg_positions_lifecycle_guard)", () => {
  const SUB = "2026-12-01T10:00:00Z";
  const APP = "2026-12-05T10:00:00Z";

  it("never submitted, never approved: back to Draft", () => {
    expect(restoreTargetStatus({})).toBe("draft");
    expect(restoreTargetStatus({ submittedAt: null, approvedAt: null })).toBe("draft");
    // A previous status the rule does not allow is ignored.
    expect(restoreTargetStatus({ previousStatus: "submitted" })).toBe("draft");
    expect(restoreTargetStatus({ previousStatus: "active" })).toBe("draft");
  });

  it("submitted but never approved: back to Submitted, or the review status it had", () => {
    expect(restoreTargetStatus({ submittedAt: SUB })).toBe("submitted");
    expect(restoreTargetStatus({ submittedAt: SUB, previousStatus: "needs_clarification" })).toBe(
      "needs_clarification",
    );
    expect(restoreTargetStatus({ submittedAt: SUB, previousStatus: "under_review" })).toBe(
      "under_review",
    );
    // Draft is refused by the guard once submitted_at is set.
    expect(restoreTargetStatus({ submittedAt: SUB, previousStatus: "draft" })).toBe("submitted");
    expect(restoreTargetStatus({ submittedAt: SUB, previousStatus: "active" })).toBe("submitted");
  });

  it("approved at some point: Closed, unless Undo knows a live-side status", () => {
    expect(restoreTargetStatus({ submittedAt: SUB, approvedAt: APP })).toBe("closed");
    expect(restoreTargetStatus({ approvedAt: APP })).toBe("closed");
    for (const prev of ["active", "paused", "filled", "closed"]) {
      expect(restoreTargetStatus({ submittedAt: SUB, approvedAt: APP, previousStatus: prev })).toBe(
        prev,
      );
    }
    for (const prev of ["draft", "submitted", "approved", "archived"]) {
      expect(restoreTargetStatus({ submittedAt: SUB, approvedAt: APP, previousStatus: prev })).toBe(
        "closed",
      );
    }
  });

  it("treats blank timestamps as absent", () => {
    expect(restoreTargetStatus({ submittedAt: "  ", approvedAt: "" })).toBe("draft");
  });

  it("says where the role went", () => {
    expect(roleRestoredMessage("draft")).toMatch(/drafts/);
    expect(roleRestoredMessage("submitted")).toMatch(/under review/);
    expect(roleRestoredMessage("needs_clarification")).toMatch(/under review/);
    expect(roleRestoredMessage("closed")).toMatch(/closed/i);
    expect(roleRestoredMessage("active")).toMatch(/live/);
  });
});

describe("roleDeleteEligibility (mirrors hard_delete_position's client branch)", () => {
  it("a draft with no candidates can be deleted", () => {
    expect(roleDeleteEligibility({ status: "draft" })).toEqual({ kind: "delete" });
  });

  it("an archived role that never went live and has no candidates can be deleted", () => {
    expect(
      roleDeleteEligibility({ status: "archived", approvedAt: null, candidateCount: 0 }),
    ).toEqual({ kind: "delete" });
  });

  it("an archived role that went live needs TaaSFlow", () => {
    expect(roleDeleteEligibility({ status: "archived", approvedAt: "2026-12-01" })).toEqual({
      kind: "contact_us",
      explanation: LIVE_ROLE_DELETE_EXPLANATION,
    });
  });

  it("an archived role with candidates needs TaaSFlow", () => {
    expect(roleDeleteEligibility({ status: "archived", candidateCount: 2 })).toEqual({
      kind: "contact_us",
      explanation: CANDIDATES_ROLE_DELETE_EXPLANATION,
    });
  });

  it("a role still in play can only be archived", () => {
    for (const status of ["submitted", "under_review", "needs_clarification", "active", "paused"]) {
      const v = roleDeleteEligibility({ status });
      expect(v.kind).toBe("archive_instead");
    }
    expect(roleDeleteEligibility({ status: "draft", candidateCount: 1 }).kind).toBe(
      "archive_instead",
    );
  });

  it("explanations are plain sentences that name TaaSFlow and no codes", () => {
    for (const text of [LIVE_ROLE_DELETE_EXPLANATION, CANDIDATES_ROLE_DELETE_EXPLANATION]) {
      expect(text).toMatch(/only TaaSFlow can remove it\. Contact us/);
      expect(text).not.toMatch(/_|[—–]/);
    }
  });
});

describe("canPauseRole", () => {
  it("offers Pause only while a search is running", () => {
    expect(canPauseRole("active")).toBe(true);
    for (const s of [
      "draft",
      "submitted",
      "under_review",
      "needs_clarification",
      "archived",
      "paused",
      "closed",
    ]) {
      expect(canPauseRole(s)).toBe(false);
    }
  });
});

describe("withDetailStatus", () => {
  it("moves the cached role page to Archived at once", () => {
    const data = {
      position: { id: ROLE, status: "draft", title: "x" },
      summary: { delivered: 0, client_status: { key: "draft", label: "Draft" } },
    };
    const next = withDetailStatus(data, ROLE, "archived");
    expect(next.position.status).toBe("archived");
    expect(next.summary.client_status).toEqual({ key: "closed", label: "Archived" });
    expect(next.position.title).toBe("x");
    expect(data.position.status).toBe("draft");
  });

  it("leaves other roles and other shapes alone", () => {
    const other = { position: { id: "other", status: "draft" } };
    expect(withDetailStatus(other, ROLE, "archived")).toBe(other);
    const list = [row()];
    expect(withDetailStatus(list, ROLE, "archived")).toBe(list);
    expect(withDetailStatus(undefined, ROLE, "archived")).toBeUndefined();
  });
});

describe("withRoleStatus", () => {
  it("moves an archived role into the Archived tab with an Archived label", () => {
    const list = [row(), row({ id: "other", status: "active" })];
    const next = withRoleStatus(list, ROLE, "archived");
    expect(next[0].status).toBe("archived");
    expect(next[0].client_status).toEqual({ key: "closed", label: "Archived" });
    expect(roleTabForRow(next[0])).toBe("closed");
    expect(next[1]).toBe(list[1]);
  });

  it("puts a restored role back under review", () => {
    const next = withRoleStatus([row({ status: "archived" })], ROLE, "submitted");
    expect(roleTabForRow(next[0])).toBe("review");
    expect(next[0].client_status?.label).toBe("Under review");
  });

  it("leaves anything that is not a roles list alone", () => {
    const obj = { position: { id: ROLE } };
    expect(withRoleStatus(obj, ROLE, "archived")).toBe(obj);
    expect(withRoleStatus(undefined, ROLE, "archived")).toBeUndefined();
    const list = [row({ id: "other" })];
    expect(withRoleStatus(list, ROLE, "archived")).toBe(list);
  });

  it("withoutRole drops a deleted role", () => {
    expect(withoutRole([row(), row({ id: "other" })], ROLE).map((r) => r.id)).toEqual(["other"]);
  });
});

describe("applyRoleStatusChange", () => {
  it("names the role page and editor caches by the keys their routes use", () => {
    const keys = roleLifecycleCaches(ORG, ROLE);
    // positionDetailQuery(orgId, positionId) and the edit routes' loaders.
    expect(keys.role).toContainEqual(["client-position", ORG, ROLE]);
    expect(keys.role).toContainEqual(["client-position-edit", ROLE]);
    expect(keys.role).toContainEqual(["position-edit", ROLE]);
    expect(keys.list).toEqual(["client-positions", ORG]);
  });

  it("patches the cached list and drops the cached role page and editor copies", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(["client-positions", ORG, "all"], [row()]);
    qc.setQueryData(["client-position", ORG, ROLE], {
      position: { id: ROLE, status: "submitted" },
    });
    qc.setQueryData(["client-position-edit", ROLE], { id: ROLE, status: "submitted" });
    qc.setQueryData(["client-position", ORG, "another-role"], { position: { id: "another-role" } });

    await applyRoleStatusChange(qc, { orgId: ORG, positionId: ROLE, status: "archived" });

    const list = qc.getQueryData<ReturnType<typeof row>[]>(["client-positions", ORG, "all"]);
    expect(list?.[0].status).toBe("archived");
    expect(qc.getQueryData(["client-position", ORG, ROLE])).toBeUndefined();
    expect(qc.getQueryData(["client-position-edit", ROLE])).toBeUndefined();
    expect(qc.getQueryData(["client-position", ORG, "another-role"])).toBeDefined();
  });

  it("removes a deleted role from the cached list", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(["client-positions", ORG, "all"], [row(), row({ id: "other" })]);
    await applyRoleStatusChange(qc, { orgId: ORG, positionId: ROLE, status: null });
    const list = qc.getQueryData<ReturnType<typeof row>[]>(["client-positions", ORG, "all"]);
    expect(list?.map((r) => r.id)).toEqual(["other"]);
  });
});
