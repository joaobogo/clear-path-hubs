import { describe, expect, it } from "vitest";
import { computeRoleLaunchState } from "@/lib/role-launch.server";
import { missionLaunchModel } from "@/lib/client/mission-launch";
import { launchSequenceModel } from "@/lib/client/launch-sequence";
import { awaitingBlueprintConfirm } from "@/components/client/mission/confirm-blueprint-card";

/** QA report, 17 Dec: contradictions on the role and launch pages. */
const live = computeRoleLaunchState({
  position: {
    id: "p1",
    status: "active",
    created_at: "2026-07-20T09:00:00.000Z",
    published_at: "2026-07-27T09:00:00.000Z",
    blueprint_status: "ready",
    blueprint_generated_at: "2026-07-20T09:05:00.000Z",
  },
  campaigns: [],
  matchCount: 15,
  deliveredAt: "2026-07-31T09:00:00.000Z",
  applicationCount: 0,
});
const stage = (k: string) => live.stages.find((s) => s.key === k)!;

describe("QA fixes: role launch state", () => {
  it("a live role never shows 'Channel mix selected' as Now", () => {
    expect(stage("channels").state).toBe("done");
  });
  it("first candidates show the delivery date, not a past expectation", () => {
    expect(stage("first_expected").at).toBe("2026-07-31T09:00:00.000Z");
  });
  it("funnel shows only Qualified when nothing upstream is recorded", () => {
    const m = missionLaunchModel(live, { positionStatus: "active", hasCandidates: true });
    expect(m.metrics.map((x) => x.key)).toEqual(["qualified"]);
    expect(m.expectedLine).toMatch(/^First candidates delivered/);
  });
});

describe("QA fixes: launch sequence", () => {
  const m = launchSequenceModel({
    position: { id: "p1", title: "Role", created_at: "2026-07-20T09:00:00.000Z", blueprint_status: "ready", blueprint_generated_at: "2026-07-20T09:05:00.000Z" },
    launch: live,
    summary: null,
  });
  it("a role live since July is not 'deploying'", () => {
    expect(m.headline).toMatch(/^Deep Search Radar has been running since /);
    expect(m.eyebrow).toBe("DEEP SEARCH RADAR · LIVE");
  });
  it("the log column is one kind of time: dates for a long launch, blank when unrecorded", () => {
    for (const l of m.log) {
      if (l.at) expect(l.stamp).toMatch(/[A-Za-z]{3}/);
      else expect(l.stamp).toBeNull();
    }
  });
});

describe("QA fixes: blueprint sign-off", () => {
  it("is due only when ready, unconfirmed and not yet approved or live", () => {
    expect(awaitingBlueprintConfirm({ status: "submitted", blueprint_status: "ready" })).toBe(true);
    expect(awaitingBlueprintConfirm({ status: "submitted", blueprint_status: "ready", blueprint_confirmed_at: "x" })).toBe(false);
    expect(awaitingBlueprintConfirm({ status: "active", blueprint_status: "ready" })).toBe(false);
    expect(awaitingBlueprintConfirm({ status: "submitted", blueprint_status: "drafting_blueprint" })).toBe(false);
  });
});
