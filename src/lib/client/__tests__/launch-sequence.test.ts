import { describe, expect, it } from "vitest";
import {
  formatElapsed,
  launchSequenceModel,
  LAUNCH_STEPS,
  replayDelays,
  LAUNCH_EYEBROW,
  REVIEW_EYEBROW,
  UNDER_REVIEW_HEADLINE,
  launchStepShortLabel,
  type LaunchSequenceInput,
} from "../launch-sequence";
import { REVIEW_SENTENCE } from "@/config/cta";
import type { LaunchChannel, LaunchStage } from "@/lib/role-launch";

const T0 = "2026-12-17T10:00:00.000Z";
const at = (s: number) => new Date(Date.parse(T0) + s * 1000).toISOString();

const stages = (over: Partial<Record<string, Partial<LaunchStage>>> = {}): LaunchStage[] =>
  (["received", "analyzing", "brief", "channels", "quality", "live"] as const).map((key) => ({
    key: key as LaunchStage["key"],
    label: key,
    state: "pending",
    at: null,
    ...(over[key] ?? {}),
  }));

const ch = (key: string, state: LaunchChannel["state"], s: number | null = null): LaunchChannel => ({
  key,
  label: key === "db" ? "TaaSFlow talent database" : key === "board" ? "TaaSFlow job board and inbound" : `Channel ${key}`,
  state,
  evidence: `evidence for ${key}`,
  at: s == null ? null : at(s),
});

function input(status: string, extra: Partial<LaunchSequenceInput> = {}): LaunchSequenceInput {
  return {
    position: { id: "p1", title: "Senior IP Attorney", location: "United States", work_model: "remote", created_at: T0, blueprint_status: status },
    launch: { stages: stages(), channels: [ch("db", "planned"), ch("board", "planned")], firstCandidatesExpected: null, delayed: false },
    summary: null,
    companyName: "Lane & Partners LLP",
    ...extra,
  };
}

const states = (m: ReturnType<typeof launchSequenceModel>) => m.steps.map((s) => s.state);

