import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import * as React from "react";
import {
  digestRadar,
  orgUsesRadarVoice,
  radarNotificationEmail,
  revealPath,
  NEW_CANDIDATE_LOOKBACK_MS,
} from "@/lib/client/radar-email";
import { renderEmail } from "@/lib/notification-email.server";
import { template as digest } from "@/lib/email-templates/client-weekly-digest";

const ORG = "11111111-1111-1111-1111-111111111111";

describe("Radar emails · links into Screen 7", () => {
  it("builds the reveal link with org and since", () => {
    expect(revealPath(ORG, 1_700_000_000_123)).toBe(`/client/candidates/reveal?org=${ORG}&since=1700000000123`);
    expect(revealPath(null, 0)).toBe("/client/candidates/reveal");
  });
});

describe("Radar emails · new candidate", () => {
  const now = 1_800_000_000_000;
  it("only rewords new-candidate events", () => {
    expect(radarNotificationEmail({ event_type: "message_sent", title: "t", body: null, organization_id: ORG, nowMs: now })).toBeNull();
    expect(radarNotificationEmail({ event_type: "approval_needed", title: "t", body: null, organization_id: ORG, nowMs: now })).toBeNull();
  });
  it("keeps today's facts and has one button into the reveal", () => {
    const e = radarNotificationEmail({
      event_type: "candidate_published",
      title: "New candidate delivered",
      body: "A vetted candidate is available in your workspace.",
      organization_id: ORG,
      nowMs: now,
    })!;
    expect(e.title).toBe("Deep Search Radar found a new candidate for you");
    expect(e.context).toBe("New candidate delivered · A vetted candidate is available in your workspace.");
    expect(e.actionLabel).toBe("Watch the scoring reveal");
    expect(e.actionPath).toBe(revealPath(ORG, now - NEW_CANDIDATE_LOOKBACK_MS));
    const html = renderEmail({ ...e, actionUrl: `https://taasflow.com${e.actionPath}`, eyebrow: "Deep Search Radar" });
    // One button (the only link styled as one), and it goes to the reveal.
    expect(html.match(/background:#2563eb/g)?.length).toBe(1);
    expect(html).toContain(`href="https://taasflow.com${e.actionPath.replace(/&/g, "&amp;")}"`);
    expect(html).toContain("Deep Search Radar</p>");
  });
  it("shortlist_ready has its own wording", () => {
    const e = radarNotificationEmail({ event_type: "shortlist_ready", title: "Shortlist ready", body: null, organization_id: ORG, nowMs: now })!;
    expect(e.title).toMatch(/shortlist ready/);
    expect(e.context).toBe("Shortlist ready");
  });
  it("today's email keeps its header line", () => {
    expect(renderEmail({ title: "t", body: "b", actionLabel: "Go", actionUrl: "https://x" })).toContain("Hiring intelligence</p>");
  });
});

describe("Radar emails · weekly digest", () => {
  const week = Date.UTC(2026, 11, 10);
  it("headline only from the digest's own counts", () => {
    expect(digestRadar([{ title: "Senior IP Attorney", newCandidates: 3 }], ORG, week).headline).toBe(
      "3 new candidates for Senior IP Attorney this week.",
    );
    expect(digestRadar([{ title: "A", newCandidates: 1 }, { title: "B", newCandidates: 0 }], ORG, week).headline).toBe(
      "1 new candidate for A this week.",
    );
    expect(
      digestRadar([{ title: "A", newCandidates: 1 }, { title: "B", newCandidates: 4 }, { title: "C", newCandidates: 2 }], ORG, week).headline,
    ).toBe("7 new candidates this week, led by B and 2 other roles.");
  });
  it("with nothing new, says so and opens the workspace", () => {
    const r = digestRadar([], ORG, week);
    expect(r.headline).toMatch(/No new candidates yet/);
    expect(r.buttonPath).toBe(`/client?org=${ORG}`);
  });
  it("button goes to the reveal from the start of the week", () => {
    expect(digestRadar([{ title: "A", newCandidates: 2 }], ORG, week).buttonPath).toBe(revealPath(ORG, week));
  });

  it("template: today's digest is unchanged without radar", async () => {
    const data = digest.previewData;
    expect(digest.subject(data)).toBe("Your week in hiring — Northwind Group");
    const html = await render(React.createElement(digest.component, data));
    expect(html).toContain("Open your dashboard");
    expect(html).toContain("Your week in hiring");
  });
  it("template: radar version has the headline, its subject and one button", async () => {
    const radar = { headline: "3 new candidates for X this week.", subject: "Deep Search Radar · 3 new candidates for X this week", buttonLabel: "Watch them in the scoring reveal", buttonUrl: "https://taasflow.com/client/candidates/reveal" };
    const data = { ...digest.previewData, radar };
    expect(digest.subject(data)).toBe(radar.subject);
    const html = await render(React.createElement(digest.component, data));
    expect(html).toContain(radar.headline);
    expect(html).toContain("Watch them in the scoring reveal");
    expect(html).not.toContain("Open your dashboard");
    // Same facts as today's digest below the headline.
    expect(html).toContain("Head of Revenue Operations");
  });
});

describe("Radar emails · switch read fails closed", () => {
  const admin = (result: unknown, throws = false) => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            if (throws) throw new Error("boom");
            return result;
          },
        }),
      }),
    }),
  });
  it("on only when the column is true", async () => {
    expect(await orgUsesRadarVoice(admin({ data: { client_experience_v2: true }, error: null }), ORG)).toBe(true);
    expect(await orgUsesRadarVoice(admin({ data: { client_experience_v2: false }, error: null }), ORG)).toBe(false);
  });
  it("missing column, error, throw or no org means today's emails", async () => {
    expect(await orgUsesRadarVoice(admin({ data: null, error: { message: "column does not exist" } }), ORG)).toBe(false);
    expect(await orgUsesRadarVoice(admin(null, true), ORG)).toBe(false);
    expect(await orgUsesRadarVoice(admin({ data: { client_experience_v2: true }, error: null }), null)).toBe(false);
  });
  it("caches per workspace", async () => {
    const cache = new Map<string, boolean>();
    await orgUsesRadarVoice(admin({ data: { client_experience_v2: true }, error: null }), ORG, cache);
    expect(await orgUsesRadarVoice(admin(null, true), ORG, cache)).toBe(true);
  });
});
