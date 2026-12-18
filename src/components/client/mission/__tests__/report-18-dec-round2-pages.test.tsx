/**
 * Report of 18 Dec, round 2: Messages, Account > Workspace, My profile /
 * Privacy, Plan & billing, Setup, Notifications, Talent pool, Overview,
 * Roles list (Archived) and the preview "Sign in" link.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { ClientExperienceContext } from "@/hooks/use-client-experience-v2";
import { messagesRadarCounts, messagesRadarText } from "../messages-radar-text";
import { MessagesFrameView, MessagesRadarLine, RadarEmptyCard } from "../messages-radar";
import { workspaceRadarText } from "../account-radar-text";
import { signInEmailState } from "@/components/account/email-change-card";
import { setupIntroText, ONBOARDING_STEPS } from "@/lib/onboarding/onboarding-steps";
import { defaultModeNote, NOTIFICATION_EVENTS } from "@/lib/client-notification-prefs";
import { showRolesRefreshSkeleton } from "@/lib/client-role-status-tabs";
import { SurfaceState } from "@/components/ds/surface-state";
import { resolveNoRolesState } from "@/lib/empty-states/empty-state-catalogue";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("Messages Radar line", () => {
  it("counts threads with messages and the ones waiting on you", () => {
    const threads = [
      { message_count: 3, unread: 1 },
      { message_count: 5, unread: 0 },
      { message_count: 0, unread: 0 },
    ];
    expect(messagesRadarCounts(threads)).toEqual({ threads: 2, waiting: 1 });
    expect(messagesRadarText(threads)).toBe("2 threads, 1 waiting on you");
  });
  it("says so when nothing waits, and when there is nothing yet", () => {
    expect(messagesRadarText([{ message_count: 1, unread: 0 }])).toBe(
      "1 thread, nothing waiting on you",
    );
    expect(messagesRadarText([])).toBe(
      "No messages yet. Each role and each candidate gets its own thread here.",
    );
  });
  it("renders nothing with the new look off, the line with it on", () => {
    const threads = [{ message_count: 2, unread: 1 }];
    expect(renderToStaticMarkup(<MessagesRadarLine threads={threads} />)).toBe("");
    const html = renderToStaticMarkup(
      <ClientExperienceContext.Provider value={true}>
        <MessagesRadarLine threads={threads} />
      </ClientExperienceContext.Provider>,
    );
    expect(html).toContain('data-testid="messages-radar-line"');
    expect(html).toContain("1 thread, 1 waiting on you");
  });
  it("uses the other pages' container only with the new look on", () => {
    const on = renderToStaticMarkup(<MessagesFrameView v2>x</MessagesFrameView>);
    const off = renderToStaticMarkup(<MessagesFrameView v2={false}>x</MessagesFrameView>);
    expect(on).toContain("mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8");
    expect(off).toContain('class="space-y-5"');
    expect(on).toContain('data-mc-surface="messages"');
    expect(off).toContain('data-mc-surface="messages"');
  });
  it("the empty state is one friendly card without the Status / Right now boxes", () => {
    const html = renderToStaticMarkup(
      <RadarEmptyCard
        content={{
          id: "messages.none",
          icon: "messages",
          tone: "expected",
          title: "No conversations yet",
          why: "Threads are attached to a role or a candidate.",
          expected: "x",
          populates: "Every message stays in its thread.",
          activity: "Nothing is happening in this area right now.",
        }}
      />,
    );
    expect(html).toContain("No conversations yet");
    expect(html).toContain('data-size="M"');
    expect(html).not.toContain("Right now");
    expect(html).not.toContain("Nothing is happening");
  });
  it("the route stays free of the switch", () => {
    const route = src("src/routes/_authenticated/client.conversations.index.tsx");
    expect(route).not.toMatch(/useClientExperienceV2|tf-mc|MissionControlScope/);
    // Round 3: the count line lives in the Radar header (MessagesHeader).
    expect(route).toContain("<MessagesHeader");
    expect(route).toContain("<MessageThreadList");
  });
});

describe("Account > Workspace Radar line", () => {
  it("counts live and under-review roles from the rows the tab loads", () => {
    expect(
      workspaceRadarText([
        { status: "active", title: "Engineer" },
        { status: "under_review", title: "Designer" },
        { status: "draft", title: "Draft role" },
        { status: "archived", title: "Old" },
      ]),
    ).toBe("1 role live, 1 under review");
    expect(workspaceRadarText([{ status: "active" }, { status: "approved" }])).toBe("2 roles live");
    expect(workspaceRadarText([])).toBe(
      "No roles live yet. Add a role and Deep Search Radar starts searching.",
    );
  });
  it("leaves test roles out", () => {
    expect(workspaceRadarText([{ status: "active", title: "QA-123 smoke" }])).toContain(
      "No roles live yet",
    );
  });
});

describe("My profile / Privacy", () => {
  it("the sign-in email never stays on Loading once the read is over", () => {
    expect(signInEmailState({ current: null, fallback: null, loading: true })).toEqual({ kind: "loading" });
    expect(signInEmailState({ current: null, fallback: null, loading: false })).toEqual({ kind: "unknown" });
    expect(signInEmailState({ current: null, fallback: "rita@example.com", loading: true })).toEqual({
      kind: "known",
      email: "rita@example.com",
    });
    expect(signInEmailState({ current: "a@example.com", fallback: "b@example.com", loading: false })).toEqual({
      kind: "known",
      email: "a@example.com",
    });
  });
  it("the card has a timeout and does not hang on getUser alone", () => {
    const card = src("src/components/account/email-change-card.tsx");
    expect(card).toContain("EMAIL_LOOKUP_TIMEOUT_MS");
    expect(card).toContain("getSession()");
    expect(card).toContain(".catch(");
  });
  it("name and sign-in email appear once, on My profile", () => {
    const privacy = src("src/routes/_authenticated/me.privacy.tsx");
    const profile = src("src/routes/_authenticated/me.profile.tsx");
    expect(privacy).not.toContain("<EmailChangeCard");
    expect(privacy).not.toContain("<StaffProfileCard");
    expect(profile).toContain("<EmailChangeCard");
    expect(profile).toContain("<StaffProfileCard");
  });
  it("the demo bar's read is retried, not cached as missing for the session", () => {
    const label = src("src/components/client/mission/demo-workspace-label.tsx");
    expect(label).not.toContain("retry: false");
    expect(label).not.toContain("staleTime: Infinity");
  });
});

describe("Plan & billing, Setup, Notifications", () => {
  it("Plan & billing has one title and no second h1", () => {
    const plan = src("src/components/client/account/plan-tab.tsx");
    expect(plan).not.toContain("Plan and pricing");
    expect(plan).toContain("Plan &amp; billing");
    expect(plan).not.toContain("<h1");
  });
  it("Setup says All set once every step is done", () => {
    expect(setupIntroText(ONBOARDING_STEPS.map((s) => s.id))).toBe("All set · edit anything below.");
    expect(setupIntroText(["workspace"])).toMatch(/^10 steps, about \d+ min in total\./);
    expect(setupIntroText(undefined)).toMatch(/^10 steps/);
  });
  it("Setup step names wrap instead of truncating", () => {
    expect(src("src/components/client/onboarding/step-shell.tsx")).not.toContain(
      '"block truncate font-medium">{step.title}',
    );
  });
  it("the default note shows only when the value differs, and says it changed", () => {
    const weekly = NOTIFICATION_EVENTS.find((e) => e.key === "pref_weekly_summary")!;
    expect(defaultModeNote(weekly, weekly.defaultMode)).toBeNull();
    expect(defaultModeNote(weekly, "immediate")).toBe("Changed · default is off");
  });
});

describe("Talent pool subtitle", () => {
  it("matches what the pool shows (people still in play are listed)", () => {
    const page = src("src/routes/_authenticated/client.talent-pool.tsx");
    expect(page).not.toContain("Everyone on your current shortlists is under");
    expect(page).toContain("including people still in play");
  });
});

describe("Overview", () => {
  it("the sharpen banner sits below the hero as a slim row", () => {
    const home = src("src/components/client/mission/mission-control-home.tsx");
    const hero = home.indexOf("<RadarBriefingCard");
    const banner = home.indexOf("<RoleDetailsNeededBanner");
    expect(hero).toBeGreaterThan(-1);
    expect(banner).toBeGreaterThan(hero);
    expect(home.slice(banner, banner + 200)).toContain("slim");
  });
});

describe("Roles list, Archived tab", () => {
  it("the empty state drops the Status / Right now boxes", () => {
    const html = renderToStaticMarkup(
      <SurfaceState
        content={{ ...resolveNoRolesState({ status: "closed", hasAnyRole: true }), action: undefined, secondaryAction: undefined }}
        hideStatus
      />,
    );
    expect(html).not.toContain("Right now");
    expect(html).not.toContain("Nothing is happening");
    expect(html).toContain("Nothing archived");
  });
  it("no refresh skeleton after Restore empties the tab", () => {
    expect(showRolesRefreshSkeleton({ hasRoleData: false, rowCount: 0, isFetching: true, tabHadRows: false })).toBe(true);
    expect(showRolesRefreshSkeleton({ hasRoleData: true, rowCount: 0, isFetching: true, tabHadRows: false })).toBe(true);
    expect(showRolesRefreshSkeleton({ hasRoleData: true, rowCount: 0, isFetching: true, tabHadRows: true })).toBe(false);
    expect(showRolesRefreshSkeleton({ hasRoleData: true, rowCount: 2, isFetching: true, tabHadRows: true })).toBe(false);
  });
});

describe("preview Sign in", () => {
  it("the header's Sign in is an in-app link, not a jump to taasflow.com", () => {
    const header = src("src/components/layout/site-header.tsx");
    expect(header).not.toContain("<ProductionLink");
  });
});
