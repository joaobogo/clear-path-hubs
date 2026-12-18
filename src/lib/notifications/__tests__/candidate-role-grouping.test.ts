import { describe, expect, it } from "vitest";
import {
  matchIdsNeedingRole,
  notificationPositionId,
  withMatchRoles,
} from "@/lib/notifications/notification-position";
import {
  groupHeadline,
  groupNotifications,
  type NotificationRecord,
} from "@/lib/notifications/notification-tiers";

const ROLE_A = "11111111-1111-4111-8111-111111111111";
const ROLE_B = "22222222-2222-4222-8222-222222222222";

function delivered(i: number, extra: Partial<NotificationRecord> = {}): NotificationRecord {
  return {
    id: `n${i}`,
    event_type: "candidate_published",
    title: "New candidate delivered",
    body: "A vetted candidate is available in your workspace.",
    link_path: "/client/candidates",
    read_at: null,
    created_at: `2026-12-1${i % 9}T10:00:00.000Z`,
    entity_type: "candidate_match",
    entity_id: `match-${i}`,
    audience: "client",
    ...extra,
  };
}

describe("finding the role of a candidate notification", () => {
  it("asks for the role of each candidate match once, and only when unknown", () => {
    const rows = [
      delivered(1),
      delivered(2),
      delivered(3, { entity_id: "match-1" }),
      delivered(4, { position_id: ROLE_A }),
      delivered(5, { entity_type: "position", entity_id: ROLE_B }),
    ];
    expect(matchIdsNeedingRole(rows)).toEqual(["match-1", "match-2"]);
  });

  it("adds the role found for each match", () => {
    const rows = withMatchRoles([delivered(1), delivered(2)], new Map([["match-1", ROLE_A]]));
    expect(rows.map(notificationPositionId)).toEqual([ROLE_A, null]);
  });
});

describe("new candidates are grouped by role and name it", () => {
  it("15 deliveries for one role read as one row with a count", () => {
    const items = Array.from({ length: 15 }, (_, i) =>
      delivered(i, { position_id: ROLE_A, role_title: "Senior Full-Stack Engineer" }),
    );
    const groups = groupNotifications(items);
    expect(groups).toHaveLength(1);
    const h = groupHeadline(groups[0]!);
    expect(h.title).toBe("15 new candidates for Senior Full-Stack Engineer");
    expect(h.count).toBe(15);
  });

  it("different roles stay apart, and one delivery names its role without a pill", () => {
    const items = [
      delivered(1, { position_id: ROLE_A, role_title: "Data Engineer" }),
      delivered(2, { position_id: ROLE_A, role_title: "Data Engineer" }),
      delivered(3, { position_id: ROLE_B, role_title: "Designer" }),
    ];
    const heads = groupNotifications(items).map(groupHeadline);
    expect(heads.map((h) => h.title).sort()).toEqual([
      "2 new candidates for Data Engineer",
      "New candidate for Designer",
    ]);
    expect(heads.find((h) => h.title.endsWith("Designer"))!.count).toBeNull();
  });

  it("new rows written with the role as their entity group the same way", () => {
    const items = [
      delivered(1, { entity_type: "position", entity_id: ROLE_A, role_title: "Designer" }),
      delivered(2, { entity_type: "position", entity_id: ROLE_A, role_title: "Designer" }),
    ];
    const groups = groupNotifications(items);
    expect(groups).toHaveLength(1);
    expect(groupHeadline(groups[0]!).title).toBe("2 new candidates for Designer");
  });

  it("without a known role, still counts instead of repeating the line", () => {
    const groups = groupNotifications([delivered(1), delivered(2)]);
    // No role: each match is its own subject, so nothing is merged wrongly.
    expect(groups).toHaveLength(2);
    expect(groupHeadline(groups[0]!).title).toBe("New candidate delivered");
  });

  it("other events keep their own copy and grouping", () => {
    const items: NotificationRecord[] = [
      delivered(1, { event_type: "interview_scheduled", title: "Interview recorded", position_id: ROLE_A }),
      delivered(2, { event_type: "interview_scheduled", title: "Interview recorded", position_id: ROLE_A }),
    ];
    const groups = groupNotifications(items);
    expect(groups).toHaveLength(2);
    expect(groupHeadline(groups[0]!)).toMatchObject({ title: "Interview recorded", count: null });
  });

  it("a candidate's own notifications are never regrouped or reworded", () => {
    const items = [
      delivered(1, { audience: "candidate", title: "You are under consideration", position_id: ROLE_A, role_title: "Designer" }),
      delivered(2, { audience: "candidate", title: "You are under consideration", position_id: ROLE_A, role_title: "Designer" }),
    ];
    const groups = groupNotifications(items);
    expect(groups).toHaveLength(2);
    expect(groupHeadline(groups[0]!).title).toBe("You are under consideration");
  });
});
