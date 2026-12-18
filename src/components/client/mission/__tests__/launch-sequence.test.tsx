import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

import { LaunchSequence, nodePosition } from "../launch-sequence";
import { DemoWorkspaceChip } from "../demo-workspace-label";
import { launchSequenceModel } from "@/lib/client/launch-sequence";
import { isDemoWorkspace } from "@/lib/client/demo-launch";

const T0 = "2026-12-17T10:00:00.000Z";
const at = (s: number) => new Date(Date.parse(T0) + s * 1000).toISOString();

function model(over: { quality?: "done" | "active" } = {}) {
  return launchSequenceModel({
    position: { id: "p1", title: "Senior IP Attorney", created_at: T0, blueprint_status: "ready", blueprint_generated_at: at(48) },
    launch: {
      stages: [
        { key: "brief", label: "", state: "done", at: at(60) },
        { key: "channels", label: "", state: "done", at: at(70) },
        { key: "quality", label: "", state: over.quality ?? "active", at: over.quality === "done" ? at(90) : null },
      ],
      channels: [
        { key: "db", label: "TaaSFlow talent database", state: "active", evidence: "3 matched profiles", at: at(70) },
        { key: "board", label: "TaaSFlow job board and inbound", state: "preparing", evidence: "Not published yet", at: at(80) },
        { key: "ref", label: "Referral network", state: "planned", evidence: "Starts when live", at: null },
      ],
      firstCandidatesExpected: null,
      delayed: false,
    },
    summary: { mustHaves: 6, screeningQuestions: 4, confidence: 0.8 },
    companyName: "Lane & Partners LLP",
  });
}

const render = (m: ReturnType<typeof model>, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(LaunchSequence, { model: m, ...extra }));

