import { describe, expect, it } from "vitest";
import {
  REPLAY_MIN_EVENTS,
  BLIP_SECTOR_HALF,
  REPLAY_LABEL_ANGLES,
  blipPosition,
  buildReplayTimeline,
  formatReplayDay,
  formatReplayMoment,
  replayLabelIndex,
  stageCap,
  candidateLabel,
  formatReplayStamp,
  playbackDuration,
  playbackOffsets,
  realTimeAt,
  replayAvailability,
  shownAt,
  type ReplayInput,
} from "../radar-replay";

const INPUT: ReplayInput = {
  position: {
    created_at: "2026-03-01T09:00:00Z",
    approved_at: "2026-03-02T10:00:00Z",
    published_at: "2026-03-02T12:00:00Z",
  },
  channels: [
    { key: "campaign:1", label: "Direct email outreach", at: "2026-03-03T08:00:00Z", state: "active" },
    { key: "job_board", label: "TaaSFlow job board and inbound", at: "2026-03-02T12:00:00Z", state: "active" },
    { key: "talent_database", label: "TaaSFlow talent database", at: null, state: "planned" },
  ],
  applications: ["2026-03-04T10:00:00Z", "2026-03-05T09:00:00Z", "2026-03-05T15:00:00Z", "2026-03-05T16:00:00Z", null, "nonsense"],
  candidates: [
    { matchId: "m1", name: "Ana Silva", score: 96.4 },
    { matchId: "m2", name: "Ben Ode", score: 82 },
    { matchId: "m3", name: null, score: null },
  ],
  scored: [
    { matchId: "m1", at: "2026-03-06T10:00:00Z" },
    { matchId: "m2", at: "2026-03-06T11:00:00Z" },
    { matchId: "hidden", at: "2026-03-06T12:00:00Z" },
  ],
  stages: [
    { matchId: "m1", toStage: "shortlisted", at: "2026-03-08T10:00:00Z" },
    { matchId: "m1", toStage: "shortlisted", at: "2026-03-07T10:00:00Z" },
    { matchId: "m2", toStage: "shortlisted", at: "2026-03-08T11:00:00Z" },
    { matchId: "m1", toStage: "interview_process", at: "2026-03-10T10:00:00Z" },
    { matchId: "hidden", toStage: "shortlisted", at: "2026-03-08T12:00:00Z" },
    { matchId: "m2", toStage: "not_moving_forward", at: "2026-03-09T12:00:00Z" },
  ],
};

describe("buildReplayTimeline", () => {
  const events = buildReplayTimeline(INPUT);
  const texts = events.map((e) => e.text);

  it("lists only stored records, oldest first, with their own timestamps", () => {
    expect(texts).toEqual([
      "Role sent to TaaSFlow",
      "Role approved",
      "Role went live",
      "Channel opened: TaaSFlow job board and inbound",
      "Channel opened: Direct email outreach",
      "First applicant arrived",
      "3 new applicants",
      "2 candidates scored",
      "Shortlisted: Ana Silva · 96 🦄",
      "Shortlisted: Ben Ode · 82",
      "Interview: Ana Silva · 96 🦄",
    ]);
    for (let i = 1; i < events.length; i += 1) expect(events[i].atMs).toBeGreaterThanOrEqual(events[i - 1].atMs);
    // Grouped lines carry the first real time of their group.
    expect(events.find((e) => e.text === "3 new applicants")?.at).toBe("2026-03-05T09:00:00.000Z");
    // A candidate's first shortlist time is used, not a later repeat.
    expect(events.find((e) => e.text.startsWith("Shortlisted: Ana"))?.at).toBe("2026-03-07T10:00:00Z");
  });

  it("never counts candidates the client cannot see, or records with no time", () => {
    expect(texts.join(" ")).not.toContain("hidden");
    expect(events.filter((e) => e.kind === "shortlisted")).toHaveLength(2);
    expect(texts.some((t) => t.includes("talent database"))).toBe(false);
  });

  it("marks 95+ as a unicorn", () => {
    expect(events.find((e) => e.kind === "interview")?.unicorn).toBe(true);
    expect(events.find((e) => e.text.startsWith("Shortlisted: Ben"))?.unicorn).toBe(false);
  });

  it("folds approval and going live recorded at the same moment into one line", () => {
    const one = buildReplayTimeline({ position: { approved_at: "2026-03-02T10:00:00Z", published_at: "2026-03-02T10:00:00.000Z" } });
    expect(one.map((e) => e.text)).toEqual(["Role approved and live"]);
  });

  it("returns nothing for a role with no recorded history", () => {
    expect(buildReplayTimeline({ position: {} })).toEqual([]);
  });
});