describe("launch sequence: steps follow blueprint_status, then the launch stages", () => {
  it("queued: only 'Role received' done; starting headline; one log line", () => {
    const m = launchSequenceModel(input("queued"));
    expect(m.steps.map((s) => s.label)).toEqual([...LAUNCH_STEPS]);
    expect(states(m)).toEqual(["done", "pending", "pending", "pending", "pending", "pending"]);
    expect(m.headline).toBe("Deep Search Radar is starting…");
    expect(m.log.map((l) => l.text)).toEqual(["Role received. Deep Search Radar is starting."]);
    expect(m.log[0].elapsed).toBe("00:00");
    expect(m.roleLine).toBe("Senior IP Attorney · United States, Remote · Lane & Partners LLP");
    expect(m.shouldPoll).toBe(true);
    expect(m.action).toBeNull();
  });

  it.each([
    ["analyzing_jd", ["done", "active", "pending", "pending", "pending", "pending"], "Reading your job description…"],
    ["researching_company", ["done", "done", "active", "pending", "pending", "pending"], "Reviewing public information about Lane & Partners LLP…"],
    ["drafting_blueprint", ["done", "done", "done", "active", "pending", "pending"], "Drafting your role blueprint…"],
  ])("%s", (status, expected, headline) => {
    const m = launchSequenceModel(input(status));
    expect(states(m)).toEqual(expected);
    expect(m.headline).toBe(headline);
  });

  it("a step passed before the page opened gets a line with no time, never an invented one", () => {
    const m = launchSequenceModel(input("drafting_blueprint"));
    expect(m.log.map((l) => [l.text, l.elapsed])).toEqual([
      ["Role received. Deep Search Radar is starting.", "00:00"],
      ["Reading your job description", null],
      ["Reviewing public information about Lane & Partners LLP", null],
      ["Drafting your role blueprint and screening questions", null],
    ]);
  });

  it("a transition the page saw land carries the time it landed", () => {
    const m = launchSequenceModel(input("researching_company", { observed: { analyzing_jd: at(2), researching_company: at(14) } }));
    expect(m.log.map((l) => l.elapsed)).toEqual(["00:00", "00:02", "00:14"]);
  });

  it("ready: must-haves from the blueprint summary, timed by blueprint_generated_at; review the blueprint next", () => {
    const base = input("ready", { summary: { mustHaves: 6, screeningQuestions: 4, confidence: 0.8 } });
    base.position.blueprint_generated_at = at(48);
    base.launch!.stages = stages({ brief: { state: "active" } });
    const m = launchSequenceModel(base);
    expect(states(m).slice(0, 4)).toEqual(["done", "done", "done", "done"]);
    expect(m.headline).toBe("Your role blueprint is ready.");
    const found = m.log.find((l) => l.key === "found")!;
    expect(found.text).toBe("Found 6 must-haves and drafted 4 screening questions");
    expect(found.elapsed).toBe("00:48");
    expect(m.action).toEqual({ label: "Review your role blueprint", to: "/client/positions/$id", params: { id: "p1" } });
  });

  it("no must-have line without a summary, or with zero must-haves", () => {
    expect(launchSequenceModel(input("ready")).log.some((l) => l.key === "found")).toBe(false);
    const zero = launchSequenceModel(input("ready", { summary: { mustHaves: 0, screeningQuestions: 2, confidence: 0 } }));
    expect(zero.log.some((l) => l.key === "found")).toBe(false);
  });

  it("channels: nodes are launch.channels exactly; beams only for preparing (blue) and active (green)", () => {
    const base = input("ready");
    base.launch!.stages = stages({ brief: { state: "done", at: at(60) }, channels: { state: "done", at: at(70) }, quality: { state: "active" } });
    base.launch!.channels = [ch("db", "active", 70), ch("board", "preparing", 80), ch("x", "planned"), ch("y", "paused", 90)];
    const m = launchSequenceModel(base);
    expect(m.nodes.map((n) => n.key)).toEqual(["db", "board", "x", "y"]);
    expect(m.nodes.map((n) => n.beam)).toEqual(["green", "blue", null, null]);
    expect(m.nodes.map((n) => n.stateLabel)).toEqual(["Active", "Preparing", "Planned", "Paused"]);
    expect(m.headline).toBe("Deploying your agents across every channel…");
    expect(states(m).slice(4)).toEqual(["done", "active"]);
    // One line per channel with a state, one line for the planned ones.
    const channelLines = m.log.filter((l) => l.key.startsWith("channel:")).map((l) => l.text);
    expect(channelLines).toEqual([
      "TaaSFlow talent database: evidence for db",
      "TaaSFlow job board and inbound: evidence for board",
      "Channel y: evidence for y",
    ]);
    // The chips name the channels; the log only counts them (spec 1: no
    // channel name twice on the page).
    expect(m.log.find((l) => l.key === "planned")?.text).toBe("1 channel added to the plan");
  });

  it("no channel lights up and no channel line appears before the blueprint is ready", () => {
    const base = input("drafting_blueprint");
    base.launch!.channels = [ch("db", "active", 70)];
    const m = launchSequenceModel(base);
    expect(m.log.some((l) => l.key.startsWith("channel:"))).toBe(false);
    expect(states(m).slice(4)).toEqual(["pending", "pending"]);
  });

  it("no launch state: no nodes at all", () => {
    expect(launchSequenceModel(input("ready", { launch: null })).nodes).toEqual([]);
  });

  it("quality check done: finished, 'Open my workspace', expected date, polling stops", () => {
    const base = input("ready");
    base.launch!.stages = stages({ brief: { state: "done", at: at(60) }, channels: { state: "done", at: at(70) }, quality: { state: "done", at: at(90) } });
    base.launch!.channels = [ch("db", "active", 70)];
    base.launch!.firstCandidatesExpected = "2026-12-21T12:00:00.000Z";
    const m = launchSequenceModel(base);
    expect(m.phase).toBe("done");
    expect(m.done).toBe(true);
    expect(m.headline).toBe("Your agents are deploying.");
    expect(m.action).toEqual({ label: "Open my workspace", to: "/client" });
    expect(m.expected).toMatch(/^First candidates expected Mon 21 Dec\.$/);
    expect(m.shouldPoll).toBe(false);
    expect(m.log.at(-1)?.text).toBe("Quality check passed.");
    expect(m.log.at(-1)?.elapsed).toBe("01:30");
  });

  it("late: the date that was expected, nothing more", () => {
    const base = input("ready");
    base.launch!.firstCandidatesExpected = "2026-12-14T12:00:00.000Z";
    base.launch!.delayed = true;
    expect(launchSequenceModel(base).expected).toMatch(/^First candidates were expected Mon 14 Dec\.$/);
  });

  it("failed: attention orb, the hand-off copy, polling stops", () => {
    const m = launchSequenceModel(input("failed", { observed: { analyzing_jd: at(2), researching_company: at(10) } }));
    expect(m.phase).toBe("failed");
    expect(m.orb).toBe("attention");
    expect(m.headline).toBe("Handed to a TaaSFlow specialist");
    expect(states(m)).toEqual(["done", "done", "attention", "pending", "pending", "pending"]);
    expect(m.log.at(-1)?.tone).toBe("amber");
    expect(m.shouldPoll).toBe(false);
  });

  it("a role built from entered details (no analysis) says so", () => {
    const m = launchSequenceModel(input("none"));
    expect(m.log.map((l) => l.text)).toEqual([
      "Role received. Deep Search Radar is starting.",
      "Role blueprint built from the details you entered.",
      "2 channels added to the plan",
    ]);
  });
});

