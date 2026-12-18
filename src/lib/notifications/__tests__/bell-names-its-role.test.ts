/**
 * Review 18 Dec, round 3, item 7: every alert in the bell names its role, and
 * a message the client already read in Messages is not unread in the bell.
 */
import { describe, expect, it } from "vitest";
import {
  notificationConversationId,
  roleLookupKey,
  roleLookups,
  withSubjectRoles,
  withThreadReads,
} from "@/lib/notifications/notification-position";
import {
  contextInitials,
  groupContextLabel,
  groupNotifications,
  titleWithContext,
  type NotificationRecord,
} from "@/lib/notifications/notification-tiers";

const ROLE = "11111111-1111-4111-8111-111111111111";
const THREAD = "33333333-3333-4333-8333-333333333333";

const row = (over: Partial<NotificationRecord>): NotificationRecord => ({
  id: "n1",
  event_type: "message_sent",
  title: "New message from TaaSFlow team",
  body: null,
  link_path: `/client/conversations/${THREAD}`,
  read_at: null,
  created_at: "2026-08-26T10:00:00.000Z",
  entity_type: "organization",
  entity_id: "org-1",
  audience: "client",
  ...over,
});

describe("role lookups", () => {
  it("finds the role through the conversation, the interview's match or the application", () => {
    const rows = [
      row({ id: "m" }),
      row({ id: "i", event_type: "interview_scheduled", title: "Interview recorded", link_path: "/client/candidates/x", entity_type: "candidate_match", entity_id: "match-1" }),
      row({ id: "a", event_type: "application_received", link_path: null, entity_type: "application", entity_id: "app-1" }),
      row({ id: "p", link_path: `/client/positions/${ROLE}` }),
    ];
    expect(roleLookups(rows)).toEqual({
      candidate_match: ["match-1"],
      application: ["app-1"],
      interview: [],
      conversation: [THREAD],
    });
    const found = withSubjectRoles(
      rows,
      new Map([
        [roleLookupKey("conversation", THREAD), ROLE],
        [roleLookupKey("candidate_match", "match-1"), ROLE],
      ]),
    );
    expect(found.map((r) => r.position_id ?? null)).toEqual([ROLE, ROLE, null, null]);
  });

  it("reads the conversation from a link", () => {
    expect(notificationConversationId({ link_path: `/client/conversations/${THREAD}?org=x` })).toBe(THREAD);
    expect(notificationConversationId({ link_path: "/client/conversations" })).toBeNull();
  });
});

describe("the row names its role, or the workspace", () => {
  it("uses the role title when every item shares one, else the workspace name", () => {
    const [withRole] = groupNotifications([row({ role_title: "Senior Full-Stack Engineer" })]);
    expect(groupContextLabel(withRole!, "Northwind Talent")).toBe("Senior Full-Stack Engineer");
    const [noRole] = groupNotifications([row({})]);
    expect(groupContextLabel(noRole!, "Northwind Talent")).toBe("Northwind Talent");
    expect(groupContextLabel(noRole!, null)).toBeNull();
  });

  it("adds it to the classic title once", () => {
    expect(titleWithContext("New message from TaaSFlow team", "Senior Full-Stack Engineer")).toBe(
      "New message from TaaSFlow team · Senior Full-Stack Engineer",
    );
    expect(
      titleWithContext("15 new candidates for Senior Full-Stack Engineer", "Senior Full-Stack Engineer"),
    ).toBe("15 new candidates for Senior Full-Stack Engineer");
    expect(titleWithContext("Interview recorded", null)).toBe("Interview recorded");
  });

  it("makes a two-letter avatar", () => {
    expect(contextInitials("Senior Full-Stack Engineer")).toBe("SF");
    expect(contextInitials("Head of Growth")).toBe("HG");
    expect(contextInitials("Northwind Talent")).toBe("NT");
    expect(contextInitials(null)).toBe("•");
  });
});

describe("bell and Messages agree on what is unread", () => {
  it("a message read in its thread after it arrived is read in the bell", () => {
    const reads = new Map([[THREAD, "2026-08-26T11:00:00.000Z"]]);
    const [after] = withThreadReads([row({})], reads);
    expect(after!.read_at).toBe("2026-08-26T11:00:00.000Z");
  });
  it("a message that arrived after the last read stays unread", () => {
    const reads = new Map([[THREAD, "2026-08-26T09:00:00.000Z"]]);
    expect(withThreadReads([row({})], reads)[0]!.read_at).toBeNull();
  });
  it("only message alerts follow the thread", () => {
    const reads = new Map([[THREAD, "2026-08-27T09:00:00.000Z"]]);
    expect(withThreadReads([row({ event_type: "candidate_published" })], reads)[0]!.read_at).toBeNull();
  });
  it("opening the thread marks its message alerts read on the server", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/lib/conversations.functions.ts", "utf8");
    const fn = src.slice(src.indexOf("export const markConversationRead"));
    expect(fn).toMatch(/from\("notifications"\)[\s\S]*eq\("event_type", "message_sent"\)[\s\S]*\/conversations\/\$\{data\.conversationId\}/);
  });
});
