import { describe, expect, it } from "vitest";
import { badgeFrom } from "@/components/notification-bell";

describe("bell badge keeps the last known count while the list loads", () => {
  it("prefers the fresh count", () => {
    expect(badgeFrom({ rows: 2, critical: 0, attention: 1 }, { rows: 9, critical: 1, attention: 3 })).toEqual({
      rows: 2,
      critical: 0,
      attention: 1,
    });
    expect(badgeFrom({ rows: 0, critical: 0, attention: 0 }, { rows: 9, critical: 1, attention: 3 })?.rows).toBe(0);
  });
  it("falls back to the remembered count, and to nothing without one", () => {
    expect(badgeFrom(null, { rows: 5, critical: 0, attention: 0 })?.rows).toBe(5);
    expect(badgeFrom(null, null)).toBeNull();
    expect(badgeFrom(null, { rows: -1, critical: 0, attention: 0 } as never)).toBeNull();
  });
});
