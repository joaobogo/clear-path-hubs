import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RadarScan } from "../radar-scan";
import { isPreparingOnRolePage, radarScanModel, RADAR_SCAN_STEPS, SCAN_PENDING } from "@/lib/client/radar-scan";
import { BLUEPRINT_STAGES } from "@/lib/express-intake-schema";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const render = (status: string, extra: Partial<Parameters<typeof radarScanModel>[0]> = {}) =>
  renderToStaticMarkup(createElement(RadarScan, { model: radarScanModel({ blueprintStatus: status, ...extra }) }));

const COMMITMENT = { shortlist_size: 5, first_shortlist_days: 10 };
const SUMMARY = { mustHaves: 6, screeningQuestions: 4, confidence: 0.82 };

describe("Screen 4 · Deep Search Radar prepares your role (spec section 6)", () => {
  const cases: Array<[string, number, number]> = [
    // status, active step, lit labels
    ["not_started", 0, 0],
    ["queued", 0, 0],
    ["analyzing_jd", 0, 3],
    ["researching_company", 1, 5],
    ["drafting_blueprint", 2, 7],
  ];
  it.each(cases)("%s → step %i in progress, %i labels lit, no number shown", (status, step, lit) => {
    const m = radarScanModel({ blueprintStatus: status, summary: SUMMARY, commitment: COMMITMENT });
    expect(m.phase).toBe("preparing");
    expect(m.stepIndex).toBe(step);
    expect(m.lit).toBe(lit);
    expect(m.steps[step].state).toBe("active");
    expect(m.steps.slice(0, step).every((s) => s.state === "done")).toBe(true);
    expect(m.steps.slice(step + 1).every((s) => s.state === "pending")).toBe(true);
    expect(m.title).toBe("Deep Search Radar is preparing your role…");
    expect(m.eyebrow).toBe("DEEP SEARCH RADAR · PREPARING YOUR ROLE");
    // Even with a summary and a commitment passed in, no number before ready.
    // QA 18 Dec round 2 (item 10): no "…" tiles before ready, only the checklist.
    expect(m.tiles).toEqual([]);
    const text = textOf(render(status, { summary: SUMMARY, commitment: COMMITMENT }));
    expect(text).not.toMatch(/\d/);
    expect(text).toContain(RADAR_SCAN_STEPS[step]);
    expect(text).not.toContain("Must-haves found");
    expect(text).not.toContain("Blueprint confidence");
  });

  it("ready → all steps done, numbers from the summary and commitment", () => {
    const m = radarScanModel({ blueprintStatus: "ready", summary: SUMMARY, commitment: COMMITMENT });
    expect(m.phase).toBe("ready");
    expect(m.eyebrow).toBe("BLUEPRINT READY");
    expect(m.title).toBe("Your role blueprint is ready.");
    expect(m.steps.every((s) => s.state === "done")).toBe(true);
    expect(m.centre).toBe("6 must-haves");
    expect(Object.fromEntries(m.tiles.map((t) => [t.label, t.value]))).toEqual({
      "Must-haves found": "6",
      "Screening questions": "4",
      "Blueprint confidence": "82%",
      "Shortlist size": "5",
      "First shortlist": "10 days",
      Status: "Ready",
    });
  });

  it("ready without a commitment or confidence hides those tiles", () => {
    const m = radarScanModel({ blueprintStatus: "ready", summary: { ...SUMMARY, confidence: 0 } });
    expect(m.tiles.map((t) => t.label)).toEqual(["Must-haves found", "Screening questions", "Status"]);
  });

  it("ready shows its button; preparing never does", () => {
    const action = { label: "See your search channels", to: "/client/positions/$id" };
    const ready = renderToStaticMarkup(
      createElement(RadarScan, { model: radarScanModel({ blueprintStatus: "ready", summary: SUMMARY }), readyAction: action }),
    );
    expect(ready).toContain("See your search channels");
    const preparing = renderToStaticMarkup(
      createElement(RadarScan, { model: radarScanModel({ blueprintStatus: "drafting_blueprint" }), readyAction: action }),
    );
    expect(preparing).not.toContain("See your search channels");
  });

  it("failed → attention orb and the existing hand-off copy, no steps, no numbers", () => {
    const html = render("failed");
    expect(html).toContain('data-state="attention"');
    expect(textOf(html)).toContain("Handed to a TaaSFlow specialist");
    expect(html).not.toContain("Preparation steps");
    expect(textOf(html)).not.toMatch(/\d/);
  });

  it("matches the confirmation page's reading of every status", () => {
    // The confirmation page: ready when "ready", hand-off when "failed",
    // otherwise its index in BLUEPRINT_STAGES. Ours never runs ahead of it.
    for (const s of BLUEPRINT_STAGES) {
      const m = radarScanModel({ blueprintStatus: s.key });
      if (s.key === "ready") expect(m.phase).toBe("ready");
      else expect(m.phase).toBe("preparing");
    }
    expect(radarScanModel({ blueprintStatus: "failed" }).phase).toBe("failed");
  });

  it("shows on the role page exactly while today's preparation panel does", () => {
    const panel = readFileSync("src/components/positions/generated-blueprint-panel.tsx", "utf8");
    // The panel's own rule, which isPreparingOnRolePage mirrors.
    expect(panel).toMatch(
      /positionStatus !== "closed" && !ready && status !== "none" && !!status && !isDecisionReady/,
    );
    expect(panel).toMatch(/positionStatus === "active" \|\| positionStatus === "closed" \|\| positionStatus === "archived"/);
    const cases: Array<[Record<string, string | null>, boolean]> = [
      [{ status: "draft", blueprint_status: "analyzing_jd" }, true],
      [{ status: "submitted", blueprint_status: "failed" }, true],
      [{ status: "draft", blueprint_status: "ready" }, false],
      [{ status: "draft", blueprint_status: null }, false],
      [{ status: "active", blueprint_status: "analyzing_jd" }, false],
      [{ status: "closed", blueprint_status: "queued" }, false],
      [{ status: "archived", blueprint_status: "queued" }, false],
    ];
    for (const [pos, want] of cases) expect(isPreparingOnRolePage(pos), JSON.stringify(pos)).toBe(want);
  });
});
