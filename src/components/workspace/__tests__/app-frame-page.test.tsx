import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { AppFrameLoader } from "@/components/workspace/app-frame-loader";

function at(path: string, node: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return <RouterContextProvider router={router as never}>{node}</RouterContextProvider>;
}

describe("cold-load frame on a client page (wave 5)", () => {
  it("draws the page outline with the status line, not the full-screen radar", () => {
    const html = renderToStaticMarkup(at("/client", <AppFrameLoader phase="workspace" />));
    expect(html).toContain('data-testid="app-frame-page"');
    expect(html).toContain('data-shape="overview"');
    expect(html).toContain("taas-frame__title");
    expect(html).toMatch(/role="status"/);
    expect(html).toMatch(/class="sr-only">Opening your workspace…/);
    expect(html).not.toContain("taas-radar__sweep");
    // Neutral: suits both looks, no grey blinking blocks.
    expect(html).not.toMatch(/tf-mc|--mc-|bg-muted|animate-pulse/);
  });

  it("a role page gets the detail outline", () => {
    const html = renderToStaticMarkup(at("/client/positions/abc", <AppFrameLoader phase="look" />));
    expect(html).toContain('data-shape="detail"');
  });

  it("staff pages keep the radar", () => {
    const html = renderToStaticMarkup(at("/admin", <AppFrameLoader phase="session" />));
    expect(html).toContain("taas-radar__sweep");
    expect(html).not.toContain("app-frame-page");
  });
});
