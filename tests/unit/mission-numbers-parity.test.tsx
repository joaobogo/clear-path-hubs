import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import * as F from "../fixtures/client-overview-fixture";
import { renderClientHome, textOf } from "../helpers/render-client-home";

vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<object>()),
  useServerFn: () => async () => {
    throw new Error("network not allowed in test");
  },
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useSearch: () => ({}),
  useNavigate: () => () => {},
  useRouter: () => ({ navigate: () => {}, invalidate: () => {} }),
  useLocation: () => ({ pathname: "/client", search: {}, hash: "" }),
  Link: ({ children, to, className, search }: { children: ReactNode; to: string; className?: string; search?: Record<string, unknown> }) =>
    createElement(
      "a",
      { href: search ? `${to}?${new URLSearchParams(search as Record<string, string>)}` : to, className },
      children,
    ),
}));
// Render "More" open, so its numbers can be read too.
vi.mock("@/components/ui/collapsible", () => ({
  Collapsible: ({ children, className }: { children: ReactNode; className?: string }) =>
    createElement("div", { className }, children),
  CollapsibleTrigger: ({ children }: { children: ReactNode }) => children,
  CollapsibleContent: ({ children, className }: { children: ReactNode; className?: string }) =>
    createElement("div", { className, "data-testid": "more" }, children),
}));

async function home(fx?: Parameters<typeof renderClientHome>[1]) {
  const { MissionControlHome } = await import("@/components/client/mission/mission-control-home");
  return renderClientHome(createElement(MissionControlHome), fx);
}
async function today() {
  const { CurrentOverview } = await import("@/components/client/overview/current-overview");
  return renderClientHome(createElement(CurrentOverview));
}

/** "Label" followed by its number, in the rendered text. */
function numberAfter(text: string, label: string): number | null {
  const m = text.match(new RegExp(`${label}\\s+(\\d[\\d,]*)`));
  return m ? Number(m[1].replace(/,/g, "")) : null;
}

/**
 * Spec Appendix E, mission-numbers-parity: for the fixture workspace, every
 * number on the new home equals the matching number from loadClientOverview /
 * getOutreachSpine, and the three workspace numbers equal today's Overview.
 */
describe("every number on the mission control home is today's number", () => {
  it("workspace numbers: Open roles, Waiting on you, Hires this year", async () => {
    const t = textOf(await home());
    const o = textOf(await today());
    for (const label of ["Open roles", "Waiting on you", "Hires this year"]) {
      expect(numberAfter(t, label), label).not.toBeNull();
      expect(numberAfter(t, label), label).toBe(numberAfter(o, label));
    }
    expect(numberAfter(t, "Open roles")).toBe(F.overview.kpis.active_positions);
    expect(numberAfter(t, "Waiting on you")).toBe(F.overview.kpis.waiting_on_you);
    expect(numberAfter(t, "Hires this year")).toBe(F.overview.kpis.hires_ytd);
  });

  it("briefing reads the decision queue (one role → that role's shortlist)", async () => {
    const t = textOf(await home());
    expect(t).toContain("Your Operations Manager shortlist is ready.");
    expect(t).toContain(`This week: ${F.overview.new_this_week} new candidates.`);
  });

  it("briefing across roles uses the Overview's waiting count", async () => {
    const overview = {
      ...F.overview,
      decision_queue: [
        ...F.overview.decision_queue,
        { id: "q3", kind: "pending_decision", position_id: F.ROLE_B, position_title: "Account Executive", label: "C", overdue: false },
      ],
    };
    const t = textOf(await home({ overview }));
    expect(t).toContain(`${F.overview.kpis.waiting_on_you} candidates are waiting for you.`);
  });

  it("role cards: same roles, same order, waiting counts from whats_next", async () => {
    const html = await home();
    const t = textOf(html);
    const titles = F.overview.whats_next.map((r) => r.title);
    const idx = titles.map((title) => t.indexOf(`${title} `, t.indexOf("Your roles")));
    expect(idx.every((i) => i > 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(t).toContain(`${F.overview.whats_next[0].waiting_on_you} waiting on you`);
    expect(t).toContain(`${F.overview.whats_next[0].waiting_on_you} candidates ready for your review`);
    expect(t).toContain(`${F.overview.kpis.active_positions} open roles`);
  });

  it("role card replies come from getOutreachSpine for that role only", async () => {
    const r = F.outreachSpine.roles[0];
    const t = textOf(await home());
    expect(t).toContain(`${r.people_replied} replies from ${r.people_contacted} people contacted`);
    // Without outreach loaded, no reply number is shown anywhere.
    const none = textOf(await home({ spine: null }));
    expect(none).not.toMatch(/replies from/);
  });

  it("stage bars use the role's stage_index of stage_count", async () => {
    const html = await home();
    for (const r of F.overview.whats_next) {
      const labels = ["Briefed", "Sourcing", "Screening", "Shortlist", "Offer"];
      expect(html).toContain(`Stage ${r.stage_index + 1} of ${r.stage_count}: ${labels[r.stage_index]}`);
    }
  });

  it("activity: the latest five recorded events, newest first", async () => {
    const html = await home();
    const start = html.indexOf('aria-label="What Deep Search Radar is doing right now"');
    const section = html.slice(start, html.indexOf("</section>", start));
    const times = [...section.matchAll(/<time dateTime="([^"]+)"/g)].map((m) => m[1]);
    const expected = [...F.overview.recent_activity]
      .sort((x, y) => y.created_at.localeCompare(x.created_at))
      .slice(0, 5)
      .map((e) => e.created_at);
    expect(times).toEqual(expected);
    expect(textOf(section)).toContain("You shortlisted a candidate");
  });

  it("no number is shown that no resolver returned ('people reached today' is not built)", async () => {
    const t = textOf(await home());
    expect(t).not.toMatch(/reached today/i);
  });
});
