import { describe, expect, it } from "vitest";
import { createExplicitSubmitGate } from "@/lib/auth/explicit-submit";

describe("sign-in only on an explicit submit (QA Review 3, finding 7)", () => {
  it("ignores a submit nobody asked for (autofill, a script, a password manager)", () => {
    const gate = createExplicitSubmitGate();
    expect(gate.consume()).toBe(false);
    gate.noteClick(false);
    gate.noteKey("Enter", false);
    expect(gate.consume()).toBe(false);
    gate.noteKey("a", true);
    expect(gate.consume()).toBe(false);
  });

  it("lets a real click or Enter through, once", () => {
    const gate = createExplicitSubmitGate();
    gate.noteClick(true);
    expect(gate.consume()).toBe(true);
    expect(gate.consume()).toBe(false);
    gate.noteKey("Enter", true);
    expect(gate.consume()).toBe(true);
  });
});
