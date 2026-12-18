import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MissionLaunchPanel } from "../launch-panel";
import { missionLaunchModel } from "@/lib/client/mission-launch";
import { CHANNEL_STATE_LABEL, formatExpected, type RoleLaunchState } from "@/lib/role-launch";
import { formatShortDayMonth, getWorkspaceTimezone } from "@/lib/format/datetime";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const launch: RoleLaunchState = {
  headline: "Candidate discovery is active.",
  stages: [
    { key: "received", label: "Role received", state: "done", at: "2026-12-01T09:00:00.000Z" },
    { key: "analyzing", label: "Market analysed", state: "done", at: "2026-12-02T09:00:00.000Z" },
    { key: "live", label: "Search live", state: "active", at: "2026-12-03T09:00:00.000Z" },
    { key: "candidates", label: "Candidates delivered", state: "pending", at: null },
  ],
  channels: [
    { key: "email", label: "Email", state: "active", evidence: "Outreach is running · 40 people contacted.", at: null },
    { key: "job_board", label: "TaaSFlow job board and inbound", state: "planned", evidence: "Your role is not published publicly yet.", at: null },
  ],
  firstCandidatesExpected: "2026-12-21T09:00:00.000Z",
  delayed: false,
  metrics: {
    identified: 120,
    contacted: 40,
    engaged: 0,
    replied: null,
    applicants: null,
    qualified: null,
    lastUpdate: null,
    nextAction: "Following up with interested candidates",
    attribution: [],
  },
};

const FIXED = new Set([
  "ROLE SETUP · SEARCH CHANNELS",
  // Round 3: with the channels card shown, the eyebrow does not repeat it.
  "ROLE SETUP",
  "Role setup",
  "Search channels",
  "Identified",
  "Contacted",
  "Engaged",
  "Replied",
  "Applicants",
  "Qualified",
  "No verified data yet",
  "See candidates",
  "Watch the launch",
  // TimelineStep's state words
  "Done",
  "Now",
  "Not started",
  "Needs attention",
  // ...and their screen-reader forms
  ": Done",
  ": Now",
  ": Not started",
  ": Needs attention",
]);

function textNodes(html: string): string[] {
  return html
    .split(/<[^>]+>/)
    .map((t) => t.replace(/&#x27;/g, "'").replace(/&amp;/g, "&").trim())
    .filter(Boolean);
}

function render(l: RoleLaunchState, opts = { positionStatus: "active", hasCandidates: true }) {
  return renderToStaticMarkup(
    createElement(MissionLaunchPanel, {
      model: missionLaunchModel(l, opts),
      roleTitle: "Operations Manager",
      positionId: "p1",
    }),
  );
}

describe("Screen 5 · role setup and search channels (spec section 7)", () => {
  it("every word and number on screen comes from computeRoleLaunchState (or the fixed copy)", () => {
    const zone = getWorkspaceTimezone();
    const allowed = new Set<string>([
      ...FIXED,
      "Operations Manager",
      launch.headline,
      ...launch.stages.map((s) => s.label),
      ...launch.stages.filter((s) => s.at).map((s) => formatShortDayMonth(s.at, "", zone)),
      ...launch.channels.flatMap((c) => [c.label, c.evidence, CHANNEL_STATE_LABEL[c.state]]),
      ...["120", "40", "0"],
      launch.metrics!.nextAction,
      `First candidates expected ${formatExpected(launch.firstCandidatesExpected)}. Deep Search Radar scores every candidate who comes in, and a senior recruiter reviews each one before it reaches you.`,
    ]);
    const stray = textNodes(render(launch)).filter((t) => !allowed.has(t));
    expect(stray).toEqual([]);
  });

  it("null metrics read 'No verified data yet'; a real zero reads 0", () => {
    const html = render(launch);
    expect(html.match(/No verified data yet/g)?.length).toBe(3);
    expect(textNodes(html)).toContain("0");
    const noMetrics = render({ ...launch, metrics: undefined });
    expect(noMetrics.match(/No verified data yet/g)?.length).toBe(6);
  });

  it("delayed: amber attention card and the date that was expected", () => {
    const m = missionLaunchModel({ ...launch, delayed: true }, { positionStatus: "active", hasCandidates: false });
    expect(m.orb).toBe("attention");
    expect(m.expectedLine).toBe(`First candidates were expected ${formatExpected(launch.firstCandidatesExpected)}.`);
    expect(render({ ...launch, delayed: true }, { positionStatus: "active", hasCandidates: false })).toContain("mc-card--attention");
  });

  it("delayed (decision 10A): a 'Message us' link to the conversations, and no other promise", () => {
    const late = render({ ...launch, delayed: true }, { positionStatus: "active", hasCandidates: false });
    expect(late).toContain("Message us");
    expect(late).toContain('href="/client/conversations"');
    expect(render(launch, { positionStatus: "active", hasCandidates: false })).not.toContain("Message us");
  });

  it("orb: working when live, attention when paused, idle when closed", () => {
    expect(missionLaunchModel(launch, { positionStatus: "active", hasCandidates: false }).orb).toBe("working");
    expect(missionLaunchModel(launch, { positionStatus: "paused", hasCandidates: false }).orb).toBe("attention");
    expect(missionLaunchModel(launch, { positionStatus: "closed", hasCandidates: false }).orb).toBe("idle");
  });

  it("'See candidates' only once any exist; no expected date → no line", () => {
    expect(render(launch, { positionStatus: "active", hasCandidates: false })).not.toContain("See candidates");
    expect(render(launch)).toContain("See candidates");
    expect(missionLaunchModel({ ...launch, firstCandidatesExpected: null }, { positionStatus: "active", hasCandidates: false }).expectedLine).toBeNull();
  });

  it("channels are shown exactly as returned, planned included", () => {
    const html = render(launch);
    expect(html).toContain("Your role is not published publicly yet.");
    expect(html).toContain("Planned");
  });
});
