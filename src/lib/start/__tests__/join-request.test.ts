import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  WORKSPACE_EXISTS_COPY,
  domainToCheck,
  joinRequestNotification,
  joinRequestScope,
  requesterLabel,
} from "../join-request";
import {
  checkCompanyWorkspaceHandler,
  requestToJoinWorkspaceHandler,
} from "../join-request.functions";
import { WorkspaceExistsCard } from "@/components/start/workspace-exists-card";

/** A tiny in-memory stand-in for the supabase admin client. */
function fakeAdmin(seed: {
  organizations?: Array<{ id: string; domain: string }>;
  memberships?: Array<{ user_id: string; organization_id?: string; role: string; status: string }>;
}) {
  const tables: Record<string, Array<Record<string, unknown>>> = {
    organizations: [...(seed.organizations ?? [])],
    memberships: [...(seed.memberships ?? [])],
    notification_events: [],
    notifications: [],
    notification_deliveries: [],
  };
  let seq = 0;
  const from = (table: string) => {
    const filters: Array<(r: Record<string, unknown>) => boolean> = [];
    let pending: Array<Record<string, unknown>> | null = null;
    const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
      limit: async (n: number) => ({ data: rows().slice(0, n), error: null }),
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      single: async () => ({ data: pending?.[0] ?? null, error: null }),
      then: (resolve: (v: { data: unknown; error: null }) => unknown) =>
        resolve({ data: rows(), error: null }),
      insert: (v: Record<string, unknown> | Array<Record<string, unknown>>) => {
        pending = (Array.isArray(v) ? v : [v]).map((r) => ({ id: `id-${++seq}`, ...r }));
        tables[table].push(...pending);
        return q;
      },
      upsert: (v: Array<Record<string, unknown>>) => {
        pending = v.map((r) => ({ id: `id-${++seq}`, ...r }));
        tables[table].push(...pending);
        return Object.assign(Promise.resolve({ data: pending, error: null }), {
          select: async () => ({ data: pending, error: null }),
        });
      },
    };
    return q;
  };
  return { from, tables };
}

const ORG = "11111111-1111-1111-1111-111111111111";

describe("domainToCheck", () => {
  it("checks company domains only, once the address is complete", () => {
    expect(domainToCheck("Jane@Acme.com ")).toBe("acme.com");
    expect(domainToCheck("jane@gmail.com")).toBeNull();
    expect(domainToCheck("jane@acme")).toBeNull();
    expect(domainToCheck("jane@")).toBeNull();
    expect(domainToCheck("")).toBeNull();
  });
});

describe("join request copy", () => {
  it("names the person and their email for the admins, never anything else", () => {
    expect(requesterLabel({ firstName: "Jane", lastName: " Doe ", email: "Jane@Acme.com" })).toBe(
      "Jane Doe (jane@acme.com)",
    );
    expect(requesterLabel({ email: "jane@acme.com" })).toBe("jane@acme.com");
    const n = joinRequestNotification({ firstName: "Jane", email: "jane@acme.com" });
    expect(n.title).toBe("Jane (jane@acme.com) asked to join your workspace");
    expect(n.body).toMatch(/invite them from Team/);
  });

  it("one scope per person per workspace, case-insensitive", () => {
    expect(joinRequestScope(ORG, "Jane@Acme.com")).toBe(joinRequestScope(ORG, "jane@acme.com"));
  });

  it("the card never names a company and offers both actions", () => {
    const html = renderToStaticMarkup(
      createElement(WorkspaceExistsCard, {
        state: "idle",
        onRequest: () => {},
        onDifferentEmail: () => {},
      }),
    );
    expect(html).toContain(WORKSPACE_EXISTS_COPY.request);
    expect(html).toContain(WORKSPACE_EXISTS_COPY.differentEmail);
    expect(html).not.toContain("text-destructive");
    const sent = renderToStaticMarkup(
      createElement(WorkspaceExistsCard, {
        state: "sent",
        onRequest: () => {},
        onDifferentEmail: () => {},
      }),
    );
    expect(sent).toContain(WORKSPACE_EXISTS_COPY.sent);
    expect(sent).not.toContain(WORKSPACE_EXISTS_COPY.request);
  });
});

describe("checkCompanyWorkspaceHandler", () => {
  const admin = fakeAdmin({ organizations: [{ id: ORG, domain: "acme.com" }] });
  it("answers a boolean for the typed email's domain", async () => {
    expect(await checkCompanyWorkspaceHandler(admin, "jane@acme.com")).toEqual({ exists: true });
    expect(await checkCompanyWorkspaceHandler(admin, "jane@other.com")).toEqual({ exists: false });
  });
  it("never looks up free mail", async () => {
    const free = fakeAdmin({ organizations: [{ id: ORG, domain: "gmail.com" }] });
    expect(await checkCompanyWorkspaceHandler(free, "jane@gmail.com")).toEqual({ exists: false });
  });
});

describe("requestToJoinWorkspaceHandler", () => {
  const seed = {
    organizations: [{ id: ORG, domain: "acme.com" }],
    memberships: [
      { user_id: "admin-1", organization_id: ORG, role: "client_admin", status: "active" },
      { user_id: "admin-2", organization_id: ORG, role: "client_admin", status: "removed" },
      { user_id: "viewer-1", organization_id: ORG, role: "client_viewer", status: "active" },
      { user_id: "staff-1", role: "platform_admin", status: "active" },
    ],
  };

  it("notifies the active client admins in the app, once", async () => {
    const admin = fakeAdmin(seed);
    const data = { email: "jane@acme.com", firstName: "Jane", lastName: "Doe" };
    expect(await requestToJoinWorkspaceHandler(admin, data)).toEqual({
      outcome: "sent",
      notified: 1,
    });
    expect(admin.tables.notifications).toHaveLength(1);
    const n = admin.tables.notifications[0];
    expect(n).toMatchObject({
      recipient_user_id: "admin-1",
      audience: "client",
      organization_id: ORG,
      event_type: "approval_needed",
      link_path: "/client/account?tab=team",
    });
    expect(admin.tables.notification_deliveries).toEqual([
      expect.objectContaining({ channel: "in_app", status: "delivered" }),
    ]);
    // A second click is a no-op, not a second notification.
    expect(await requestToJoinWorkspaceHandler(admin, data)).toEqual({
      outcome: "already_requested",
      notified: 0,
    });
    expect(admin.tables.notifications).toHaveLength(1);
  });

  it("falls back to TaaSFlow staff when the workspace has no active admin", async () => {
    const admin = fakeAdmin({
      ...seed,
      memberships: seed.memberships.filter((m) => m.user_id !== "admin-1"),
    });
    const res = await requestToJoinWorkspaceHandler(admin, {
      email: "jane@acme.com",
      firstName: "",
      lastName: "",
    });
    expect(res).toEqual({ outcome: "no_admin", notified: 1 });
    expect(admin.tables.notifications[0]).toMatchObject({
      recipient_user_id: "staff-1",
      audience: "admin",
      link_path: `/admin/clients/${ORG}`,
    });
  });

  it("does nothing for a domain without a workspace", async () => {
    const admin = fakeAdmin(seed);
    const res = await requestToJoinWorkspaceHandler(admin, {
      email: "jane@other.com",
      firstName: "",
      lastName: "",
    });
    expect(res.outcome).toBe("no_workspace");
    expect(admin.tables.notification_events).toHaveLength(0);
  });
});
