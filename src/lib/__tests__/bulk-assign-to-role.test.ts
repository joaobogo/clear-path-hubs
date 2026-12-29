import { describe, expect, it } from "vitest";
import { Constants } from "@/integrations/supabase/types";
import { ASSIGN_STAGE, BULK_STAGES } from "@/lib/admin-bulk-constants";
import { assignableRoles } from "@/lib/assignable-roles";
import { executePlan } from "@/lib/bulk-actions.server";

const STAGES: readonly string[] = Constants.public.Enums.match_stage;

/** Just enough of the client for one candidate_assign plan. */
function fakeAdmin(opts: { matchError?: string } = {}) {
  const inserts: Record<string, Array<Record<string, unknown>>> = {};
  const deletes: Array<{ table: string; id: unknown }> = [];
  const single: Record<string, unknown> = {
    bulk_action_plans: {
      id: "plan",
      actor_user_id: "staff",
      kind: "candidate_assign",
      params: { kind: "candidate_assign", candidate_profile_ids: ["cand"], position_id: "role" },
      rows: [{ id: "cand", label: "Ada", context: "Role", eligible: true, changes: [] }],
      expires_at: new Date(Date.now() + 60_000).toISOString(),
      result: null,
    },
    positions: { id: "role", organization_id: "org" },
    candidate_profiles: { current_cv_file_id: "cv" },
    applications: { id: "app" },
  };
  const from = (table: string) => {
    let error: { message: string } | null = null;
    let deleting = false;
    const q = {
      select: () => q,
      update: () => q,
      delete: () => {
        deleting = true;
        return q;
      },
      insert: (row: Record<string, unknown>) => {
        (inserts[table] ??= []).push(row);
        if (table === "candidate_matches" && opts.matchError) error = { message: opts.matchError };
        return q;
      },
      eq: (_col: string, id: unknown) => {
        if (deleting) deletes.push({ table, id });
        return q;
      },
      single: async () => ({ data: single[table] ?? null, error }),
      maybeSingle: async () => ({ data: single[table] ?? null, error }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error }).then(ok),
    };
    return q;
  };
  return { admin: { from }, inserts, deletes };
}

describe("bulk stages", () => {
  it("are all stages the database accepts", () => {
    for (const stage of [...BULK_STAGES, ASSIGN_STAGE]) expect(STAGES).toContain(stage);
  });
});

describe("assign to role", () => {
  it("creates a hidden, new match with the candidate's CV, and never as a form application", async () => {
    const { admin, inserts, deletes } = fakeAdmin();
    const out = await executePlan(admin, "staff", "plan");
    expect(out).toMatchObject({ succeeded: 1, failed: 0 });
    expect(inserts.applications).toEqual([
      expect.objectContaining({ source: "admin_assignment", cv_file_id: "cv" }),
    ]);
    expect(inserts.candidate_matches).toEqual([
      expect.objectContaining({
        stage: "new",
        client_visibility: "hidden",
        admin_status: "pending",
      }),
    ]);
    expect(deletes).toEqual([]);
  });

  it("takes the application back when the match is refused", async () => {
    const { admin, deletes } = fakeAdmin({ matchError: "refused" });
    const out = await executePlan(admin, "staff", "plan");
    expect(out).toMatchObject({ succeeded: 0, failed: 1 });
    expect(out.results[0]?.error).toBe("refused");
    expect(deletes).toEqual([{ table: "applications", id: "app" }]);
  });
});

describe("assignable roles", () => {
  it("offers active roles only, with the client's name", () => {
    expect(
      assignableRoles([
        { id: "2", title: "General Counsel", status: "active", organizations: { name: "Acme" } },
        { id: "1", title: "Billing Manager", status: "active", organizations: null },
        { id: "3", title: "Old role", status: "closed", organizations: { name: "Acme" } },
        { id: "4", title: "Draft role", status: "draft", organizations: { name: "Acme" } },
      ]),
    ).toEqual([
      { id: "1", title: "Billing Manager" },
      { id: "2", title: "General Counsel · Acme" },
    ]);
  });
});
