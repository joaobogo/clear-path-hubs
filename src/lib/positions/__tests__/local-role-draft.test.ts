import { describe, expect, it } from "vitest";
import {
  parseStoredRoleDraft,
  roleDraftStorageKey,
  shouldOfferStoredRoleDraft,
  stableStringify,
} from "@/lib/positions/local-role-draft";

const saved = { title: "Ops Manager", must_have_skills: ["Excel"], headcount: 1 };

describe("local role draft", () => {
  it("keeps the storage key the editor has always used", () => {
    expect(roleDraftStorageKey("abc")).toBe("taasflow.position-draft.abc");
  });

  it("reads a stored copy and ignores anything unreadable", () => {
    expect(parseStoredRoleDraft(JSON.stringify({ savedAt: 5, state: saved }))).toEqual({
      savedAt: 5,
      state: saved,
    });
    expect(parseStoredRoleDraft(null)).toBeNull();
    expect(parseStoredRoleDraft("{not json")).toBeNull();
    expect(parseStoredRoleDraft(JSON.stringify({ savedAt: 5 }))).toBeNull();
    expect(parseStoredRoleDraft(JSON.stringify({ state: saved }))?.savedAt).toBe(0);
  });

  it("compares forms whatever their key order", () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: [3] } })).toBe(
      stableStringify({ a: { c: [3], d: 2 }, b: 1 }),
    );
  });

  it("does not offer a copy that matches the saved role", () => {
    const draft = {
      savedAt: Date.parse("2026-12-18T12:00:00Z"),
      state: { headcount: 1, must_have_skills: ["Excel"], title: "Ops Manager" },
    };
    expect(
      shouldOfferStoredRoleDraft({ draft, saved, roleUpdatedAt: "2026-12-18T10:00:00Z" }),
    ).toBe(false);
  });

  it("does not offer a copy older than the role's last save", () => {
    const draft = {
      savedAt: Date.parse("2026-12-18T09:59:00Z"),
      state: { ...saved, title: "Ops Lead" },
    };
    expect(
      shouldOfferStoredRoleDraft({ draft, saved, roleUpdatedAt: "2026-12-18T10:00:00Z" }),
    ).toBe(false);
    // A copy with no time at all cannot be shown to be newer.
    expect(
      shouldOfferStoredRoleDraft({
        draft: { ...draft, savedAt: 0 },
        saved,
        roleUpdatedAt: "2026-12-18T10:00:00Z",
      }),
    ).toBe(false);
  });

  it("offers unsaved edits made after the last save", () => {
    const draft = {
      savedAt: Date.parse("2026-12-18T10:05:00Z"),
      state: { ...saved, title: "Ops Lead" },
    };
    expect(
      shouldOfferStoredRoleDraft({ draft, saved, roleUpdatedAt: "2026-12-18T10:00:00Z" }),
    ).toBe(true);
    // Without a record date, a different copy is still offered.
    expect(shouldOfferStoredRoleDraft({ draft, saved, roleUpdatedAt: null })).toBe(true);
  });

  it("offers nothing when there is no copy", () => {
    expect(shouldOfferStoredRoleDraft({ draft: null, saved })).toBe(false);
  });
});