describe("replayAvailability", () => {
  it("hides with nothing, says too little under the minimum, plays otherwise", () => {
    expect(replayAvailability([])).toBe("none");
    const two = buildReplayTimeline({ position: { created_at: "2026-03-01T00:00:00Z", approved_at: "2026-03-02T00:00:00Z" } });
    expect(two.length).toBeLessThan(REPLAY_MIN_EVENTS);
    expect(replayAvailability(two)).toBe("too_little");
    expect(replayAvailability(buildReplayTimeline(INPUT))).toBe("ready");
  });
  it("treats events all at one instant as too little", () => {
    const at = "2026-03-01T00:00:00Z";
    const same = buildReplayTimeline({
      position: { created_at: at },
      channels: [
        { key: "a", label: "A", at },
        { key: "b", label: "B", at },
      ],
    });
    expect(same).toHaveLength(3);
    expect(replayAvailability(same)).toBe("too_little");
  });
});

describe("playback timing", () => {
  it("lasts 8 to 12 seconds", () => {
    expect(playbackDuration(3)).toBe(8000);
    expect(playbackDuration(15)).toBe(10000);
    expect(playbackDuration(500)).toBe(12000);
  });

  it("maps real time into playback without ever going backwards", () => {
    const day = 86_400_000;
    const at = [0, 1000, 2000, 30 * day, 30 * day + 5, 31 * day];
    const off = playbackOffsets(at, 10_000);
    expect(off[0]).toBe(400);
    expect(off[off.length - 1]).toBe(10_000 - 800);
    for (let i = 1; i < off.length; i += 1) expect(off[i]).toBeGreaterThan(off[i - 1]);
    // A month of quiet still reads as a gap: the jump is the widest.
    const gaps = off.slice(1).map((o, i) => o - off[i]);
    expect(Math.max(...gaps)).toBe(gaps[2]);
  });

  it("spreads events with the same time by order", () => {
    const off = playbackOffsets([5, 5, 5], 8000);
    expect(off).toEqual([400, 3800, 7200]);
  });

  it("handles one event and none", () => {
    expect(playbackOffsets([], 8000)).toEqual([]);
    expect(playbackOffsets([42], 8000)).toEqual([400]);
  });

  it("counts what has played and reads the real moment back", () => {
    const at = [1000, 2000, 5000];
    const off = [400, 4000, 7200];
    expect(shownAt(off, 0)).toBe(0);
    expect(shownAt(off, 400)).toBe(1);
    expect(shownAt(off, 7199)).toBe(2);
    expect(shownAt(off, 9000)).toBe(3);
    expect(realTimeAt(at, off, 0)).toBe(1000);
    expect(realTimeAt(at, off, 2200)).toBe(1500);
    expect(realTimeAt(at, off, 9000)).toBe(5000);
    expect(realTimeAt([], [], 10)).toBeNull();
  });
});

