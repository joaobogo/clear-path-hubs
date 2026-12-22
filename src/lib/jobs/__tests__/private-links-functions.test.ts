import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const state = vi.hoisted(() => ({ staff: true, link: null as Record<string, unknown> | null, audit: vi.fn(), visibility: "private" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder,
    handler: (handler: (arg: unknown) => unknown) => (arg: { data: unknown }) => handler({ ...arg, context: { supabase: client(), userId: "staff-id" } }) };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: () => {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/public-api/server-fn-guard", () => ({ throttlePublicFn: () => {} }));
vi.mock("@/lib/admin.functions", () => ({ writeAudit: state.audit }));

import { getPositionPrivateLink, managePositionPrivateLink } from "../private-links.functions";
import { resolvePrivatePositionId } from "../private-link.server";
const ID = "aa000000-0000-4000-8000-000000000001";
function client() {
  return {
    rpc: async () => ({ data: state.staff, error: null }),
    from(table: string) {
      let token: string | undefined;
      const q = {
        select: () => q,
        eq(key: string, value: string) { if (key === "token") token = value; return q; },
        insert(values: Record<string, unknown>) { state.link = { ...values, enabled: true }; return q; },
        update(values: Record<string, unknown>) { state.link = { ...state.link, ...values }; return q; },
        maybeSingle: async () => ({ data: table === "positions"
          ? { id: ID, status: "active", visibility: state.visibility, organization_id: ID, is_test_record: false, organizations: { name: "Client", is_test_record: false, is_demo: false } }
          : token && token !== state.link?.token ? null : state.link, error: null }),
        single: async () => ({ data: state.link, error: null }),
      };
      return q;
    },
  } as unknown as SupabaseClient<Database>;
}
beforeEach(() => { state.staff = true; state.visibility = "private"; state.link = null; state.audit.mockReset(); });
it("client members cannot read link records through the server function", async () => { state.staff = false; await expect(getPositionPrivateLink({ data: { position_id: ID } })).rejects.toThrow("Not permitted"); });
it("client members cannot create links", async () => { state.staff = false; await expect(managePositionPrivateLink({ data: { position_id: ID, action: "create" } })).rejects.toThrow("Not permitted"); expect(state.link).toBeNull(); });
it("staff create, disable and replace links without changing a role", async () => {
  const original = await managePositionPrivateLink({ data: { position_id: ID, action: "create" } });
  expect(original?.enabled).toBe(true);
  const token = original?.token;
  expect(token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
  expect(await resolvePrivatePositionId(token, client())).toBe(ID);
  await managePositionPrivateLink({ data: { position_id: ID, action: "disable" } });
  expect(await resolvePrivatePositionId(token, client())).toBeNull();
  const next = await managePositionPrivateLink({ data: { position_id: ID, action: "replace" } });
  expect(next?.token).not.toBe(token);
  expect(await resolvePrivatePositionId(token, client())).toBeNull();
  expect(await resolvePrivatePositionId(next?.token, client())).toBe(ID);
  expect(state.audit.mock.calls.map((args) => args[0].action)).toEqual(["private_link_create", "private_link_disable", "private_link_replace"]);
  expect(JSON.stringify(state.audit.mock.calls)).not.toContain(token);
  expect(JSON.stringify(state.audit.mock.calls)).not.toContain(next?.token);
});
it("staff cannot create a private link on a public role", async () => { state.visibility = "public"; await expect(managePositionPrivateLink({ data: { position_id: ID, action: "create" } })).rejects.toThrow("Private links are available only for private roles."); expect(state.link).toBeNull(); });
