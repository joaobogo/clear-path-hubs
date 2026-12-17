import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

describe("Phase 7 · who receives what, and when, does not change", () => {
  const n = read("src/lib/notification-email.server.ts");
  it("the Radar email is chosen only for client new-candidate mail in a switch-on workspace", () => {
    expect(n).toMatch(
      /!staff && n\.audience === "client" && RADAR_EMAIL_EVENTS\.has\(n\.event_type\) &&\s*\(await orgUsesRadarVoice\(admin, n\.organization_id, radarCache\)\)/,
    );
    // Same recipient and same delivery key whichever wording is used.
    expect(n).toMatch(/to: address,\s*subject: radar \? radar\.title : n\.title,/);
    expect(n).toContain("idempotencyKey: `${n.id}:email`,");
    // The decision (send / digest / off) runs before and without the switch.
    const decision = n.slice(n.indexOf("const decision = await emailDecision("), n.indexOf("if (decision !== \"send\")"));
    expect(decision).not.toMatch(/radar/i);
  });
  it("the digest keeps its recipients, schedule and idempotency key", () => {
    const d = read("src/lib/digest/weekly-digest.server.ts");
    expect(d).toContain('.eq("pref_weekly_summary", "immediate")');
    expect(d).toContain("idempotencyKey: `weekly-digest-${orgId}-${prof.auth_user_id}-${weekAgo.slice(0, 10)}`,");
    expect(d).toMatch(/const radar = \(await orgUsesRadarVoice\(supabaseAdmin, orgId\)\)/);
  });
});

describe("Phase 7 · shared shortlist look follows the owning workspace's switch", () => {
  it("restyles only when mission_control is true, same data and modes", () => {
    const s = read("src/routes/share.$token.tsx");
    expect(s).toContain("const mc = view.share.mission_control === true;");
    expect(s).toContain("return mc ? <MissionControlScope>{page}</MissionControlScope> : page;");
    const f = read("src/lib/shares.functions.ts");
    expect(f).toMatch(/mission_control: missionControl,/);
  });
});