describe("elapsed and replay timing", () => {
  it("formats elapsed time since the role was received", () => {
    expect(formatElapsed(T0, at(9))).toBe("00:09");
    expect(formatElapsed(T0, at(90))).toBe("01:30");
    expect(formatElapsed(T0, at(2 * 3600 + 300))).toBe("2h 05m");
    expect(formatElapsed(T0, at(3 * 86400 + 4 * 3600))).toBe("3d 4h");
    expect(formatElapsed(T0, null)).toBeNull();
    expect(formatElapsed(T0, at(-5))).toBe("00:00");
  });

  it("replays real gaps at the given speed, bounded so a call never stalls", () => {
    const log = [{ at: at(0) }, { at: at(10) }, { at: null }, { at: at(3 * 86400) }];
    expect(replayDelays(log, { speed: 10 })).toEqual([700, 1000, 700, 2500]);
    expect(replayDelays([{ at: at(0) }, { at: at(1) }], { speed: 10 })).toEqual([700, 350]);
  });
});

describe("launch sequence: a submitted role is under review, not launching (F-30/F-31)", () => {
  const doneBase = () => {
    const base = input("ready");
    base.launch!.stages = stages({ brief: { state: "done", at: at(60) }, channels: { state: "done", at: at(70) }, quality: { state: "done", at: at(90) } });
    return base;
  };

  it.each(["submitted", "under_review", "needs_clarification"])("%s: review eyebrow and headline", (status) => {
    const base = doneBase();
    base.position.status = status;
    const m = launchSequenceModel(base);
    expect(m.eyebrow).toBe(REVIEW_EYEBROW);
    expect(m.eyebrow).not.toBe(LAUNCH_EYEBROW);
    expect(m.headline).toBe("Well received.");
    expect(m.sub).toBe("Your role is being reviewed — you'll hear from us as soon as it's done.");
    expect(m.headline).not.toMatch(/deploying|launching/i);
  });

  it("while the blueprint is still being read, the one headline already says under review (round 2, item 13)", () => {
    const base = input("analyzing_jd");
    base.position.status = "submitted";
    const m = launchSequenceModel(base);
    expect(m.eyebrow).toBe(REVIEW_EYEBROW);
    expect(m.eyebrow).not.toMatch(/under review/i);
    expect(m.headline).toBe("Well received.");
    expect(m.headline).not.toMatch(/starting|analys|reading/i);
    expect(m.reviewNote).toBeNull();
  });

  it("an approved or active role keeps the launch wording", () => {
    const base = doneBase();
    base.position.status = "approved";
    const m = launchSequenceModel(base);
    expect(m.eyebrow).toBe(LAUNCH_EYEBROW);
    expect(m.headline).toBe("Your agents are deploying.");
  });
});

