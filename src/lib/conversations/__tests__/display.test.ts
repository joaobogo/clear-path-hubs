import { describe, expect, it } from "vitest";
import { conversationSubtitle } from "../display";

describe("conversationSubtitle", () => {
  it("drops a label that repeats the title (role threads)", () => {
    expect(conversationSubtitle("Senior Full-Stack Engineer", "Senior Full-Stack Engineer")).toBeNull();
    expect(conversationSubtitle("Senior Full-Stack Engineer", "SENIOR FULL STACK ENGINEER ")).toBeNull();
  });
  it("keeps a label that adds something", () => {
    expect(conversationSubtitle("Ana Silva", "Ana Silva · Senior Engineer")).toBe("Ana Silva · Senior Engineer");
    expect(conversationSubtitle("Kick-off", "Senior Engineer")).toBe("Senior Engineer");
  });
  it("returns null with no label", () => {
    expect(conversationSubtitle("General", null)).toBeNull();
    expect(conversationSubtitle("General", "  ")).toBeNull();
  });
});
