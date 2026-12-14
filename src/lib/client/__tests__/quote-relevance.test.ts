import { describe, expect, it } from "vitest";
import { quoteSupports } from "@/lib/client/quote-relevance";

describe("quoteSupports", () => {
  it("rejects a quote about a different language", () => {
    expect(
      quoteSupports("Fluent written and spoken English", "LANGUAGES - Portuguese - native."),
    ).toBe(false);
  });
  it("accepts a quote naming the requirement", () => {
    expect(
      quoteSupports("Fluent written and spoken English", "English - C2, worked in London"),
    ).toBe(true);
    expect(quoteSupports("5+ years of React", "React and TypeScript since 2018")).toBe(true);
  });
  it("does not reject when the requirement has nothing distinctive", () => {
    expect(quoteSupports("5+ years of experience", "Engineer since 2015")).toBe(true);
  });
});
