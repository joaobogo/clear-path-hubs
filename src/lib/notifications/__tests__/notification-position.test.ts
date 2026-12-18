import { describe, expect, it } from "vitest";
import {
  notificationPositionId,
  referencedPositionIds,
  withoutDeletedRoles,
} from "@/lib/notifications/notification-position";
import { groupNotifications, type NotificationRecord } from "@/lib/notifications/notification-tiers";

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";

const n = (id: string, over: Partial<NotificationRecord> = {}): NotificationRecord => ({
  id,
  event_type: "position_updated",
  title: "Role blueprint ready — Lifecycle test A",
  body: null,
  link_path: `/client/positions/${A}`,
  read_at: null,
  created_at: `2026-12-18T10:00:0${id.slice(-1)}Z`,
  entity_type: null,
  entity_id: null,
  ...over,
});

describe("notificationPositionId", () => {
  it("reads the role from the entity, then from the link", () => {
    expect(notificationPositionId({ entity_type: "position", entity_id: B })).toBe(B);
    expect(notificationPositionId({ link_path: `/client/positions/${A}` })).toBe(A);
    expect(notificationPositionId({ link_path: `/client/positions/${A}/edit?step=2` })).toBe(A);
    expect(notificationPositionId({ link_path: `/admin/positions/${A}` })).toBe(A);
  });

  it("is null for anything not about a role", () => {
    expect(notificationPositionId({ link_path: "/client/candidates/x" })).toBeNull();
    expect(notificationPositionId({ link_path: "/client/positions" })).toBeNull();
    expect(notificationPositionId({ entity_type: "candidate_match", entity_id: A })).toBeNull();
    expect(notificationPositionId({})).toBeNull();
  });
});

describe("withoutDeletedRoles (QA Review 3, finding 4)", () => {
  it("drops notifications about a role that no longer exists, keeps the rest", () => {
    const rows = [
      n("n1"),
      n("n2", { link_path: `/client/positions/${B}` }),
      n("n3", { link_path: "/client/messages" }),
    ];
    expect(referencedPositionIds(rows).sort()).toEqual([A, B].sort());
    const kept = withoutDeletedRoles(rows, new Set([B]));
    expect(kept.map((r) => r.id)).toEqual(["n2", "n3"]);
  });
});

describe("grouping by role", () => {
  it("repeats about one role are one row; different roles stay apart", () => {
    const groups = groupNotifications([
      n("n1"),
      n("n2"),
      n("n3"),
      n("n4", {
        title: "Role blueprint ready — Lifecycle test B",
        link_path: `/client/positions/${B}`,
      }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.items.length).sort()).toEqual([1, 3]);
  });
});
