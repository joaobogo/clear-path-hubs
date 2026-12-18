// QA Review 3: delete eligibility of a role that was sent for review, the
// editor cache after Restore, and the editor's load / save guards.
import { describe, expect, it } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  REVIEWED_ROLE_DELETE_EXPLANATION,
  applyRoleStatusChange,
  canDeleteRole,
  roleDeleteEligibility,
  roleLifecycleCaches,
} from "@/lib/positions/role-archive";
import {
  INCOMPLETE_ROLE_SAVE_MESSAGE,
  canSaveLoadedRole,
  formAfterReload,
  isCompleteEditPayload,
} from "@/lib/positions/editor-baseline";

const ORG = "11111111-1111-4111-8111-111111111111";
const ROLE = "d428f0b3-0000-4000-8000-000000000000";
const SUB = "2026-12-01T10:00:00Z";

const editPayload = (over: Record<string, unknown> = {}) => ({
  id: ROLE,
  organization_id: ORG,
  organization_name: "Acme",
  status: "draft",
  title: "Ops Manager",
  description: "A long saved job description.",
  seniority: "Senior",
  must_have_skills: ["Scheduling"],
  screening_questions: [{ question: "Can you start in January?", required: true }],
  ...over,
});

describe("delete eligibility for a role that was sent for review (finding 1)", () => {
  it("an archived role that was submitted (never approved) can't be deleted by the workspace", () => {
    const v = roleDeleteEligibility({ status: "archived", submittedAt: SUB, approvedAt: null });
    expect(v).toEqual({ kind: "contact_us", explanation: REVIEWED_ROLE_DELETE_EXPLANATION });
    expect(canDeleteRole({ status: "archived", submittedAt: SUB, candidateCount: 0 })).toBe(false);
  });

  it("only a never-submitted, never-approved role without candidates is deletable", () => {
    expect(canDeleteRole({ status: "archived", submittedAt: null, approvedAt: null })).toBe(true);
    expect(canDeleteRole({ status: "draft", submittedAt: null, approvedAt: null })).toBe(true);
    expect(canDeleteRole({ status: "draft", submittedAt: SUB })).toBe(false);
    expect(canDeleteRole({ status: "archived", approvedAt: SUB })).toBe(false);
    expect(canDeleteRole({ status: "archived", candidateCount: 1 })).toBe(false);
    for (const status of ["submitted", "under_review", "needs_clarification"]) {
      expect(canDeleteRole({ status, submittedAt: SUB })).toBe(false);
    }
  });

  it("uses the agreed sentence, without codes or dashes", () => {
    expect(REVIEWED_ROLE_DELETE_EXPLANATION).toBe(
      "This role was sent for review, so it can only be archived. Contact us if it needs removing.",
    );
    expect(REVIEWED_ROLE_DELETE_EXPLANATION).not.toMatch(/_|[—–]/);
  });
});

describe("the editor cache after a lifecycle change (finding 2)", () => {
  it("never patches the editor payload: it is dropped, even while observed", async () => {
    const qc = new QueryClient();
    const key = ["client-position-edit", ROLE];
    qc.setQueryData(key, editPayload({ status: "archived" }));
    // An observer makes the query active: the old code patched active copies.
    const obs = new QueryObserver(qc, {
      queryKey: key,
      queryFn: () => editPayload(),
      staleTime: Infinity,
    });
    const unsub = obs.subscribe(() => {});
    await applyRoleStatusChange(qc, { orgId: ORG, positionId: ROLE, status: "draft" });
    expect(qc.getQueryData(key)).toBeUndefined();
    unsub();
  });

  it("keeps the role page patch for an active detail copy", async () => {
    const qc = new QueryClient();
    const key = ["client-position", ORG, ROLE];
    qc.setQueryData(key, { position: { id: ROLE, status: "archived", title: "Ops" }, summary: {} });
    // Active (an enabled observer); its refetch never settles, so the patch
    // is what the page shows meanwhile.
    const obs = new QueryObserver(qc, {
      queryKey: key,
      queryFn: () => new Promise<never>(() => {}),
      staleTime: Infinity,
    });
    const unsub = obs.subscribe(() => {});
    void applyRoleStatusChange(qc, { orgId: ORG, positionId: ROLE, status: "draft" });
    const d = qc.getQueryData(key) as { position: { status: string; title: string } };
    expect(d.position).toEqual({ id: ROLE, status: "draft", title: "Ops" });
    unsub();
  });

  it("lists the editor keys apart from the role page keys", () => {
    const c = roleLifecycleCaches(ORG, ROLE);
    expect(c.edit).toContainEqual(["client-position-edit", ROLE]);
    expect(c.edit).toContainEqual(["position-edit", ROLE]);
    expect(c.detail).not.toContainEqual(["client-position-edit", ROLE]);
  });
});

