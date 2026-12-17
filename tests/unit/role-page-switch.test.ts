import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Phase 3 adds two things to the role page, and only with the workspace's
 * client experience switch on. With it off, the page must be exactly today's:
 * every new element sits behind `experienceV2 &&`, and nothing else on the
 * page was removed or reordered.
 */
const FILE = "src/routes/_authenticated/client.positions.$id.tsx";
const src = readFileSync(FILE, "utf8");

describe("role page: Phase 3 additions only behind the switch", () => {
  it.each(["RadarScan", "MissionLaunchPanel"])("<%s> renders only when the switch is on", (name) => {
    const uses = [...src.matchAll(new RegExp(`<${name}\\b`, "g"))];
    expect(uses.length).toBe(1);
    const before = src.slice(Math.max(0, uses[0].index! - 400), uses[0].index!);
    expect(before).toMatch(/\{experienceV2 && [^{}]*\? \(\s*$/);
  });

  it("today's sections are all still there, in today's order", () => {
    const order = [
      "<PositionHeader",
      "<RoleNextStep",
      "<InfoRequestList",
      "<RoleStatusSection",
      'aria-label="Role numbers"',
      "<PoolMatchesLine",
      "<RoleCandidates",
      "<GeneratedBlueprintPanel",
      'id="role-details"',
      "<RoleMessagesPanel",
    ];
    const idx = order.map((s) => src.indexOf(s));
    expect(idx.every((i) => i > 0), JSON.stringify(idx)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  it("the switch is read before any early return (hook order)", () => {
    expect(src.indexOf("useClientExperienceV2()")).toBeLessThan(src.indexOf("if (!data) throw notFound()"));
  });
});
