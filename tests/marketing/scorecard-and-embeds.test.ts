import { describe, expect, it } from "vitest";
import { SCORECARD_TEMPLATES, weightedScore } from "@/content/scorecard-templates";
import { readBlogFaq, splitBlogEmbeds } from "@/components/marketing/blog-embeds";

describe("weightedScore", () => {
  it("is null until every criterion is scored", () => {
    const c = [
      { id: "a", weight: 3 as const },
      { id: "b", weight: 1 as const },
    ];
    expect(weightedScore(c, { a: 4 })).toBeNull();
  });

  it("weights each score and rounds to one decimal", () => {
    const legal = SCORECARD_TEMPLATES.find((t) => t.id === "legal")!;
    const scores = Object.fromEntries(legal.criteria.map((c, i) => [c.id, [4, 3, 5, 3, 4][i]]));
    // (4×3 + 3×3 + 5×2 + 3×2 + 4×2) / 12 = 45 / 12 = 3.75 → 3.8
    expect(weightedScore(legal.criteria, scores)).toBe(3.8);
  });

  it("matches the worked example in the post (sales: 38 / 11 = 3.5)", () => {
    const sales = SCORECARD_TEMPLATES.find((t) => t.id === "sales")!;
    const scores = Object.fromEntries(sales.criteria.map((c, i) => [c.id, [4, 3, 4, 2, 5][i]]));
    expect(weightedScore(sales.criteria, scores)).toBe(3.5);
  });
});

describe("scorecard templates", () => {
  it("give every criterion a question and 1/3/5 anchors, with unique ids", () => {
    for (const t of SCORECARD_TEMPLATES) {
      const ids = new Set(t.criteria.map((c) => c.id));
      expect(ids.size).toBe(t.criteria.length);
      for (const c of t.criteria) {
        expect(c.question.trim()).not.toBe("");
        expect(c.anchors[1] && c.anchors[3] && c.anchors[5]).toBeTruthy();
      }
    }
  });

  it("never use culture fit or a protected characteristic as a criterion", () => {
    const text = JSON.stringify(SCORECARD_TEMPLATES).toLowerCase();
    for (const banned of ["culture fit", "age", "family", "accent", "appearance", "nationality"]) {
      expect(text).not.toMatch(new RegExp(`\\b${banned}\\b`));
    }
  });
});

describe("blog embeds", () => {
  it("splits on embed markers that sit on their own line", () => {
    const parts = splitBlogEmbeds("Intro\n\n[[embed:scorecard-builder]]\n\nOutro");
    expect(parts.map((p) => p.kind)).toEqual(["md", "embed", "md"]);
    expect(parts[1]).toEqual({ kind: "embed", name: "scorecard-builder" });
  });

  it("leaves inline markers as text", () => {
    expect(splitBlogEmbeds("See [[embed:scorecard-builder]] here")).toHaveLength(1);
  });

  it("keeps only well-formed FAQ pairs", () => {
    expect(readBlogFaq({ faq: [{ q: "Q", a: "A" }, { q: "", a: "x" }, { q: 1 }] })).toEqual([
      { q: "Q", a: "A" },
    ]);
    expect(readBlogFaq({})).toEqual([]);
  });
});
