import { describe, expect, it } from "vitest";
import { isKeywordRun, renderQuote } from "@/lib/evidence/quote-hygiene";

// Quotes the December re-test found on the client profile.
describe("renderQuote: headings, keyword runs and mid-sentence starts", () => {
  it("drops a CV section heading in front of a summary", () => {
    expect(
      renderQuote(
        "— SUMMARY Principal full-stack engineer with ten years building B2B SaaS products.",
      ),
    ).toBe("Principal full-stack engineer with ten years building B2B SaaS products.");
  });

  it("keeps the prose side of a passage split by a heading", () => {
    expect(
      renderQuote(
        "Vitest Playwright multi-tenant SaaS LLM product features EXPERIENCE Led the rollout of LLM features to 40k users at Acme.",
      ),
    ).toBe("Led the rollout of LLM features to 40k users at Acme.");
  });

  it("refuses a bare run of keywords or a skills list", () => {
    expect(renderQuote("Vitest Playwright multi-tenant SaaS LLM product features")).toBe("");
    expect(renderQuote("SKILLS TypeScript React Remix TanStack Node PostgreSQL")).toBe("");
  });

  it("marks a slice that starts mid-sentence after an acronym", () => {
    expect(
      renderQuote(
        "SQL and the relational data modelling myself for the billing platform, including migrations.",
      ),
    ).toMatch(/^…SQL and the relational/);
  });

  it("leaves a real sentence alone", () => {
    const s = "Built a multi-tenant billing platform in TypeScript serving 2M users.";
    expect(renderQuote(s)).toBe(s);
    expect(isKeywordRun(s)).toBe(false);
  });
});
