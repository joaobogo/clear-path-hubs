import { describe, it, expect, vi } from "vitest";

// Runs against an in-memory database: the handler's behaviour is what is under
// test, and a test must never write into a live workspace.
const fx = vi.hoisted(() => {
  const orgId = "0c86fa1b-94ee-46b8-9a11-a42cee39bfed";
  const clientId = "1fa5f7ca-da0c-4b88-ae73-a87ef20d35be";
  const staffId = "e60fd0fc-3f4d-4911-b469-c672ca0ca369";
  const convoId = "7d1c2a54-3b0e-4f43-9a51-0a2f3c6b9e01";
  const oldDate = new Date(Date.now() - 5 * 24 * 3600 * 1000);
  return {
    orgId,
    clientId,
    staffId,
    convoId,
    tables: {
      conversations: [
        {
          id: convoId,
          organization_id: orgId,
          scope: "organization",
          position_id: null,
          candidate_match_id: null,
          subject: "History Integrity Test",
          last_message_at: new Date().toISOString(),
        },
      ],
      messages: [
        {
          id: "m1",
          conversation_id: convoId,
          sender_user_id: clientId,
          body: "OLD CLIENT MESSAGE",
          created_at: oldDate.toISOString(),
          attachments: null,
        },
        {
          id: "m2",
          conversation_id: convoId,
          sender_user_id: staffId,
          body: "STAFF REPLY",
          created_at: new Date(oldDate.getTime() + 1000).toISOString(),
          attachments: null,
        },
        {
          id: "m3",
          conversation_id: convoId,
          sender_user_id: clientId,
          body: "RECENT CLIENT MESSAGE",
          created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          attachments: null,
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

describe("Messaging History Integrity", () => {
  it("should render all persisted client messages in their threads including old ones", async () => {
    const { createFakeSupabase } = await import("./helpers/fake-supabase");
    const { _getConversationHandler } = await import("../conversations.functions");
    const result = await _getConversationHandler({
      data: { conversationId: fx.convoId },
      context: { supabase: createFakeSupabase(fx.tables), userId: fx.clientId },
    });

    const inserted = result.messages.filter((m: { body: string }) =>
      ["OLD CLIENT MESSAGE", "STAFF REPLY", "RECENT CLIENT MESSAGE"].includes(m.body),
    );
    expect(inserted.length).toBe(3);

    // Returned oldest first, the old message included.
    expect(inserted.map((m: { body: string }) => m.body)).toEqual([
      "OLD CLIENT MESSAGE",
      "STAFF REPLY",
      "RECENT CLIENT MESSAGE",
    ]);

    const byBody = (b: string) => inserted.find((m: { body: string }) => m.body === b);
    expect(byBody("OLD CLIENT MESSAGE")?.sender_side).toBe("client");
    expect(byBody("STAFF REPLY")?.sender_side).toBe("taasflow");
    expect(byBody("RECENT CLIENT MESSAGE")?.sender_side).toBe("client");
    expect(byBody("OLD CLIENT MESSAGE")?.mine).toBe(true);
  });

  it("refuses a user with no active membership in the organisation", async () => {
    const { createFakeSupabase } = await import("./helpers/fake-supabase");
    const { _getConversationHandler } = await import("../conversations.functions");
    await expect(
      _getConversationHandler({
        data: { conversationId: fx.convoId },
        context: {
          supabase: createFakeSupabase(fx.tables),
          userId: "00000000-0000-0000-0000-000000000000",
        },
      }),
    ).rejects.toThrow("forbidden");
  });
});
