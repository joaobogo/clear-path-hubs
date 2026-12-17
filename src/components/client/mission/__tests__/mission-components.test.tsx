/**
 * Mission control base components (build spec v2, Appendix B) and the
 * Phase 1 guarantees around them: the orb is decoration only, a missing number
 * reads "No verified data yet", stage bars are announced as text, and the
 * client layout renders today's tree untouched when the switch is off.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RadarOrb } from "@/components/client/mission/radar-orb";
import { StatTile, NO_VERIFIED_DATA } from "@/components/client/mission/stat-tile";
import { StageBar } from "@/components/client/mission/stage-bar";
import { StatusPill } from "@/components/client/mission/status-pill";
import { MissionControlScope } from "@/components/client/mission/mission-control-scope";
import { TimelineStep } from "@/components/client/mission/timeline-step";
import { ChannelRow } from "@/components/client/mission/channel-row";
import { ActivityFeed } from "@/components/client/mission/activity-feed";
import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";

describe("RadarOrb", () => {
  it("is hidden from screen readers when decorative", () => {
    const html = renderToStaticMarkup(<RadarOrb size="L" state="working" label="ACTIVATE" />);
    expect(html).toMatch(/^<span class="mc-orb"[^>]*aria-hidden="true"/);
    expect(html).toContain('data-state="working"');
    expect(html).toContain('data-size="L"');
    expect(html).toContain("width:140px");
  });

  it("is built from the v3 layers", () => {
    const html = renderToStaticMarkup(<RadarOrb size="XL" />);
    for (const layer of ["o-halo", "o-core", "o-clip", "o-sw o-a", "o-sw o-b", "o-caustic", "o-spec", "o-ring", "o-orbit"]) {
      expect(html, layer).toContain(`class="${layer}"`);
    }
  });

  it("starts as on screen, so a server render shows a living orb once hydrated", () => {
    expect(renderToStaticMarkup(<RadarOrb size="M" />)).toContain('data-visible="true"');
  });

  it("as a button has a label and a 44px hit area even when small, layers hidden", () => {
    const html = renderToStaticMarkup(
      <RadarOrb size="S" asButton={{ label: "Start a new role", onClick: () => {} }} />,
    );
    expect(html).toMatch(/^<button type="button" class="mc-orb"/);
    expect(html).toContain('aria-label="Start a new role"');
    expect(html).toContain("min-width:44px");
    expect(html).toContain("min-height:44px");
    expect(html).toContain('<span aria-hidden="true"');
  });

  it("defaults to idle", () => {
    expect(renderToStaticMarkup(<RadarOrb size="M" />)).toContain('data-state="idle"');
  });
});

describe("StatTile", () => {
  it("null reads 'No verified data yet', never 0", () => {
    const html = renderToStaticMarkup(<StatTile label="Qualified" value={null} />);
    expect(html).toContain(NO_VERIFIED_DATA);
    expect(html).toContain('data-empty="true"');
    expect(html).not.toMatch(/>0</);
  });

  it("a real zero is shown as 0", () => {
    const html = renderToStaticMarkup(<StatTile label="Replied" value={0} />);
    expect(html).toContain(">0<");
    expect(html).not.toContain(NO_VERIFIED_DATA);
  });

  it("formats numbers and passes strings through", () => {
    expect(renderToStaticMarkup(<StatTile label="Reached" value={1284} />)).toContain("1,284");
    expect(renderToStaticMarkup(<StatTile label="Confidence" value={92} format={(v) => `${v}%`} />)).toContain(
      "92%",
    );
    expect(renderToStaticMarkup(<StatTile label="First shortlist" value="Within 7 days" />)).toContain(
      "Within 7 days",
    );
  });
});

describe("StageBar", () => {
  it("announces the stage as text with the existing labels", () => {
    const html = renderToStaticMarkup(<StageBar index={2} tone="cyan" />);
    expect(html).toContain('aria-label="Stage 3 of 5: Screening"');
    for (const label of ["Briefed", "Sourcing", "Screening", "Shortlist", "Offer"]) {
      expect(html).toContain(label);
    }
    expect(html.match(/data-on="true" data-tone="cyan"/g)?.length).toBe(3);
  });

  it("clamps an out-of-range index", () => {
    expect(renderToStaticMarkup(<StageBar index={9} tone="green" />)).toContain("Stage 5 of 5: Offer");
    expect(renderToStaticMarkup(<StageBar index={-1} tone="green" />)).toContain("Stage 1 of 5: Briefed");
  });
});

describe("other components", () => {
  it("StatusPill carries its words", () => {
    expect(renderToStaticMarkup(<StatusPill tone="green">10 waiting on you</StatusPill>)).toBe(
      '<span class="mc-pill mc-pill--green">10 waiting on you</span>',
    );
  });

  it("buttons are real buttons, type=button by default", () => {
    expect(renderToStaticMarkup(<PrimaryButton>Review candidates</PrimaryButton>)).toBe(
      '<button type="button" class="mc-btn mc-btn--primary">Review candidates</button>',
    );
    expect(renderToStaticMarkup(<SecondaryButton block>Open role</SecondaryButton>)).toContain(
      "mc-btn--secondary mc-btn--block",
    );
  });

  it("TimelineStep shows no date for a step with no record, and says its state in text", () => {
    const pending = renderToStaticMarkup(
      <TimelineStep stage={{ key: "candidates", label: "Candidates delivered", state: "pending", at: null }} />,
    );
    expect(pending).toContain("Candidates delivered");
    expect(pending).toContain("Not started");
    expect(pending).not.toMatch(/\d{1,2} [A-Z][a-z]{2}/);
    const done = renderToStaticMarkup(
      <TimelineStep
        stage={{ key: "received", label: "Role received", state: "done", at: "2026-12-14T10:00:00Z" }}
      />,
    );
    expect(done).toContain("14 Dec");
  });

  it("ChannelRow shows the channel's state label and its evidence", () => {
    const html = renderToStaticMarkup(
      <ChannelRow
        channel={{ key: "email", label: "Email", state: "active", evidence: "Outreach is running on this channel.", at: null }}
      />,
    );
    expect(html).toContain("Email");
    expect(html).toContain("Active");
    expect(html).toContain("Outreach is running on this channel.");
  });

  it("ActivityFeed has an honest empty state and respects max", () => {
    expect(renderToStaticMarkup(<ActivityFeed items={[]} />)).toContain("Nothing new yet");
    const items = Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      at: "2026-12-17T10:00:00Z",
      text: `Event ${i}`,
    }));
    const html = renderToStaticMarkup(<ActivityFeed items={items} max={4} />);
    expect(html.match(/<li /g)?.length).toBe(4);
  });
});

describe("MissionControlScope", () => {
  it("is the light .tf-mc wrapper (never .dark), motion on by default", () => {
    const html = renderToStaticMarkup(
      <MissionControlScope>
        <p>child</p>
      </MissionControlScope>,
    );
    expect(html).toBe(
      '<div class="tf-mc" data-motion="on" data-client-experience="v2"><p>child</p></div>',
    );
  });
});

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("client layout with the switch", () => {
  const layout = read("src/routes/_authenticated/client.tsx");

  it("switch off returns today's tree with no wrapper", () => {
    expect(layout).toMatch(/if \(!experienceV2\) return workspace;/);
    // The wrapper appears exactly once, after the early return.
    expect(layout.match(/<MissionControlScope>/g)?.length).toBe(1);
    expect(layout.indexOf("if (!experienceV2) return workspace;")).toBeLessThan(
      layout.indexOf("<MissionControlScope>"),
    );
  });

  it("reads the switch for the active workspace only", () => {
    // Loading-aware read (F-16): same workspace, same query, plus "still loading".
    expect(layout).toMatch(/useClientExperienceV2QueryState\(\s*active\?\.organization_id \?\? null,?\s*\)/);
  });
});
