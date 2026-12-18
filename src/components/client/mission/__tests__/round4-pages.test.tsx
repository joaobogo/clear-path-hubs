/**
 * Round 3 report → round 4 build (agent "pages"): one header everywhere, the
 * Overview's one review button, the bell rows (candidate names, role once,
 * relative dates), the live role's must-haves, the re-check line, Privacy's
 * one banner, the Setup skeleton, and the calm stage age.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import {
  compactRelativeTime,
  groupCandidateName,
  groupNotifications,
  type NotificationRecord,
} from "@/lib/notifications/notification-tiers";
import { candidateNameLookups, withCandidateNames } from "@/lib/notifications/notification-position";
import { computeRoleProgress, STAGE_AGE_WINDOW_DAYS } from "@/lib/client-role-progress";
import { ONBOARDING_STEPS } from "@/lib/onboarding/onboarding-steps";
import { AccountRadarHeaderView } from "../account-header";
import { teamRadarText } from "../account-radar-text";
import { radarRowLines } from "../bell-row";
import { oneReviewPerScreen } from "../overview-model";
import { RecheckLineView } from "../recheck-line";
import { RoleMustHaves } from "../role-must-haves";
import { OnboardingWizardSkeleton } from "@/components/client/onboarding/onboarding-wizard";
import { tileGridClass } from "@/routes/_authenticated/client.account";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

async function renderWithRouter(node: React.ReactNode): Promise<string> {
  const rootRoute = createRootRoute({ component: () => <>{node}</> });
  const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

const note = (over: Partial<NotificationRecord>): NotificationRecord => ({
  id: over.id ?? "n1",
  event_type: "interview_scheduled",
  title: "Interview scheduled",
  body: null,
  link_path: null,
  read_at: null,
  created_at: "2026-12-16T10:00:00Z",
  entity_type: "candidate_match",
  entity_id: "m1",
  audience: "client",
  role_title: "Senior Full-Stack Engineer",
  ...over,
});

describe("one header everywhere", () => {
  it("Account: eyebrow, H1, the tab's Radar line, then the tabs, in that order", () => {
    const html = renderToStaticMarkup(
      <AccountRadarHeaderView name="Northwind Talent" line={<p>LINE</p>} tabs={<nav>TABS</nav>} />,
    );
    const at = (s: string) => html.indexOf(s);
    expect(at("Deep Search Radar · Account")).toBeGreaterThan(-1);
    expect(at("Deep Search Radar · Account")).toBeLessThan(at("Northwind Talent"));
    expect(at("Northwind Talent")).toBeLessThan(at("LINE"));
    expect(at("LINE")).toBeLessThan(at("TABS"));
  });

  it("the layout leaves the Account tab row to the header with the new look on", () => {
    const layout = src("src/routes/_authenticated/client.tsx");
    expect(layout).toMatch(/omitGroupIds=\{experienceV2 \? ACCOUNT_TABS_IN_HEADER : undefined\}/);
    expect(src("src/components/client/mission/account-header.tsx")).toContain("<SectionTabs");
  });

  it("every Account tab and Setup has its own Radar line in the header", () => {
    const account = src("src/routes/_authenticated/client.account.tsx");
    for (const line of ["<WorkspaceRadarLine", "<TeamRadarLine", "<PlanRadarLine", "<NotificationsRadarLine"]) {
      expect(account).toContain(line);
    }
    expect(src("src/routes/_authenticated/client.onboarding.tsx")).toContain("line={<SetupRadarLine />}");
    expect(src("src/components/client/account/plan-tab.tsx")).not.toContain("<PlanRadarLine");
    expect(src("src/components/client/account/notifications-tab.tsx")).not.toContain("<NotificationsRadarLine");
  });

  it("Team line reads the seat figures", () => {
    expect(teamRadarText({ seatsUsed: 3, seatLimit: 5, seatsLeft: 1, pendingInvites: 1 })).toBe(
      "3 of 5 seats in use · 1 invitation pending · 1 free to invite your team",
    );
    expect(teamRadarText({ seatsUsed: 1, seatLimit: 1, seatsLeft: 0, pendingInvites: 0 })).toBe(
      "1 of 1 seat in use · every seat is taken",
    );
  });

  it("Overview and the live role page carry the eyebrow", () => {
    expect(src("src/components/client/mission/mission-control-home.tsx")).toMatch(/<RadarPageHeaderView\s+eyebrow="Overview"/);
    expect(src("src/routes/_authenticated/client.positions.$id.tsx")).toContain("Deep Search Radar · Role");
  });

  it("tile grid has as many columns as tiles", () => {
    expect(tileGridClass(3)).toContain("sm:grid-cols-3");
    expect(tileGridClass(3)).not.toContain("grid-cols-4");
    expect(tileGridClass(4)).toContain("lg:grid-cols-4");
  });

  it("Setup skeleton has one row per step", () => {
    const html = renderToStaticMarkup(<OnboardingWizardSkeleton />);
    expect(html).toContain(`data-setup-skeleton-steps="${ONBOARDING_STEPS.length}"`);
    expect(ONBOARDING_STEPS.length).toBe(10);
  });
});

describe("Overview: one review button, one review sentence", () => {
  const card = (over: Record<string, unknown> = {}) => ({
    positionId: "r1",
    sentence: "Screening.",
    button: { label: "Review candidates", to: "/client/candidates", search: { position: "r1" } },
    ...over,
  });
  it("with the waiting strip shown, role cards open the role instead", () => {
    const [c] = oneReviewPerScreen([card()], { stripShown: true, briefingText: [] });
    expect(c!.button).toEqual({ label: "Open role", to: "/client/positions/$id", params: { id: "r1" } });
    const [d] = oneReviewPerScreen([card()], { stripShown: false, briefingText: [] });
    expect(d!.button.label).toBe("Review candidates");
  });
  it("a sentence the briefing already says is not repeated on the card", () => {
    const s = "We review every new role within 1 business day, then the agents start.";
    const [c] = oneReviewPerScreen([card({ sentence: s })], { stripShown: false, briefingText: ["Headline", s] });
    expect(c!.sentence).toBeNull();
  });
});

describe("stage age", () => {
  it("a long stay reads calmly, without the day count", () => {
    const p = computeRoleProgress({ status: "active", briefedAt: "2026-03-12T00:00:00Z" }, new Date("2026-07-16T00:00:00Z"));
    expect(p.caption).toBe("Briefed since 11 Mar 2026");
    expect(STAGE_AGE_WINDOW_DAYS).toBe(30);
  });
});

describe("bell rows", () => {
  it("interview rows name their candidate", () => {
    const rows = [note({}), note({ id: "n2", entity_type: "interview", entity_id: "IV1" })];
    expect(candidateNameLookups(rows)).toEqual({ matchIds: ["m1"], interviewIds: ["iv1"] });
    const named = withCandidateNames(rows, new Map([["m1", "Helena Carvalho"], ["m2", "Ana Pinto"]]), new Map([["iv1", "m2"]]));
    expect(named.map((r) => r.candidate_name)).toEqual(["Helena Carvalho", "Ana Pinto"]);
    // Not the candidate's own bell, not other events.
    expect(candidateNameLookups([note({ audience: "candidate" }), note({ event_type: "message_sent" })]).matchIds).toEqual([]);
  });

  it("the row says the candidate and the role once", () => {
    const [g] = groupNotifications([note({ candidate_name: "Helena Carvalho" })]);
    expect(groupCandidateName(g!)).toBe("Helena Carvalho");
    const lines = radarRowLines(g!, "Senior Full-Stack Engineer", "TaaSFlow team");
    expect(lines.headline.title).toBe("Interview scheduled · Helena Carvalho");
    expect(lines.sub).toBe("Senior Full-Stack Engineer · TaaSFlow team");
  });

  it("a title that already names the role does not repeat it underneath", () => {
    const [g] = groupNotifications([
      note({ id: "a", event_type: "candidate_published", title: "New candidate", entity_id: "x1", position_id: "p1" }),
      note({ id: "b", event_type: "candidate_published", title: "New candidate", entity_id: "x2", position_id: "p1" }),
    ]);
    const lines = radarRowLines(g!, "Senior Full-Stack Engineer", "TaaSFlow team");
    expect(lines.headline.title).toContain("Senior Full-Stack Engineer");
    expect(lines.sub).toBe("TaaSFlow team");
  });

  it("dates are relative", () => {
    const now = Date.parse("2026-12-18T12:00:00Z");
    expect(compactRelativeTime("2026-12-18T11:58:00Z", now)).toBe("2 min ago");
    expect(compactRelativeTime("2026-12-18T09:00:00Z", now)).toBe("3 h ago");
    expect(compactRelativeTime("2026-12-16T12:00:00Z", now)).toBe("2 d ago");
    expect(compactRelativeTime("2026-11-20T12:00:00Z", now)).toBe("4 wk ago");
    expect(compactRelativeTime("2026-08-26T12:00:00Z", now)).toBe("3 mo ago");
  });
});

describe("live role and candidate", () => {
  it("must-haves are visible with the scoring note", () => {
    const html = renderToStaticMarkup(<RoleMustHaves position={{ requirements: ["Python", "PostgreSQL"] }} />);
    expect(html).toContain("Candidates are scored against these.");
    expect(html).toContain("Python");
    expect(renderToStaticMarkup(<RoleMustHaves position={{ requirements: [] }} />)).toBe("");
  });

  it("the launch panel eyebrow does not repeat 'Search channels' above the card", () => {
    expect(src("src/components/client/mission/launch-panel.tsx")).toContain('hasChannels ? "ROLE SETUP"');
  });

  it("re-check: one short line and a Why? with the new look", () => {
    const on = renderToStaticMarkup(<RecheckLineView v2 explanation={{ line: "A newer CV was added. We're reassessing." }} />);
    expect(on).toContain("Being re-checked.");
    expect(on).toContain("Why?");
    expect(on).not.toContain("A newer CV was added");
    const off = renderToStaticMarkup(<RecheckLineView v2={false} explanation={{ line: "A newer CV was added." }} />);
    expect(off).toContain("A newer CV was added.");
  });

  it("the intro video sits under the score hero with the new look", () => {
    const page = src("src/routes/_authenticated/client.candidates.$id.tsx");
    expect(page.indexOf("assessmentVisible && experienceV2 && (")).toBeGreaterThan(page.indexOf("<MissionScoreHero"));
  });
});

describe("Privacy, login, /start", () => {
  it("Privacy has one banner: the My profile pointer lives in the Radar line", async () => {
    const { PrivacyRadarLine } = await import("../personal-pages");
    const html = await renderWithRouter(<PrivacyRadarLine email="rita@example.com" client />);
    expect(html).toContain("My profile");
    expect(html).toContain("mc-link-quiet");
    expect(html).not.toContain("underline");
  });

  it("login has one way home, /start keeps the hero still", () => {
    const login = src("src/routes/login.tsx");
    expect(login).not.toContain("← Back home");
    expect(login).toContain("Exit");
    const start = src("src/routes/start.tsx");
    expect(start).toContain("grid items-start gap-5");
    expect(start).not.toMatch(/className="underline"\s+onClick=\{\(\) => setSignInMode/);
  });
});
