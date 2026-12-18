import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RadarScan } from "../radar-scan";
import { DraftRoleCard, LiveRoleRadarHeader } from "../role-radar-header";
import { MissionLaunchPanel } from "../launch-panel";
import { StageBar } from "../stage-bar";
import { radarScanModel } from "@/lib/client/radar-scan";
import { liveRoleRadarHeader } from "@/lib/client/role-radar-header";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = src("src/styles/mission-control.css");

describe("H2 · Radar stat tiles lay out at every width", () => {
  it("uses the container layout and tiles with a minimum width", () => {
    const html = renderToStaticMarkup(createElement(RadarScan, { model: radarScanModel({ blueprintStatus: "ready", summary: { mustHaves: 4, screeningQuestions: 3, confidence: 0.8 } }) }));
    expect(html).toContain("mc-scan ");
    expect(html).toContain("mc-scan__layout");
    expect(html).toContain("mc-scan__tiles");
    expect(html).not.toContain("lg:grid-cols-[minmax(0,520px)_1fr]");
    // The Status tile's word value is marked so it can use a smaller size.
    expect(html).toMatch(/data-kind="text"[^>]*>[\s\S]*?Status/);
    expect(css).toMatch(/\.tf-mc \.mc-scan \{ container-type: inline-size; \}/);
    expect(css).toMatch(/\.tf-mc \.mc-scan__tiles \{[^}]*minmax\(10rem, 1fr\)/);
    expect(css).toMatch(/\.tf-mc \.mc-scan__tiles \.mc-stat__label \{[^}]*hyphens: manual/);
  });
});

describe("H3 · a draft says one thing", () => {
  it("renders the draft line and Finish role", () => {
    const html = renderToStaticMarkup(createElement(DraftRoleCard, { positionId: "p1", canEdit: true }));
    expect(html).toContain("Draft — nothing is running yet. Finish the role and deploy when ready.");
    expect(html).toContain("Finish role");
    expect(html).not.toMatch(/preparing|email|Briefed|pilot/i);
    expect(renderToStaticMarkup(createElement(DraftRoleCard, { positionId: "p1", canEdit: false }))).not.toContain("Finish role");
  });

  it("the role page hides the radar scan, launch panel and Briefed tracker for a draft", () => {
    const page = src("src/routes/_authenticated/client.positions.$id.tsx");
    // QA 18 Dec: the radar's condition and the setup blocks' both exclude a draft.
    expect(page).toContain("{experienceV2 && radarScanShown ? (\n          <RadarScan");
    expect(page).toContain("const radarScanShown = experienceV2 && !draftV2 &&");
    expect(page).toContain("experienceV2 && setupBlocksV2 && (data as AnyRow).launch");
    expect(page).toContain("const setupBlocksV2 = experienceV2 && !draftV2 && !archivedV2 && !reviewV2;");
    expect(page).toContain("{draftV2 || archivedV2 || reviewV2 || liveV2 ? null : (\n        <RoleStatusSection");
    expect(page).toContain("hideClientNotes={draftV2}");
  });

  it("the blueprint panel never prints a pilot length without a number", () => {
    const panel = src("src/components/positions/generated-blueprint-panel.tsx");
    expect(panel).not.toMatch(/pilot runs in days/);
    expect(src("src/lib/email-templates/express-welcome.tsx")).not.toMatch(/runs in days/);
  });
});

describe("Live role · radar header and folded setup", () => {
  it("renders the orb and the one line", () => {
    const html = renderToStaticMarkup(
      createElement(LiveRoleRadarHeader, { model: liveRoleRadarHeader({ waitingOnYou: 6, offers: 2, offerDays: 126 }) }),
    );
    expect(html).toContain("mc-orb");
    expect(html).toContain("6 decisions waiting on you · 2 offers out for 126 days");
  });

  it("folds the setup steps into a disclosure", () => {
    const model = {
      headline: "Search live",
      stages: [{ key: "received", label: "Role received", state: "done", at: null }],
      channels: [],
      metrics: [],
      nextAction: null,
      expectedLine: null,
      delayed: false,
      orb: "working",
      seeCandidates: false,
    } as never;
    const folded = renderToStaticMarkup(
      createElement(MissionLaunchPanel, { model, roleTitle: "Ops", positionId: "p1", collapseSetup: { complete: true } }),
    );
    expect(folded).toContain("<details");
    expect(folded).toContain("Setup complete");
    expect(folded).toContain("show steps");
    const open = renderToStaticMarkup(createElement(MissionLaunchPanel, { model, roleTitle: "Ops", positionId: "p1" }));
    expect(open).not.toContain("<details");
  });
});

describe("M5 · stage labels never break inside a word", () => {
  it("marks the current label and keeps words whole", () => {
    const html = renderToStaticMarkup(createElement(StageBar, { index: 1, tone: "cyan" }));
    expect(html).toContain('data-current="true"');
    expect(html).toContain("mc-stagebar-wrap");
    const rule = /\.tf-mc \.mc-stagebar__label \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("white-space: nowrap");
    expect(rule).not.toMatch(/hyphens: auto|break-word/);
    expect(src("src/components/client/role-progress-tracker.tsx")).not.toContain("hyphens-auto");
  });
});

describe("M4 · the board scrolls instead of clipping", () => {
  it("gives columns a minimum width from lg", () => {
    const board = src("src/components/client/position-detail/pipeline-board.tsx");
    // QA 18 Dec round 2 (item 11): 10rem lets all six fit in ~1,073px at 1440px.
    expect(board).toContain("lg:auto-cols-[minmax(10rem,1fr)]");
    expect(board).toContain("lg:overflow-x-auto");
    expect(board).not.toContain("lg:grid-cols-6");
  });
});

describe("Candidates page (M7, L2, L3)", () => {
  const page = src("src/routes/_authenticated/client.candidates.index.tsx");
  it("prefetches the first list and never shows 'not current' while loading", () => {
    expect(page).toContain("loaderDeps: ({ search }) => ({ org: search.org ?? null })");
    expect(page).toContain('loading={kpiPanel.loading || (rowsStatus !== "success" && !kpiPanel.isError)}');
    expect(src("src/components/client/candidates/hiring-snapshot.tsx")).toContain("const skeleton = loading && !part;");
    expect(src("src/components/client/candidates/filters-panel.tsx")).not.toContain("Loading candidates…");
  });
  it("the listening strip counts every loaded candidate, not the filtered view", () => {
    // Round 3: still every loaded candidate, and with a fit band chosen the
    // line reads every band from its own query (scoredRows).
    expect(page).toContain("rows={scoredRows}");
    expect(page).toMatch(/search\.fit === "all"\s*\?\s*rowsStatus === "success"\s*\?\s*\(rowsRaw as ClientCandidateDTO\[\]\)/);
  });
  it("the compare tray sits in the content column", () => {
    expect(css).toMatch(/\.tf-mc \.mc-compare-tray \{\s*left: calc\(var\(--ws-sidebar-w/);
    expect(src("src/components/workspace/workspace-shell.tsx")).toContain('"--ws-sidebar-w"');
  });
});
