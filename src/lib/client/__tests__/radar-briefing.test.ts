import { describe, expect, it } from "vitest";
import { buildRadarBriefing, briefingSupport, type BriefingInput } from "../radar-briefing";

const A = { position_id: "a", title: "Operations Manager", at_risk: false };
const B = { position_id: "b", title: "Account Executive", at_risk: false };

function input(over: Partial<BriefingInput> = {}): BriefingInput {
  return {
    roles: [A, B],
    queue: [],
    waitingOnYou: 0,
    activeRoles: 2,
    newThisWeek: 0,
    rolesNeedingDetails: [],
    pendingPaymentRoles: [],
    paymentsEnabled: true,
    workspaceHasRoles: true,
    ...over,
  };
}

describe("Deep Search Radar briefing (spec Appendix C)", () => {
  it("1 · queue items for exactly one role", () => {
    const b = buildRadarBriefing(input({ queue: [{ position_id: "a" }, { position_id: "a" }], waitingOnYou: 2 }));
    expect(b.rule).toBe(1);
    expect(b.headline).toBe("Your Operations Manager shortlist is ready.");
    expect(b.primary).toEqual({ label: "Review candidates", to: "/client/candidates", search: { position: "a" } });
    expect(b.orb).toBe("done");
  });

  it("1 · falls back to the queue's role title when the role is not in whats_next", () => {
    const b = buildRadarBriefing(input({ roles: [B], queue: [{ position_id: "z", position_title: "Finance Lead" }] }));
    expect(b.headline).toBe("Your Finance Lead shortlist is ready.");
  });

  it("2 · queue items across several roles, [n] is the Overview's waiting count", () => {
    const b = buildRadarBriefing(input({ queue: [{ position_id: "a" }, { position_id: "b" }], waitingOnYou: 7 }));
    expect(b.rule).toBe(2);
    expect(b.headline).toBe("7 candidates are waiting for you.");
    expect(b.primary).toEqual({ label: "Review candidates", to: "/client/candidates" });
    expect(b.orb).toBe("done");
  });

  it("2 · singular, and falls back to the queue length with no count", () => {
    expect(buildRadarBriefing(input({ queue: [{ position_id: "a" }, { position_id: "b" }], waitingOnYou: 1 })).headline).toBe(
      "1 candidate is waiting for you.",
    );
    expect(buildRadarBriefing(input({ queue: [{ position_id: "a" }, { position_id: "b" }], waitingOnYou: null })).headline).toBe(
      "2 candidates are waiting for you.",
    );
  });

  it("3 · a role needs details: links to the editor step the banner uses", () => {
    const b = buildRadarBriefing(
      input({ rolesNeedingDetails: [{ positionId: "c", title: "Finance Lead", gaps: [{ step: 2 }] }] }),
    );
    expect(b.rule).toBe(3);
    expect(b.headline).toBe("Finance Lead needs a few details from you.");
    expect(b.primary).toEqual({ label: "Add details", to: "/client/positions/$id/edit", params: { id: "c" }, search: { step: 2 } });
    expect(b.orb).toBe("attention");
  });

  it("4 · a role waiting on payment uses the banner's action, only when payments are on", () => {
    const pending = [{ positionId: "p", title: "Sales Lead" }];
    const b = buildRadarBriefing(input({ pendingPaymentRoles: pending }));
    expect(b.rule).toBe(4);
    expect(b.headline).toBe("Confirm Sales Lead to start the search.");
    expect(b.primary).toEqual({ label: "Confirm role", to: "/checkout", search: { position: "p" } });
    expect(b.orb).toBe("attention");
    expect(buildRadarBriefing(input({ pendingPaymentRoles: pending, paymentsEnabled: false })).rule).toBe(6);
  });

  it("5 · a role at risk", () => {
    const b = buildRadarBriefing(input({ roles: [A, { ...B, at_risk: true }] }));
    expect(b.rule).toBe(5);
    expect(b.headline).toBe("Account Executive needs attention.");
    expect(b.primary).toEqual({ label: "Open role", to: "/client/positions/$id", params: { id: "b" } });
    expect(b.orb).toBe("attention");
  });

  it("6 · searches running: [n] is the Overview's open roles", () => {
    const b = buildRadarBriefing(input({ activeRoles: 3 }));
    expect(b.rule).toBe(6);
    expect(b.headline).toBe("Your search is active on 3 roles.");
    expect(b.primary).toEqual({ label: "Open Operations Manager", to: "/client/positions/$id", params: { id: "a" } });
    expect(b.orb).toBe("working");
    expect(buildRadarBriefing(input({ roles: [A], activeRoles: 1 })).headline).toBe("Your search is active on 1 role.");
  });

  it("7 · no roles at all", () => {
    const b = buildRadarBriefing(input({ roles: [], activeRoles: 0, workspaceHasRoles: false, newThisWeek: 3 }));
    expect(b.rule).toBe(7);
    expect(b.headline).toBe("Let's start your first search.");
    expect(b.primary).toEqual({ label: "Start a new role", to: "/client/positions/new" });
    expect(b.support).toBeUndefined();
    expect(b.orb).toBe("idle");
  });

  it("8 · roles exist but none is running: never 'first search'", () => {
    const b = buildRadarBriefing(input({ roles: [], activeRoles: 0, workspaceHasRoles: true }));
    expect(b.rule).toBe(8);
    expect(b.headline).toBe("No search is running right now.");
    expect(b.primary).toEqual({ label: "See all roles", to: "/client/positions" });
  });

  describe("precedence: the first rule that matches wins", () => {
    const everything = input({
      queue: [{ position_id: "a" }],
      waitingOnYou: 1,
      rolesNeedingDetails: [{ positionId: "c", title: "Finance Lead" }],
      pendingPaymentRoles: [{ positionId: "p", title: "Sales Lead" }],
      roles: [A, { ...B, at_risk: true }],
    });
    it("1 beats 3, 4, 5 and 6 (the banners still show 3 and 4)", () => {
      expect(buildRadarBriefing(everything).rule).toBe(1);
    });
    it("3 beats 4, 4 beats 5, 5 beats 6", () => {
      expect(buildRadarBriefing({ ...everything, queue: [] }).rule).toBe(3);
      expect(buildRadarBriefing({ ...everything, queue: [], rolesNeedingDetails: [] }).rule).toBe(4);
      expect(buildRadarBriefing({ ...everything, queue: [], rolesNeedingDetails: [], pendingPaymentRoles: [] }).rule).toBe(5);
    });
  });

  it("secondary is always 'Start a new role'", () => {
    for (const b of [
      buildRadarBriefing(input()),
      buildRadarBriefing(input({ queue: [{ position_id: "a" }] })),
      buildRadarBriefing(input({ roles: [], workspaceHasRoles: false })),
    ]) {
      expect(b.secondary).toEqual({ label: "Start a new role", to: "/client/positions/new" });
    }
  });

  it("support line comes from new_this_week only, omitted when zero or missing", () => {
    expect(briefingSupport(5)).toBe("This week: 5 new candidates.");
    expect(briefingSupport(1)).toBe("This week: 1 new candidate.");
    expect(briefingSupport(0)).toBeUndefined();
    expect(briefingSupport(null)).toBeUndefined();
    expect(buildRadarBriefing(input({ newThisWeek: 5 })).support).toBe("This week: 5 new candidates.");
    expect(buildRadarBriefing(input({ newThisWeek: 0 })).support).toBeUndefined();
  });

  it("never mentions replies (the briefing does not read outreach)", () => {
    const all = [1, 2, 3, 4, 5, 6].map(() => buildRadarBriefing(input({ newThisWeek: 2 })));
    for (const b of all) expect(`${b.headline} ${b.support ?? ""}`).not.toMatch(/repl/i);
  });
});
