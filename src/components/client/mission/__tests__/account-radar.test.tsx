/**
 * Review 3, wave 2: the Radar line on Account > Setup, Plan & billing and
 * Notifications, and the small fixes that ship with it.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { ClientExperienceContext } from "@/hooks/use-client-experience-v2";
import { RadarLine } from "../radar-line";
import {
  notificationsRadarText,
  planRadarText,
  setupRadarText,
} from "../account-radar-text";
import { defaultPreferences } from "@/lib/client-notification-prefs";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("setup line", () => {
  it("counts the steps done and names the next one", () => {
    expect(setupRadarText({ complete: ["workspace", "role", "requirements"], live: false })).toBe(
      "3 of 10 set up · next: check the role summary we built",
    );
    expect(setupRadarText({ complete: [], live: false })).toBe(
      "0 of 10 set up · next: create or confirm workspace",
    );
  });
  it("a live workspace is not told it has work outstanding", () => {
    expect(setupRadarText({ complete: ["workspace", "role"], live: true })).toBe(
      "2 of 10 set up · your workspace is live, the rest is optional",
    );
  });
});

describe("plan line", () => {
  it("names the plan and the per-role arrangement, as the panel does", () => {
    expect(
      planRadarText({ subscription: { label: "Growth" }, allowance: null, plan: null }),
    ).toBe("You're on Growth. You pay per role when it goes live.");
    expect(
      planRadarText({
        subscription: null,
        allowance: { label: "Pilot", rolesTotal: 1, rolesRemaining: 1, source: "package" },
        plan: null,
      }),
    ).toBe("You're on Pilot. 1 of 1 roles left to open.");
  });
  it("never invents a plan", () => {
    expect(planRadarText({ subscription: null, allowance: null, plan: { label: null } })).toMatch(
      /^No plan on record yet/,
    );
  });
});

describe("notifications line", () => {
  it("reads the saved settings", () => {
    expect(notificationsRadarText(defaultPreferences())).toBe(
      "You'll hear from Deep Search Radar by email when a new shortlist arrives, a decision is overdue, a candidate answers an offer or we need an answer from your team.",
    );
    const row = {
      ...defaultPreferences(),
      pref_shortlist_delivered: "off",
      pref_offer_response: "daily",
      pref_weekly_summary: "immediate",
    } as const;
    expect(notificationsRadarText(row)).toBe(
      "You'll hear from Deep Search Radar by email when a decision is overdue or we need an answer from your team. Offer responses come in the daily digest. Plus a weekly summary every Monday.",
    );
  });
});

describe("the Radar line is switch-only", () => {
  it("renders nothing with the new look off", () => {
    expect(renderToStaticMarkup(<RadarLine>3 of 10 set up</RadarLine>)).toBe("");
  });
  it("renders the orb and the line with it on", () => {
    const html = renderToStaticMarkup(
      <ClientExperienceContext.Provider value={true}>
        <RadarLine>3 of 10 set up</RadarLine>
      </ClientExperienceContext.Provider>,
    );
    expect(html).toContain('data-size="48"');
    expect(html).toContain("3 of 10 set up");
  });
});

describe("wave 2 fixes", () => {
  it("Setup uses the Account page's container, so the tab row does not shift", () => {
    const account = src("src/routes/_authenticated/client.account.tsx");
    const setup = src("src/routes/_authenticated/client.onboarding.tsx");
    const container = "mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6";
    expect(account).toContain(container);
    expect(setup).toContain(container);
    expect(src("src/styles/workspace-system.css")).toMatch(/scrollbar-gutter:\s*stable/);
  });
  it("the sidebar's You items are not faded", () => {
    expect(src("src/components/workspace/workspace-shell.tsx")).not.toContain("text-muted-foreground/75");
  });
  it("My profile shows the demo workspace bar like the other client pages", () => {
    expect(src("src/routes/_authenticated/me.tsx")).toMatch(/topBanner=\{v2 \? <DemoWorkspaceLabel/);
  });
  it("/start on a phone uses the 64px ball and keeps the hand-over name", () => {
    const start = src("src/routes/start.tsx");
    expect(start).toContain('viewTransitionName: "tf-radar"');
    expect(start).toMatch(/sm:hidden">\s*<RadarOrb size="M"/);
    expect(start).toMatch(/hidden sm:inline-block">\s*<RadarOrb size="L"/);
  });
  it("/login wears the /start look and keeps its copy", () => {
    const login = src("src/routes/login.tsx");
    expect(login).toContain("<MissionControlScope>");
    expect(login).toContain("Welcome back.");
    expect(login).toContain("Deep Search Radar kept working while you were away.");
    expect(login).toContain("Joining a teammate's workspace?");
    expect(login).toContain("directContactMailto(\"Sign-in problem\")");
    expect(login).toMatch(/className="mc-card/);
  });
});
