import { describe, expect, it } from "vitest";
import {
  newSinceLastVisit,
  readSeen,
  markSeen,
  seenKey,
  revealSteps,
  ringOffset,
  RING_C,
  revealHeadline,
} from "@/lib/client/scoring-reveal";
import { listeningNumbers, topTitle } from "@/lib/client/listening-strip";
import { nextIndex, isTypingTarget } from "@/lib/client/list-keyboard";

const row = (id: string, at: string | null, published = true) => ({ match_id: id, delivered_at: at, published });

describe("Screen 7 · newSinceLastVisit", () => {
  const since = Date.parse("2026-12-10T00:00:00Z");
  const rows = [
    row("old", "2026-12-09T00:00:00Z"),
    row("b", "2026-12-12T00:00:00Z"),
    row("a", "2026-12-11T00:00:00Z"),
    row("hidden", "2026-12-12T00:00:00Z", false),
    row("none", null),
    row("seen", "2026-12-13T00:00:00Z"),
  ];
  it("keeps only published, delivered after the visit, unseen, oldest first", () => {
    expect(newSinceLastVisit(rows, since, new Set(["seen"])).map((r) => r.match_id)).toEqual(["a", "b"]);
  });
  it("shows nothing without a last visit", () => {
    expect(newSinceLastVisit(rows, null, new Set())).toEqual([]);
    expect(newSinceLastVisit(rows, Number.NaN, new Set())).toEqual([]);
  });
});

describe("Screen 7 · plays once per user", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("records and reads the seen flag", () => {
    const s = mem();
    const k = seenKey("u1", "o1");
    expect(k).toBe("client:revealSeen:u1:o1");
    expect(readSeen(s, k)).toEqual(new Set());
    expect(markSeen(s, k, "m1")).toBe(true);
    expect(readSeen(s, k)).toEqual(new Set(["m1"]));
  });
  it("returns null / false when storage fails, so the static view shows", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readSeen(broken, "k")).toBeNull();
    expect(markSeen(broken, "k", "m")).toBe(false);
    expect(readSeen(null, "k")).toBeNull();
  });
  it("ignores garbage in storage", () => {
    expect(readSeen({ getItem: () => "{bad" }, "k")).toBeNull();
    expect(readSeen({ getItem: () => '["a",3]' }, "k")).toEqual(new Set(["a"]));
  });
});

describe("Screen 7 · steps use stored times only", () => {
  it("adds the application and done steps with a time, nothing else", () => {
    const steps = revealSteps({
      source_trace: { applied_at: "2026-12-11T09:00:00Z", source_label: "LinkedIn" },
      review_timeline: {
        steps: [
          { key: "parsed", label: "Parsed", status: "done", at: "2026-12-11T09:01:00Z" },
          { key: "scored", label: "Scored", status: "done", at: null },
          { key: "reviewed", label: "Reviewed", status: "pending", at: "2026-12-11T09:05:00Z" },
        ],
      },
    } as never);
    expect(steps.map((s) => s.key)).toEqual(["received", "parsed"]);
    expect(steps[0].label).toBe("Candidate received · LinkedIn");
  });
  it("shows no steps when nothing is stored", () => {
    expect(revealSteps({ source_trace: null, review_timeline: null } as never)).toEqual([]);
  });
});

describe("Screen 7 · ring and headline", () => {
  it("ring offset follows the score and clamps", () => {
    expect(ringOffset(100)).toBe(0);
    expect(ringOffset(0)).toBeCloseTo(RING_C);
    expect(ringOffset(150)).toBe(0);
    expect(ringOffset(null)).toBeCloseTo(RING_C);
    expect(ringOffset(50)).toBeCloseTo(RING_C / 2);
  });
  it("maps fit codes to plain wording", () => {
    expect(revealHeadline("strong_fit", true)).toBe("A new strong fit for your role.");
    expect(revealHeadline("worth_considering", true)).toMatch(/worth considering/);
    expect(revealHeadline("not_a_fit", true)).toBe("A new candidate for your role.");
    expect(revealHeadline("strong_fit", false)).toMatch(/scoring/);
  });
});

describe("Screen 6 · listening strip", () => {
  it("omits outreach numbers without a role spine", () => {
    const n = listeningNumbers({ rows: [{ score: 80 }, { score: null, human_review: { reviewed: true } }], spineRole: null });
    expect(n.map((x) => [x.key, x.value])).toEqual([
      ["scored", 1],
      ["reviewed", 1],
    ]);
  });
  it("shows at most four, outreach first", () => {
    const n = listeningNumbers({ rows: [], spineRole: { people_contacted: 120, people_replied: 9 } });
    expect(n.map((x) => x.key)).toEqual(["reached", "replies", "scored"]);
  });
  it("shows nothing with no sources", () => {
    expect(listeningNumbers({ rows: null, spineRole: {} })).toEqual([]);
  });
  it("title needs a role and candidates", () => {
    expect(topTitle(6, "Senior IP Attorney")).toBe("Your top 6 · Senior IP Attorney");
    expect(topTitle(0, "X")).toBeNull();
    expect(topTitle(3, null)).toBeNull();
    expect(topTitle(15, "Senior Engineer", 1)).toBe("Your 15 candidates · Senior Engineer");
  });
});

describe("9B · J / K keys", () => {
  it("moves within bounds and starts at the first", () => {
    expect(nextIndex("j", -1, 3)).toBe(0);
    expect(nextIndex("j", 0, 3)).toBe(1);
    expect(nextIndex("j", 2, 3)).toBe(2);
    expect(nextIndex("k", 2, 3)).toBe(1);
    expect(nextIndex("k", 0, 3)).toBe(0);
    expect(nextIndex("x", 0, 3)).toBeNull();
    expect(nextIndex("j", 0, 0)).toBeNull();
  });
  it("ignores keys while typing", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as never)).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as never)).toBe(true);
    expect(isTypingTarget({ tagName: "A" } as never)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
