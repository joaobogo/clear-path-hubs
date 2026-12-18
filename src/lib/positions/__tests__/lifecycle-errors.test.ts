import { describe, expect, it } from "vitest";
import {
  DELETE_NOT_AVAILABLE_MESSAGE,
  LIFECYCLE_TIMEOUT_MESSAGE,
  RESTORE_NOT_AVAILABLE_MESSAGE,
  isInvalidTransition,
  isStatementTimeout,
  knownLifecycleRefusal,
  lifecycleFailureMessage,
} from "@/lib/positions/lifecycle-failure";
import { humanizeCode, humanizeTechnicalError } from "@/lib/humanize-codes";
import { roleTabFromParam } from "@/lib/client-role-status-tabs";
import { resolveNoRolesState } from "@/lib/empty-states/empty-state-catalogue";
import { BRIEF_COMPLETE_SUMMARY, READY_TO_SUBMIT_SUMMARY } from "@/lib/requisition-schema";

const TIMEOUT = "canceling statement due to statement timeout";
const TRANSITION = "invalid_position_transition: archived -> draft";

describe("statement timeouts never show raw (QA H1)", () => {
  it("recognises 57014 by code or message", () => {
    expect(isStatementTimeout({ code: "57014", message: "x" })).toBe(true);
    expect(isStatementTimeout(new Error(TIMEOUT))).toBe(true);
    expect(isStatementTimeout(new Error("something else"))).toBe(false);
    expect(isStatementTimeout(null)).toBe(false);
  });

  it("becomes one plain sentence for every action", () => {
    for (const action of ["archive", "delete", "restore"] as const) {
      expect(lifecycleFailureMessage(new Error(TIMEOUT), action, "R")).toBe(
        LIFECYCLE_TIMEOUT_MESSAGE,
      );
    }
    expect(LIFECYCLE_TIMEOUT_MESSAGE).toBe("That took too long. Please try again.");
    expect(humanizeTechnicalError(TIMEOUT)).toBe(LIFECYCLE_TIMEOUT_MESSAGE);
  });
});

describe("lifecycle guard refusals (QA C1 / C2)", () => {
  it("recognises the trigger's refusal", () => {
    expect(isInvalidTransition(new Error(TRANSITION))).toBe(true);
    expect(isInvalidTransition({ message: TRANSITION })).toBe(true);
    expect(isInvalidTransition(new Error("nope"))).toBe(false);
  });

  it("restore refused before the migration reads as a plain sentence", () => {
    expect(knownLifecycleRefusal(new Error(TRANSITION), "restore")).toBe(
      RESTORE_NOT_AVAILABLE_MESSAGE,
    );
    expect(RESTORE_NOT_AVAILABLE_MESSAGE).toBe(
      "Restoring isn't available yet for this role. Contact us and we'll restore it.",
    );
    expect(lifecycleFailureMessage(new Error(TRANSITION), "restore", "R")).toBe(
      RESTORE_NOT_AVAILABLE_MESSAGE,
    );
  });

  it("delete refused by the database before the migration reads as a plain sentence", () => {
    expect(lifecycleFailureMessage(new Error("position_not_draft"), "delete", "R")).toBe(
      DELETE_NOT_AVAILABLE_MESSAGE,
    );
    expect(lifecycleFailureMessage(new Error("position_has_candidates"), "delete", "R")).toMatch(
      /only TaaSFlow can remove it/,
    );
  });

  it("a sentence the server wrote still passes through", () => {
    expect(lifecycleFailureMessage(new Error(DELETE_NOT_AVAILABLE_MESSAGE), "delete", "R")).toBe(
      DELETE_NOT_AVAILABLE_MESSAGE,
    );
  });

  it("humanize-codes turns the code into a sentence", () => {
    const text = humanizeCode("invalid_position_transition");
    expect(text).toMatch(/\s/);
    expect(text).not.toMatch(/_/);
    expect(humanizeTechnicalError(TRANSITION)).toBe(text);
    expect(humanizeTechnicalError(TRANSITION)).not.toMatch(/->|_/);
  });
});

describe("roleTabFromParam (QA M2)", () => {
  it("maps lifecycle words to the tab their roles sit in", () => {
    expect(roleTabFromParam("archived")).toBe("closed");
    expect(roleTabFromParam("closed")).toBe("closed");
    expect(roleTabFromParam("filled")).toBe("closed");
    expect(roleTabFromParam("draft")).toBe("draft");
    expect(roleTabFromParam("under_review")).toBe("review");
    expect(roleTabFromParam("under-review")).toBe("review");
    expect(roleTabFromParam("submitted")).toBe("review");
    expect(roleTabFromParam("needs_clarification")).toBe("review");
    expect(roleTabFromParam("review")).toBe("review");
    expect(roleTabFromParam("active")).toBe("active");
    expect(roleTabFromParam("approved")).toBe("active");
    expect(roleTabFromParam("paused")).toBe("paused");
    expect(roleTabFromParam("Archived")).toBe("closed");
  });

  it("falls back to All for anything else", () => {
    expect(roleTabFromParam("all")).toBe("all");
    expect(roleTabFromParam("")).toBe("all");
    expect(roleTabFromParam(undefined)).toBe("all");
    expect(roleTabFromParam("bogus")).toBe("all");
  });

  it("each tab gets its own empty state, never the setup one", () => {
    for (const tab of ["draft", "review", "paused", "closed"]) {
      const state = resolveNoRolesState({ status: tab, hasAnyRole: true, pendingSetup: 3 });
      expect(state.id).toBe(`roles.${tab}`);
      expect(state.title).not.toMatch(/setting up/);
    }
    expect(
      resolveNoRolesState({
        status: roleTabFromParam("archived"),
        hasAnyRole: true,
        pendingSetup: 2,
      }).title,
    ).toBe("No archived roles yet");
  });
});

describe("brief summary copy (QA M3)", () => {
  it("reads as whole sentences", () => {
    for (const text of [READY_TO_SUBMIT_SUMMARY, BRIEF_COMPLETE_SUMMARY]) {
      expect(text).not.toMatch(/depends on is/);
      expect(text).toMatch(/\.$/);
    }
  });
});