describe("launch sequence: a role under review shows one headline (QA 18 Dec round 2, item 13)", () => {
  it.each(["queued", "analyzing_jd", "researching_company", "drafting_blueprint", "ready"])(
    "submitted, blueprint %s: one headline, no second review sentence",
    (bs) => {
      const base = input(bs);
      base.position.status = "submitted";
      const m = launchSequenceModel(base);
      expect(m.headline).toBe(UNDER_REVIEW_HEADLINE);
      expect(m.reviewNote).toBeNull();
    },
  );

  it("needs_clarification and under_review are under review too", () => {
    for (const status of ["under_review", "needs_clarification"]) {
      const base = input("analyzing_jd");
      base.position.status = status;
      expect(launchSequenceModel(base).headline).toBe(UNDER_REVIEW_HEADLINE);
    }
  });

  it("short step labels for under the bar, full names kept", () => {
    expect(LAUNCH_STEPS.map(launchStepShortLabel)).toEqual([
      "Received",
      "Job description",
      "Company",
      "Blueprint",
      "Channels",
      "Quality check",
    ]);
    // Two words at most, so a label is never more than two lines.
    for (const l of LAUNCH_STEPS.map(launchStepShortLabel)) expect(l.split(" ").length).toBeLessThanOrEqual(2);
    expect(launchStepShortLabel("Something new")).toBe("Something new");
  });

  it("not repeated when the headline already says it", () => {
    const base = input("ready");
    base.launch!.stages = stages({ brief: { state: "done", at: at(60) } });
    base.position.status = "submitted";
    const m = launchSequenceModel(base);
    expect(m.headline).toBe(UNDER_REVIEW_HEADLINE);
    expect(m.sub).toMatch(/being reviewed/);
    expect(m.reviewNote).toBeNull();
  });

  it("no review sentence for a live, approved, draft or failed role", () => {
    for (const status of ["approved", "active", "draft"]) {
      const base = input("analyzing_jd");
      base.position.status = status;
      expect(launchSequenceModel(base).reviewNote).toBeNull();
    }
    const failed = input("failed");
    failed.position.status = "submitted";
    expect(launchSequenceModel(failed).reviewNote).toBeNull();
    const live = input("ready");
    live.position.status = "submitted";
    live.launch!.stages = stages({ live: { state: "done", label: "Role live", at: at(100) } });
    expect(launchSequenceModel(live).reviewNote).toBeNull();
  });
});

describe("launch page spec 1 (QA 18 Dec round 3): every channel in the plan, once", () => {
  it("the plan's channels join the launch channels as Planned, never twice", () => {
    const base = input("ready");
    base.launch!.channels = [
      ch("talent_database", "active", 70),
      ch("job_board", "planned"),
    ];
    base.launch!.channels[0].label = "TaaSFlow talent database";
    base.launch!.channels[1].label = "TaaSFlow job board and inbound";
    const m = launchSequenceModel({
      ...base,
      planChannels: ["Talent database", "LinkedIn Recruiter", "Job board", "Landing.jobs", "LinkedIn Recruiter", "Communities"],
    });
    expect(m.nodes.map((n) => n.label)).toEqual([
      "TaaSFlow talent database",
      "TaaSFlow job board and inbound",
      "LinkedIn Recruiter",
      "Landing.jobs",
      "Communities",
    ]);
    expect(m.nodes.slice(2).every((n) => n.state === "planned" && n.countLine === null)).toBe(true);
    // The log counts the planned ones; it names none of them.
    const planned = m.log.find((l) => l.key === "planned")!;
    expect(planned.text).toBe("4 channels added to the plan");
    for (const n of m.nodes) expect(planned.text).not.toContain(n.label);
  });

  it("no plan: the launch channels only (nothing invented)", () => {
    const base = input("ready");
    base.launch!.channels = [ch("db", "active", 70)];
    expect(launchSequenceModel({ ...base, planChannels: [] }).nodes).toHaveLength(1);
  });

  it("the sub line is only for a role under review", () => {
    const base = input("ready");
    base.position.status = "approved";
    expect(launchSequenceModel(base).sub).toBeNull();
    base.position.status = "submitted";
    expect(launchSequenceModel(base).eyebrow).toBe("DEEP SEARCH RADAR · RECEIVED");
  });
});
