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
  it.each(["RadarScan", "MissionLaunchPanel", "SearchIntensityLine"])("<%s> renders only when the switch is on", (name) => {
    const uses = [...src.matchAll(new RegExp(`<${name}\\b`, "g"))];
    expect(uses.length).toBe(1);
    const before = src.slice(Math.max(0, uses[0].index! - 400), uses[0].index!);
    expect(before).toMatch(/\{experienceV2 && [^{}]*\? \(\s*(<>\s*)?$/);
  });

  it("the preparation panel renders in exactly one place (decision 10A)", () => {
    expect(src).toMatch(/const radarOwnsPreparation = experienceV2 && isPreparingOnRolePage\(position\);/);
    const uses = [...src.matchAll(/<GeneratedBlueprintPanel\b/g)].map((m) => m.index!);
    expect(uses.length).toBe(2);
    // Under the radar: inside the switch-on branch, with the step list hidden.
    const radarBranch = src.slice(src.indexOf("{experienceV2 && radarOwnsPreparation ? ("), uses[0] + 400);
    expect(radarBranch).toContain("<RadarScan");
    expect(radarBranch).toContain("hideStageList");
    // Today's place: skipped only when the radar branch shows it.
    const before = src.slice(uses[1] - 200, uses[1]);
    // Wrapped only to give the confirm card's "Check it first" an anchor.
    expect(before).toMatch(/\{radarOwnsPreparation \? null : \(\s*<div id="role-blueprint" className="scroll-mt-24">\s*$/);
    expect(src.slice(uses[1], uses[1] + 400)).not.toContain("hideStageList");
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
      "{radarOwnsPreparation ? null : (",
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
