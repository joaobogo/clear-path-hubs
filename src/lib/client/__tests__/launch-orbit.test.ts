import { describe, expect, it } from "vitest";
import {
  channelNameKey,
  channelsWithNewResults,
  extraPlanChannels,
  orbitPoint,
  orbitTone,
  planChannelsFromBlueprint,
} from "@/lib/client/launch-orbit";
import { launchSeedFrom } from "@/lib/client/launch-seed";

describe("living orb (QA 18 Dec round 3, spec 1)", () => {
  it("three chip looks: planned grey, active blue, paused amber", () => {
    expect(orbitTone("active")).toBe("active");
    expect(orbitTone("paused")).toBe("paused");
    expect(orbitTone("attention")).toBe("paused");
    for (const s of ["planned", "preparing", "connected"]) expect(orbitTone(s)).toBe("planned");
  });

  it("reads the plan's channels from the blueprint, cleaned; nothing from a bad blueprint", () => {
    expect(planChannelsFromBlueprint({ sourcing_plan: { channels: [" LinkedIn  Recruiter ", "", 3, "Landing.jobs"] } })).toEqual([
      "LinkedIn Recruiter",
      "Landing.jobs",
    ]);
    for (const bad of [null, undefined, {}, { sourcing_plan: { channels: "x" } }]) {
      expect(planChannelsFromBlueprint(bad)).toEqual([]);
    }
  });

  it("a channel the page already shows is not added twice", () => {
    const launch = ["TaaSFlow talent database", "TaaSFlow job board and inbound"];
    expect(
      extraPlanChannels(launch, [
        "Internal talent database",
        "Talent pool",
        "Job board posting",
        "Inbound applications",
        "LinkedIn Recruiter",
        "linkedin recruiter",
        "Referrals",
        "Employee referral programme",
      ]),
    ).toEqual(["LinkedIn Recruiter", "Referrals"]);
    expect(channelNameKey("TaaSFlow Talent-Database!")).toBe("talent database");
  });

  it("chips sit on an ellipse, the first at the top; a full turn comes back", () => {
    expect(orbitPoint(0, 4)).toEqual({ left: 50, top: 12 });
    expect(orbitPoint(1, 4)).toEqual({ left: 90, top: 50 });
    expect(orbitPoint(2, 4, 1)).toEqual(orbitPoint(2, 4, 0));
    const quarter = orbitPoint(0, 4, 0.25);
    expect(quarter.left).toBe(90);
  });

  it("a pulse only when a channel's real count goes up", () => {
    expect(channelsWithNewResults({ a: 3, b: 2 }, [{ key: "a", count: 4 }, { key: "b", count: 2 }, { key: "c", count: 9 }])).toEqual([
      "a",
    ]);
    expect(channelsWithNewResults({ a: 3 }, [{ key: "a", count: null }])).toEqual([]);
    expect(channelsWithNewResults({}, [{ key: "a", count: 1 }])).toEqual([]);
  });
});

describe("launch shell seed (Deploy → Launch renders at once)", () => {
  const row = {
    id: "p1",
    title: " Ops lead ",
    status: "draft",
    organizations: { name: "Acme" },
    blueprint: { sourcing_plan: { channels: ["LinkedIn Recruiter"] } },
  };
  it("takes the title, company and plan from the editor's copy", () => {
    expect(launchSeedFrom(row, "p1")).toEqual({
      title: "Ops lead",
      companyName: "Acme",
      planChannels: ["LinkedIn Recruiter"],
      justSent: true,
    });
  });
  it("another role's copy, or none, is no seed; a live role is not 'just sent'", () => {
    expect(launchSeedFrom(row, "p2")).toBeNull();
    expect(launchSeedFrom(undefined, "p1")).toBeNull();
    expect(launchSeedFrom({ ...row, status: "active" }, "p1")?.justSent).toBe(false);
  });
});
