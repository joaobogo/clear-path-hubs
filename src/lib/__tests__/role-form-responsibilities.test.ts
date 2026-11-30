import { describe, expect, it } from "vitest";
import { positionToEditForm } from "@/lib/positions/role-form";

const blueprint = { responsibilities: ["Draft line one", "Draft line two"] };

describe("positionToEditForm responsibilities", () => {
  it("keeps the role's own lines over the analysis draft", () => {
    const form = positionToEditForm({
      id: "x",
      title: "Role",
      intake_context: { responsibilities: "Own line one\nOwn line two" },
      blueprint,
    });
    expect(form.responsibilities).toBe("Own line one\nOwn line two");
  });
  it("keeps a stored list", () => {
    const form = positionToEditForm({ id: "x", title: "Role", intake_context: { responsibilities: ["A", "B"] }, blueprint });
    expect(form.responsibilities).toBe("A\nB");
  });
  it("uses the draft only when the role has none", () => {
    const form = positionToEditForm({ id: "x", title: "Role", intake_context: {}, blueprint });
    expect(form.responsibilities).toBe("Draft line one\nDraft line two");
  });
});
