import { describe, it, expect, vi } from "vitest";

// Runs against an in-memory database: the handler's behaviour is what is under
// test, and a test must never write into a live workspace.
const fx = vi.hoisted(() => {
  const orgId = "0c86fa1b-94ee-46b8-9a11-a42cee39bfed";
  const otherOrgId = "9b0e7c1d-2f4a-4c3b-8d5e-6f7a8b9c0d1e";
  const clientId = "1fa5f7ca-da0c-4b88-ae73-a87ef20d35be";
  const staffId = "e60fd0fc-3f4d-4911-b469-c672ca0ca369";
  const convo = {
    organization_id: orgId,
    subject: null,
    scope: "organization",
    position_id: null,
    candidate_match_id: null,
  };
  const now = Date.now();
  const at = (msAgo: number) => new Date(now - msAgo).toISOString();
  return {
    orgId,
    clientId,
    tables: {
      messages: [
        {
          id: "a1",
          conversation_id: "c1",
          sender_user_id: clientId,
          body: "MESSAGE 1 (HISTORY TEST)",
          created_at: at(10000),
          conversations: convo,
        },
        {
          id: "a2",
          conversation_id: "c1",
          sender_user_id: staffId,
          body: "MESSAGE 2 (HISTORY TEST)",
          created_at: at(5000),
          conversations: convo,
        },
        {
          id: "a3",
          conversation_id: "c1",
          sender_user_id: clientId,
          body: "MESSAGE 3 (HISTORY TEST)",
          created_at: at(1000),
          conversations: convo,
        },
        // Another account's message must never appear in this account's log.
        {
          id: "z9",
          conversation_id: "c2",
          sender_user_id: staffId,
          body: "OTHER ORG",
          created_at: at(500),
          conversations: { ...convo, organization_id: otherOrgId },
        },
      ],
      memberships: [
        {
          id: "mem1",
          user_id: clientId,
          organization_id: orgId,
          status: "active",
          role: "client_admin",
        },
        {
          id: "mem2",
          user_id: staffId,
          organization_id: orgId,
          status: "active",
          role: "platform_admin",
        },
      ],
      profiles: [
        { auth_user_id: clientId, full_name: "Demo Client Admin", email: "client@example.com" },
        { auth_user_id: staffId, full_name: "Staff Member", email: "staff@example.com" },
      ],
    },
  };
});

vi.mock("@/integrations/supabase/client.server", async () => {
  const { createFakeSupabase } = await import("./helpers/fake-supabase");
  return { supabaseAdmin: createFakeSupabase(fx.tables) };
});

describe("Message History Log", () => {
  it("should list individual messages across threads in chronological order", async () => {
    const { createFakeSupabase } = await import("./helpers/fake-supabase");
    const { _listMessageHistoryHandler } = await import("../conversations.functions");
    const result = await _listMessageHistoryHandler({
      data: { orgId: fx.orgId, page: 1, pageSize: 50 },
      context: { supabase: createFakeSupabase(fx.tables), userId: fx.clientId },
    });

    // Newest first, as the handler returns them, with no re-sorting here.
    expect(result.items.map((m) => m.body)).toEqual([
      "MESSAGE 3 (HISTORY TEST)",
      "MESSAGE 2 (HISTORY TEST)",
      "MESSAGE 1 (HISTORY TEST)",
    ]);
    expect(result.total).toBe(3);
    expect(result.items[1].sender_side).toBe("taasflow");
    expect(result.items[0].mine).toBe(true);
  });

  it("pages through the log without repeating or dropping a message", async () => {
    const { createFakeSupabase } = await import("./helpers/fake-supabase");
    const { _listMessageHistoryHandler } = await import("../conversations.functions");
    const ctx = { supabase: createFakeSupabase(fx.tables), userId: fx.clientId };
    const p1 = await _listMessageHistoryHandler({
      data: { orgId: fx.orgId, page: 1, pageSize: 2 },
      context: ctx,
    });
    const p2 = await _listMessageHistoryHandler({
      data: { orgId: fx.orgId, page: 2, pageSize: 2 },
      context: ctx,
    });
    expect([...p1.items, ...p2.items].map((m) => m.id)).toEqual(["a3", "a2", "a1"]);
  });
});
