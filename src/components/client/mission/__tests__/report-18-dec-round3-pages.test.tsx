/**
 * Report of 18 Dec, round 3 (agent "pages"): the bell's Radar rows, the one
 * page header on Messages / My profile / Privacy / Talent pool / Account,
 * the Talent pool Radar line and chip filters, the Account tabs, and the
 * role "Manage" menu wording.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { ClientExperienceContext } from "@/hooks/use-client-experience-v2";
import { groupNotifications, type NotificationRecord } from "@/lib/notifications/notification-tiers";
import { RadarNotificationRow } from "../bell-row";
import { MISSION_BELL_PANEL } from "../bell-panel";
import { RadarPageHeader, RadarPageHeaderView } from "../radar-page-header";
import { MessagesHeaderView, RadarQuietEmptyCard } from "../messages-radar";
import { PersonalPageFrameView, privacyRadarText, profileRadarText } from "../personal-pages";
import { talentPoolRadarText } from "../talent-pool-radar";
import { AccountRadarHeaderView } from "../account-header";
import { LIFECYCLE_MENU_COPY } from "@/components/positions/position-lifecycle-menu";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

/** Renders inside a router so <Link> works in renderToStaticMarkup. */
async function renderWithRouter(node: React.ReactNode): Promise<string> {
  const rootRoute = createRootRoute({ component: () => <>{node}</> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

const n = (over: Partial<NotificationRecord> = {}): NotificationRecord => ({
  id: "n1",
  event_type: "message_sent",
  title: "New message from TaaSFlow team",
  body: null,
  link_path: "/client/conversations/33333333-3333-4333-8333-333333333333",
  read_at: null,
  created_at: "2026-08-26T10:00:00.000Z",
  entity_type: "organization",
  entity_id: "org-1",
  audience: "client",
  role_title: "Senior Full-Stack Engineer",
  ...over,
});

describe("bell Radar rows", () => {
  it("the workspace's panel asks for Radar rows", () => {
    expect(MISSION_BELL_PANEL.rows).toBe("radar");
  });

  it("shows a role avatar, the dot before the title, the role, the time and Mark done", async () => {
    const [group] = groupNotifications([n()]);
    const html = await renderWithRouter(
      <ul>
        <RadarNotificationRow
          group={group!}
          context="Senior Full-Stack Engineer"
          actor="TaaSFlow team"
          link={{ to: "/client/conversations/x" }}
          onOpen={() => {}}
          onDone={() => {}}
        />
      </ul>,
    );
    expect(html).toContain('class="mc-bell-row__avatar"');
    expect(html).toContain(">SF<");
    // The dot sits inside the title line, before the words.
    expect(html).toMatch(/mc-bell-row__title"><span class="mc-bell-row__dot" aria-label="Unread"><\/span><span[^>]*>New message from TaaSFlow team/);
    expect(html).toContain("Senior Full-Stack Engineer · TaaSFlow team");
    expect(html).toContain("<time");
    expect(html).toContain('aria-label="Mark done: New message from TaaSFlow team"');
    expect(html).not.toContain("underline");
    expect(html).not.toMatch(/>Clear</);
  });

  it("a read row has no dot, and a critical row has no Mark done", async () => {
    const [read] = groupNotifications([n({ read_at: "2026-08-26T11:00:00.000Z" })]);
    const [critical] = groupNotifications([
      n({ event_type: "payment_failed", title: "Payment failed", read_at: "2026-08-26T11:00:00.000Z" }),
    ]);
    const html = await renderWithRouter(
      <ul>
        <RadarNotificationRow group={read!} context="X" actor={null} link={null} onOpen={() => {}} onDone={() => {}} />
        <RadarNotificationRow group={critical!} context="Northwind" actor={null} link={null} onOpen={() => {}} onDone={() => {}} />
      </ul>,
    );
    expect(html).not.toContain("mc-bell-row__dot");
    expect(html.match(/mc-bell-row__done/g)?.length ?? 0).toBe(1);
  });

  it("the shared bell stays free of the switch and offers only All / Unread in Radar rows", () => {
    const bell = src("src/components/notification-bell.tsx");
    expect(bell).not.toMatch(/client_experience_v2|useClientExperienceV2|tf-mc|MissionControlScope/);
    expect(bell).toContain("(radar ? [] : NOTIFICATION_TIERS)");
  });
});

describe("one page header", () => {
  it("eyebrow, H1 and one Radar line with the new look on; classic with it off", () => {
    const off = renderToStaticMarkup(
      <RadarPageHeader eyebrow="Messages" title="Messages" line="1 thread" classic={<h1>old</h1>} />,
    );
    expect(off).toBe("<h1>old</h1>");
    const on = renderToStaticMarkup(
      <ClientExperienceContext.Provider value={true}>
        <RadarPageHeader eyebrow="Messages" title="Messages" line="1 thread" classic={<h1>old</h1>} />
      </ClientExperienceContext.Provider>,
    );
    expect(on).toContain('class="mc-eyebrow">Deep Search Radar · Messages</p>');
    expect(on).toContain("<h1");
    expect(on.match(/<h1/g)?.length).toBe(1);
    expect(on).toContain("1 thread");
  });

  it("drops the line's orb when the page shows its own (one orb a screen)", () => {
    const html = renderToStaticMarkup(
      <RadarPageHeaderView eyebrow="Messages" title="Messages" line="x" lineOrb={false} />,
    );
    expect(html).toContain("mc-radar-line__dot");
    expect(html).not.toContain("data-size=");
  });

  it("Messages: the count moves into the Radar line", () => {
    const html = renderToStaticMarkup(
      <MessagesHeaderView
        threads={[
          { message_count: 2, unread: 0 },
          { message_count: 0, unread: 0 },
        ]}
        hiddenEmpty={1}
      />,
    );
    expect(html).toContain("1 thread, nothing waiting on you · 1 empty thread hidden");
    expect(html).toContain('data-testid="messages-radar-line"');
  });

  it("Messages: the quiet empty state is an orb, one sentence and one action", () => {
    const html = renderToStaticMarkup(
      <RadarQuietEmptyCard sentence="You're all caught up." action={{ label: "Show empty threads", onClick: () => {} }} />,
    );
    expect(html).toContain('data-size="M"');
    expect(html.match(/<p/g)?.length).toBe(1);
    expect(html.match(/<button/g)?.length).toBe(1);
  });

  it("Account: the same header on every tab, Setup included", () => {
    const html = renderToStaticMarkup(<AccountRadarHeaderView name="Northwind Talent" />);
    expect(html).toContain("Deep Search Radar · Account");
    expect(html).toContain("Northwind Talent");
    const setup = src("src/routes/_authenticated/client.onboarding.tsx");
    expect(setup).toContain("<AccountRadarHeader");
    const account = src("src/routes/_authenticated/client.account.tsx");
    expect(account).toContain("<AccountRadarHeader");
  });
});

describe("My profile / Privacy", () => {
  it("use the other pages' frame and left edge with the new look on", () => {
    const on = renderToStaticMarkup(
      <PersonalPageFrameView v2 surface="profile" classicClassName="mx-auto max-w-3xl">
        x
      </PersonalPageFrameView>,
    );
    expect(on).toContain("mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8");
    expect(on).toContain('data-personal-column="true"');
    const off = renderToStaticMarkup(
      <PersonalPageFrameView v2={false} surface="profile" classicClassName="mx-auto max-w-3xl">
        x
      </PersonalPageFrameView>,
    );
    expect(off).toContain('class="mx-auto max-w-3xl"');
    expect(off).toContain('data-mc-surface="profile"');
  });

  it("Radar lines say only what the page knows", () => {
    expect(profileRadarText({ email: "rita@example.com", name: "Rita Sequeira" })).toBe(
      "Signed in as rita@example.com · your team sees you as Rita Sequeira",
    );
    expect(profileRadarText({ email: null, name: null })).toBeNull();
    expect(privacyRadarText("rita@example.com")).toMatch(/^Signed in as rita@example.com\./);
  });

  it("Sign out everywhere is a quiet button with the app's confirm", () => {
    const card = src("src/components/account/global-sign-out-card.tsx");
    expect(card).not.toContain('variant="destructive"');
    expect(card).not.toContain("text-destructive");
    expect(card).not.toMatch(/\bconfirm\(\s*"/);
    expect(card).toContain("useConfirmAction");
  });

  it("a client never gets the candidate-only location card (it failed with No profile)", () => {
    const page = src("src/routes/_authenticated/me.profile.tsx");
    const at = page.indexOf('meta={meta("location")}');
    const before = page.slice(Math.max(0, at - 600), at);
    expect(before).toContain('ctx?.seat === "candidate" && (');
  });
});

describe("Talent pool", () => {
  it("counts the people kept and how many consented", () => {
    const rows = [
      { consent_status: "granted" },
      { consent_status: "granted" },
      { consent_status: "pending" },
      { consent_status: "granted" },
      { consent_status: "declined" },
      { consent_status: "pending" },
      { consent_status: "withdrawn" },
    ];
    expect(talentPoolRadarText(rows)).toBe("7 people kept · 3 consented");
    expect(talentPoolRadarText([{ consent_status: "pending" }])).toBe("1 person kept · 0 consented");
    expect(talentPoolRadarText([])).toMatch(/^Nobody kept yet/);
  });
});

describe("Account tabs and the Manage menu", () => {
  it("the Team tab has no second h1", () => {
    expect(src("src/components/client/account/team-tab.tsx")).not.toMatch(/<h1\b/);
  });
  it("section tabs carry the hook for the pill style", () => {
    expect(src("src/components/workspace/section-tabs.tsx")).toContain("data-section-tabs=");
  });
  it("the Manage menu speaks the client's words", () => {
    for (const label of Object.values(LIFECYCLE_MENU_COPY)) {
      expect(label).not.toMatch(/position|sourcing|unarchive/i);
    }
    const menu = src("src/components/positions/position-lifecycle-menu.tsx");
    expect(menu).not.toContain("Position lifecycle"); // vocabulary-allow: asserts the old label is gone
    expect(menu).not.toContain("Duplicate as new draft");
  });
  it("the account skeleton matches the tiles that usually load", () => {
    const account = src("src/routes/_authenticated/client.account.tsx");
    expect(account).not.toContain("tiles={4}");
  });
});