describe("display helpers", () => {
  it("labels candidates with name, score and the unicorn at 95+", () => {
    expect(candidateLabel("Ana", 95)).toBe("Ana · 95 🦄");
    expect(candidateLabel("Ana", 94.4)).toBe("Ana · 94");
    expect(candidateLabel(null, null)).toBe("A candidate");
  });
  it("places blips inside the disc", () => {
    for (let i = 0; i < 40; i += 1) {
      const p = blipPosition(i, i % 2 ? "channel" : "hired");
      for (const v of [p.top, p.left]) {
        const n = parseFloat(v);
        expect(n).toBeGreaterThanOrEqual(8);
        expect(n).toBeLessThanOrEqual(92);
      }
    }
  });
  it("stamps in the app's standard date format, never 'Sept'", () => {
    const t = Date.parse("2026-09-04T00:20:00Z");
    expect(formatReplayStamp(t, "UTC")).toBe("4 Sep 2026");
    expect(formatReplayDay(t, "UTC")).toBe("4 Sep");
    expect(formatReplayMoment(t, "UTC")).toContain("4 Sep 2026, 00:20");
  });
  it("lights each blip in its own label's sector, never beside another label", () => {
    const kinds = ["submitted", "approved", "live", "channel", "applicants", "scored", "shortlisted", "interview", "offer", "hired"] as const;
    for (let i = 0; i < 60; i += 1) {
      const kind = kinds[i % kinds.length];
      const p = blipPosition(i, kind);
      const x = parseFloat(p.left) - 50;
      const y = parseFloat(p.top) - 50;
      const deg = (Math.atan2(y, x) * 180) / Math.PI;
      const own = REPLAY_LABEL_ANGLES[replayLabelIndex(kind)];
      const diff = Math.abs((((deg - own) % 360) + 540) % 360 - 180);
      expect(diff).toBeLessThanOrEqual(BLIP_SECTOR_HALF + 0.5);
    }
    expect(replayLabelIndex("submitted")).toBe(0);
    expect(replayLabelIndex("applicants")).toBe(2);
    expect(replayLabelIndex("hired")).toBe(5);
  });
});

describe("replay plays only what is true today", () => {
  const base: ReplayInput = {
    position: { created_at: "2026-07-24T10:57:00Z" },
    candidates: [
      { matchId: "tomas", name: "Tomás Ferreira", score: 93, stage: "offer" },
      { matchId: "joao", name: "Joao Kasprzak", score: 99, stage: "interview_process" },
      { matchId: "back", name: "Back Tolist", score: 70, stage: "delivered" },
      { matchId: "out", name: "Left Pipeline", score: 80, stage: "not_moving_forward" },
      { matchId: "hired", name: "Real Hire", score: 88, stage: "hired" },
      { matchId: "legacy", name: "No Stage", score: 75 },
    ],
    stages: [
      { matchId: "tomas", toStage: "shortlisted", at: "2026-09-01T10:00:00Z" },
      { matchId: "tomas", toStage: "offer", at: "2026-09-03T10:00:00Z" },
      { matchId: "tomas", toStage: "hired", at: "2026-09-04T01:02:00Z" },
      { matchId: "tomas", toStage: "offer", at: "2026-09-05T10:00:00Z" },
      { matchId: "joao", toStage: "shortlisted", at: "2026-09-04T00:59:00Z" },
      { matchId: "joao", toStage: "interview_process", at: "2026-10-08T17:33:00Z" },
      { matchId: "back", toStage: "shortlisted", at: "2026-09-06T10:00:00Z" },
      { matchId: "out", toStage: "interview_process", at: "2026-09-07T10:00:00Z" },
      { matchId: "out", toStage: "hired", at: "2026-09-08T10:00:00Z" },
      { matchId: "hired", toStage: "hired", at: "2026-09-09T10:00:00Z" },
      { matchId: "legacy", toStage: "offer", at: "2026-09-10T10:00:00Z" },
    ],
  };
  const texts = buildReplayTimeline(base).map((e) => e.text);

  it("never plays a hire that was taken back", () => {
    expect(texts).toContain("Offer: Tomás Ferreira · 93");
    expect(texts.some((t) => t.startsWith("Hired: Tomás"))).toBe(false);
  });
  it("plays moves up to and including today's stage", () => {
    expect(texts).toContain("Shortlisted: Joao Kasprzak · 99 🦄");
    expect(texts).toContain("Interview: Joao Kasprzak · 99 🦄");
    expect(texts).toContain("Hired: Real Hire · 88");
  });
  it("drops a shortlist for someone moved back to the delivered list", () => {
    expect(texts.some((t) => t.includes("Back Tolist"))).toBe(false);
  });
  it("keeps real past steps of someone who left the pipeline, but never a hire", () => {
    expect(texts).toContain("Interview: Left Pipeline · 80");
    expect(texts.some((t) => t.startsWith("Hired: Left"))).toBe(false);
  });
  it("caps nothing when today's stage is unknown", () => {
    expect(texts).toContain("Offer: No Stage · 75");
    expect(stageCap(undefined)).toBe(stageCap("hired"));
    expect(stageCap("offer")).toBeLessThan(stageCap("hired"));
    expect(stageCap("delivered")).toBeLessThan(stageCap("shortlisted"));
  });
});
