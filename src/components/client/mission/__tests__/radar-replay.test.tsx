import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RadarReplayControl, RadarReplayPanel } from "../radar-replay";
import { LiveRoleRadarHeader } from "../role-radar-header";
import { buildReplayTimeline } from "@/lib/client/radar-replay";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children, to }: { children: unknown; to: string }) => createElement("a", { href: to }, children as never),
}));

const EVENTS = buildReplayTimeline({
  position: { created_at: "2026-03-01T09:00:00Z", approved_at: "2026-03-02T10:00:00Z", published_at: "2026-03-03T10:00:00Z" },
  candidates: [{ matchId: "m1", name: "Ana Silva", score: 97 }],
  stages: [{ matchId: "m1", toStage: "shortlisted", at: "2026-03-09T10:00:00Z" }],
});
const noop = () => {};

describe("Radar replay control", () => {
  it("is hidden while loading or with no history, and honest with too little", () => {
    expect(renderToStaticMarkup(createElement(RadarReplayControl, { events: null, open: false, onOpen: noop }))).toBe("");
    expect(renderToStaticMarkup(createElement(RadarReplayControl, { events: [], open: false, onOpen: noop }))).toBe("");
    const little = renderToStaticMarkup(
      createElement(RadarReplayControl, { events: EVENTS.slice(0, 2), open: false, onOpen: noop }),
    );
    expect(little).toContain("Not enough history yet");
    expect(little).not.toContain("<button");
  });

  it("is an icon button with a label when there is a story", () => {
    const html = renderToStaticMarkup(createElement(RadarReplayControl, { events: EVENTS, open: false, onOpen: noop }));
    expect(html).toContain("<button");
    expect(html).toContain("<svg");
    expect(html).toContain("Replay");
  });

  it("sits in the live Radar card header", () => {
    const html = renderToStaticMarkup(
      createElement(LiveRoleRadarHeader, {
        model: { line: "1 shortlisted", orb: "working" } as never,
        replayEvents: EVENTS,
      }),
    );
    expect(html).toContain('data-testid="radar-replay-open"');
    expect(html.indexOf("DEEP SEARCH RADAR")).toBeLessThan(html.indexOf("radar-replay-open"));
    // Closed: the one orb shows, no replay radar.
    expect(html).toContain("mc-orb");
    expect(html).not.toContain("mc-radar");
  });
});

describe("Radar replay panel", () => {
  it("starts at the beginning with controls, every line listed", () => {
    const html = renderToStaticMarkup(createElement(RadarReplayPanel, { events: EVENTS, onClose: noop }));
    expect(html).toContain('type="range"');
    expect(html).toContain('aria-label="Pause replay"');
    expect(html).toContain('aria-label="Skip to the end"');
    expect(html).toContain("Shortlisted: Ana Silva · 97 🦄");
    expect(html).not.toContain('data-played="true"');
    expect(html).not.toContain("mc-orb");
  });

  it("under reduced motion shows the whole list statically, no player", () => {
    const html = renderToStaticMarkup(createElement(RadarReplayPanel, { events: EVENTS, onClose: noop, reducedMotion: true }));
    expect(html).not.toContain('type="range"');
    expect(html).not.toContain('data-played="false"');
    expect(html.match(/data-played="true"/g)?.length).toBe(EVENTS.length);
    expect(html).toContain('data-phase="ready"');
  });

  it("lays out by the card's own width, not the viewport", () => {
    const html = renderToStaticMarkup(createElement(RadarReplayPanel, { events: EVENTS, onClose: noop }));
    expect(html).toContain("mc-replay__grid");
    expect(html).toMatch(/<time class="mc-replay__stamp[^"]*" dateTime="2026-03-09T10:00:00Z"[^>]*>9 Mar 2026<\/time>/);
    const css = readFileSync("src/styles/mission-control.css", "utf8");
    const block = css.slice(css.indexOf("/* round 3 · radar replay"), css.indexOf("/* wave 5 · phone 390"));
    expect(block).toMatch(/\.mc-replay \{[^}]*container: mc-replay \/ inline-size/);
    expect(block).toMatch(/@container mc-replay \(min-width: 640px\) \{\s*\.tf-mc \.mc-replay__grid \{ grid-template-columns: minmax\(0, 300px\)/);
    expect(block).not.toMatch(/@media \(min-width: 768px\)/);
  });

  it("keyframes and transitions in its CSS move only transform and opacity", () => {
    const css = readFileSync("src/styles/mission-control.css", "utf8");
    const block = css.slice(css.indexOf("/* round 3 · radar replay"));
    expect(block).not.toMatch(/@keyframes/);
    for (const m of block.matchAll(/transition:\s*([^;]+);/g)) {
      expect(m[1]).not.toMatch(/\b(height|width|top|left|margin|padding)\b/);
    }
  });
});