describe("Screen 4+ · launch sequence view", () => {
  it("spec 1: one chip per channel on the orbit, coloured by state, each name once", () => {
    const html = render(model());
    expect(html.match(/class="mc-orbit__chip"/g)?.length).toBe(3);
    expect(html).toContain('data-tone="active"');
    expect(html.match(/data-tone="planned"/g)?.length).toBe(2);
    // The 160px orb, and only one orb.
    expect(html.match(/class="mc-orb"/g)?.length).toBe(1);
    expect(html).toContain('data-size="160"');
    // One chip per name, no second list of the same channels (the old
    // legend), and the planned ones are counted in the log, not listed.
    const chipNames = [...html.matchAll(/class="mc-orbit__name">([^<]+)</g)].map((x) => x[1]);
    expect(new Set(chipNames).size).toBe(chipNames.length);
    expect(html).not.toContain("mc-launch-legend");
    expect(html.split("Referral network").length - 1).toBe(1);
    expect(html).toContain("1 channel added to the plan");
  });

  it("an active chip shows its real count; others their state", () => {
    const m = model();
    m.nodes[0].countLine = "15 matched";
    const html = render(m);
    expect(html).toContain("15 matched");
    expect(html).toContain("Planned");
  });

  it("spec 1 header: eyebrow, 'Well received.' and the one sentence", () => {
    const m = launchSequenceModel({
      position: { id: "p1", title: "Ops lead", status: "submitted", created_at: T0, blueprint_status: "analyzing_jd" },
      launch: null,
      summary: null,
    });
    const html = render(m);
    expect(html).toContain("DEEP SEARCH RADAR · RECEIVED");
    expect(html).toMatch(/<h1[^>]*>Well received\.<\/h1>/);
    expect(html).toContain("Your role is being reviewed — you&#x27;ll hear from us as soon as it&#x27;s done.");
    expect(html.match(/<h1/g)?.length).toBe(1);
  });

  it("mission log and the aside sit side by side, log first", () => {
    const html = render(model(), { aside: createElement("p", null, "Refinement — about 12 hours.") });
    expect(html.indexOf("Mission log")).toBeLessThan(html.indexOf("Refinement"));
    expect(html).toContain("mc-launch2__grid");
  });

  it("every log line on screen is a line of the model", () => {
    const m = model();
    const html = render(m);
    for (const l of m.log) expect(html).toContain(l.text.replace(/&/g, "&amp;"));
    expect(html.match(/<li class="mc-rise grid/g)?.length).toBe(m.log.length);
  });

  it("eyebrow with live dot, headline, Replay; 'Open my workspace' only once the quality check is done", () => {
    const running = render(model());
    expect(running).toContain("DEEP SEARCH RADAR · LAUNCHING YOUR SEARCH");
    expect(running).toContain("mc-live-dot");
    expect(running).toContain("Replay");
    expect(running).not.toContain("Open my workspace");
    const done = render(model({ quality: "done" }));
    expect(done).toContain("Open my workspace");
    expect(done).toContain("Your agents are deploying.");
  });

  it("no 'Demo replay' label unless replaying in demo mode", () => {
    expect(render(model())).not.toContain("Demo replay");
    // Server render never starts a replay, so even with demoReplay the label waits for it.
    expect(render(model(), { demoReplay: true })).not.toContain("Demo replay");
  });

  it("nodes sit evenly around the radar, the first at the top", () => {
    expect(nodePosition(0, 4)).toEqual({ left: 50, top: 8 });
    expect(Math.round(nodePosition(1, 4).left)).toBe(92);
  });
});

describe("demo mode runs only in the demo workspace (organizations.is_demo)", () => {
  it("isDemoWorkspace is true only for is_demo === true", () => {
    expect(isDemoWorkspace({ is_demo: true })).toBe(true);
    for (const v of [{ is_demo: false }, { is_demo: null }, {}, null, undefined]) expect(isDemoWorkspace(v as never)).toBe(false);
  });

  it("the 'Demo workspace' label shows only for the demo workspace", () => {
    expect(renderToStaticMarkup(createElement(DemoWorkspaceChip, { show: true }))).toContain("Demo workspace");
    expect(renderToStaticMarkup(createElement(DemoWorkspaceChip, { show: false }))).toBe("");
  });

  const page = readFileSync("src/routes/_authenticated/client.positions.$id_.launch.tsx", "utf8");
  const fns = readFileSync("src/lib/client/demo-launch.functions.ts", "utf8");

  it("the page gates replay and the staff controls on is_demo (and staff)", () => {
    expect(page).toMatch(/demoReplay=\{isDemo && replay === "demo"\}/);
    expect(page).toMatch(/autoReplay=\{isDemo && replay === "demo"\}/);
    expect(page).toMatch(/const toolbar =\s*isDemo && isStaff \?/);
  });

  it("the server refuses a demo launch outside the demo workspace, and for non-staff", () => {
    const run = fns.slice(fns.indexOf("export const runDemoLaunch"), fns.indexOf("export const getDemoReplayRole"));
    const staff = run.indexOf('throw new Error("forbidden")');
    const demo = run.indexOf("readDemoFlag(data.orgId)");
    const insert = run.indexOf(".insert(");
    expect(staff).toBeGreaterThan(0);
    expect(demo).toBeGreaterThan(0);
    expect(insert).toBeGreaterThan(Math.max(staff, demo));
    const replay = fns.slice(fns.indexOf("export const getDemoReplayRole"));
    expect(replay.indexOf("readDemoFlag(data.orgId)")).toBeLessThan(replay.indexOf('.from("positions")'));
  });

  it("the launch page is the role page when the switch is off", () => {
    expect(page).toMatch(/if \(flag\.data\?\.v2 !== true\) \{\s*return \(\s*<Navigate to="\/client\/positions\/\$id"/);
  });

  it("only the switch sends a submitted role to its launch sequence", () => {
    const edit = readFileSync("src/routes/_authenticated/client.positions.$id_.edit.tsx", "utf8");
    expect(edit).toMatch(/submittedTo=\{experienceV2 \? `\/client\/positions\/\$\{initial\.id\}\/launch` : undefined\}/);
    const wizard = readFileSync("src/components/positions/PositionEditWizard.tsx", "utf8");
    expect(wizard).toContain("navigate({ to: submittedTo ?? returnTo });");
  });
});
