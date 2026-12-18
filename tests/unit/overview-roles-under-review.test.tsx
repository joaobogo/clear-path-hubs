import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import * as F from "../fixtures/client-overview-fixture";
import { renderClientHome, textOf } from "../helpers/render-client-home";
import { REVIEW_SENTENCE } from "@/config/cta";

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
  Link: ({ children, to, className }: { children: ReactNode; to: string; className?: string }) =>
    createElement("a", { href: to, className }, children),
}));
vi.mock("@/components/ui/collapsible", () => ({
  Collapsible: ({ children, className }: { children: ReactNode; className?: string }) =>
    createElement("div", { className }, children),
  CollapsibleTrigger: ({ children }: { children: ReactNode }) => children,
  CollapsibleContent: ({ children, className }: { children: ReactNode; className?: string }) =>
    createElement("div", { className, "data-testid": "more" }, children),
}));

const SUBMITTED = "44444444-4444-4444-8444-444444444444";

/** A workspace whose only role was just submitted: nothing live, nothing delivered. */
const onlySubmitted = {
  ...F.overview,
  kpis: {
    ...F.overview.kpis,
    active_positions: 0,
    awaiting_decision: 0,
    waiting_on_you: 0,
    delivered: 0,
    hires_ytd: 0,
  },
  active_positions: 0,
  new_this_week: 0,
  whats_next: [],
  decision_queue: [],
  decision_queue_meta: { total: 0, shown: 0 },
  recent_activity: [],
  roles_in_setup: [
    {
      position_id: SUBMITTED,
      title: "Senior Data Engineer",
      state: "under_review",
      client_status: { key: "under_review", label: "Under review" },
      updated_at: "2026-12-18T09:00:00.000Z",
    },
  ],
};

async function home(overview: unknown) {
  const { MissionControlHome } = await import("@/components/client/mission/mission-control-home");
  return textOf(renderClientHome(createElement(MissionControlHome), { overview, spine: null }));
}

/** QA 18 Dec, finding 1. */
describe("Overview with a role under review", () => {
  it("shows the role as a card under review, never 'first search'", async () => {
    const t = await home(onlySubmitted);
    expect(t).not.toContain("Let's start your first search.");
    expect(t).toContain("We're reviewing Senior Data Engineer.");
    expect(t).toContain("Your roles");
    expect(t).toContain("Senior Data Engineer");
    expect(t).toContain("Under review");
    expect(t).toContain(REVIEW_SENTENCE);
    expect(t).toContain("1 under review");
    expect(t).not.toMatch(/\b1 open role\b/);
  });

  it("mission home: a draft alone is a role too", async () => {
    const t = await home({
      ...onlySubmitted,
      roles_in_setup: [
        {
          position_id: SUBMITTED,
          title: "Ops Manager",
          state: "draft",
          client_status: { key: "draft", label: "Draft" },
          updated_at: null,
        },
      ],
    });
    expect(t).not.toContain("Let's start your first search.");
    expect(t).toContain("Finish Ops Manager to start the search.");
    expect(t).toContain("Draft");
  });

  it("the empty state stays for a workspace with truly no roles", async () => {
    const t = await home({ ...onlySubmitted, roles_in_setup: [] });
    expect(t).toContain("Let's start your first search.");
    expect(t).not.toContain("Your roles");
  });

  it("an overview read without the new field behaves as before", async () => {
    const { roles_in_setup: _drop, ...older } = onlySubmitted;
    void _drop;
    const t = await home(older);
    expect(t).toContain("Let's start your first search.");
  });

  it("today's Overview no longer greets a submitted role as a new workspace", async () => {
    const { CurrentOverview } = await import("@/components/client/overview/current-overview");
    const withRole = textOf(
      renderClientHome(createElement(CurrentOverview), { overview: onlySubmitted, spine: null }),
    );
    const empty = textOf(
      renderClientHome(createElement(CurrentOverview), {
        overview: { ...onlySubmitted, roles_in_setup: [] },
        spine: null,
      }),
    );
    // The welcome shows for the empty workspace and not for the submitted role.
    expect(empty).toContain("Your workspace is ready");
    expect(withRole).not.toContain("Your workspace is ready");
  });
});
