import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderClientHome } from "../helpers/render-client-home";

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

/**
 * Spec Appendix E, client-overview-switch: with the switch off /client is
 * today's Overview (snapshot); with it on, the mission control home.
 *
 * The snapshot was first written on 17 Dec 2026 from CurrentOverview after a
 * side-by-side render proved it byte-identical to the route's markup before
 * the extraction (fixture workspace: populated, empty and blocked). If it
 * changes, today's Overview changed for every client.
 */
describe("/client picks the Overview by the workspace switch", () => {
  async function page(v2: boolean) {
    const { Route } = await import("@/routes/_authenticated/client.index");
    const { ClientExperienceContext } = await import("@/hooks/use-client-experience-v2");
    const Page = Route.options.component as () => ReactNode;
    return renderClientHome(
      createElement(ClientExperienceContext.Provider, { value: v2 }, createElement(Page)),
    );
  }

  it("switch off: today's Overview, unchanged", async () => {
    const { CurrentOverview } = await import("@/components/client/overview/current-overview");
    const off = await page(false);
    expect(off).toBe(renderClientHome(createElement(CurrentOverview)));
    expect(off).not.toContain("data-mission-home");
    expect(off).toMatchSnapshot();
  });

  it("switch on: the mission control home", async () => {
    const on = await page(true);
    expect(on).toContain('data-mission-home="true"');
    expect(on).toContain("DEEP SEARCH RADAR · LIVE");
  });
});