describe("isCompleteEditPayload (the edit route loader's check)", () => {
  it("accepts the editor's own payload for the role", () => {
    expect(isCompleteEditPayload(editPayload(), ROLE)).toBe(true);
    expect(isCompleteEditPayload(editPayload({ title: "" }), ROLE)).toBe(true);
  });

  it("refuses a status-only, list-row or role-page copy", () => {
    expect(isCompleteEditPayload({ id: ROLE, status: "draft" }, ROLE)).toBe(false);
    expect(isCompleteEditPayload({ id: ROLE, title: "Ops", status: "draft" }, ROLE)).toBe(false);
    expect(isCompleteEditPayload({ position: { id: ROLE }, summary: {} }, ROLE)).toBe(false);
    expect(isCompleteEditPayload(null)).toBe(false);
    expect(isCompleteEditPayload([editPayload()])).toBe(false);
    const { description: _d, ...noDescription } = editPayload();
    expect(isCompleteEditPayload(noDescription, ROLE)).toBe(false);
  });

  it("refuses another role's payload", () => {
    expect(isCompleteEditPayload(editPayload(), "ffffffff-0000-4000-8000-000000000000")).toBe(false);
  });
});

describe("canSaveLoadedRole (save / submit guard)", () => {
  it("allows a form for the role that was loaded", () => {
    expect(canSaveLoadedRole(editPayload(), ROLE)).toBe(true);
    // A role started from a job description may load with a blank title.
    expect(canSaveLoadedRole(editPayload({ title: "" }), ROLE)).toBe(true);
  });

  it("refuses when the loaded role has no id or no title, or the form is another role", () => {
    expect(canSaveLoadedRole({ title: "Ops" }, ROLE)).toBe(false);
    expect(canSaveLoadedRole({ id: ROLE }, ROLE)).toBe(false);
    expect(canSaveLoadedRole({ id: "", title: "Ops" }, "")).toBe(false);
    expect(canSaveLoadedRole(null, ROLE)).toBe(false);
    expect(canSaveLoadedRole(editPayload(), undefined)).toBe(false);
    expect(canSaveLoadedRole(editPayload(), "ffffffff-0000-4000-8000-000000000000")).toBe(false);
  });

  it("explains itself in a plain sentence", () => {
    expect(INCOMPLETE_ROLE_SAVE_MESSAGE).toMatch(/nothing was saved/);
    expect(INCOMPLETE_ROLE_SAVE_MESSAGE).not.toMatch(/_|[—–]/);
  });
});

describe("formAfterReload (the editor follows a reloaded role)", () => {
  const empty = { title: "", description: "", must_have_skills: [] as string[] };
  const full = { title: "Ops Manager", description: "Saved JD", must_have_skills: ["Scheduling"] };

  it("an untouched form shows the newly loaded role, so it is never dirty", () => {
    const next = formAfterReload({ form: empty, previousBaseline: empty, nextBaseline: full });
    expect(next).toBe(full);
    expect(JSON.stringify(next)).toBe(JSON.stringify(full));
  });

  it("a form with edits keeps them", () => {
    const edited = { ...full, title: "Ops Lead" };
    expect(formAfterReload({ form: edited, previousBaseline: full, nextBaseline: full })).toBe(edited);
  });
});
