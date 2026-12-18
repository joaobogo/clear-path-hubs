/**
 * QA 18 Dec round 3 (agent "states"): the app-frame first paint, the calm
 * skeleton, the display-font preload, Radar toasts, Radar empty states, the
 * Draft tab after deleting the last draft, and the phone action bar.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { AppFrameLoader, APP_FRAME_LINE } from "@/components/workspace/app-frame-loader";
import { RoutePendingSkeleton } from "@/components/workspace/route-pending";
import { Skeleton } from "@/components/ui/skeleton";
import { radarFontPreloadLinks } from "../radar-fonts";
import { getToastSkin, setToastSkin } from "@/components/ui/toast-skin";
import { RADAR_TOAST_SKIN } from "../radar-toasts";
import { RadarSurfaceSkin, radarEmptySentence } from "../radar-empty-state";
import { SurfaceState } from "@/components/ds/surface-state";
import { resolveNoRolesState } from "@/lib/empty-states/empty-state-catalogue";
import { showRolesRefreshSkeleton } from "@/lib/client-role-status-tabs";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

/** Links need a router in context; a bare one is enough for static markup. */
function withRouter(node: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/client/positions"] }),
  });
  return <RouterContextProvider router={router as never}>{node}</RouterContextProvider>;
}

describe("first paint of a signed-in page (12c)", () => {
  it("is the app frame with the radar and one line, not grey blocks", () => {
    const html = renderToStaticMarkup(<AppFrameLoader />);
    expect(html).toContain(APP_FRAME_LINE);
    expect(APP_FRAME_LINE).toBe("Opening your workspace…");
    expect(html).toContain("taas-frame__side");
    expect(html).toContain("taas-frame__top");
    expect(html).toContain("taas-radar__sweep");
    expect(html).not.toContain("taas-frame__orb");
    expect(html).not.toMatch(/bg-muted|animate-pulse/);
    // Neutral: nothing that only one of the two looks defines.
    expect(html).not.toMatch(/tf-mc|--mc-/);
  });

  it("is what the server sends for the client-only subtree, bounded", () => {
    const route = src("src/routes/_authenticated/route.tsx");
    expect(route).toContain("ssr: false");
    expect(route).toContain("pendingComponent: AppFramePending");
    expect(src("src/components/workspace/app-frame-loader.tsx")).toMatch(/<SkeletonTimeout[^>]*timeoutMs=/);
  });

  it("the client layout's own loading states use the same frame", () => {
    const layout = src("src/routes/_authenticated/client.tsx");
    expect(layout).toContain('return <AppFrameLoader phase="workspace" />;');
    expect(layout).toMatch(/function ExperienceLoadingSkeleton\(\)[\s\S]*?<AppFrameLoader phase="look" \/>/);
    expect(layout).not.toContain("h-40 w-full animate-pulse rounded bg-muted");
  });

  it("the frame's styles load before mission-control.css and are not scoped", () => {
    const main = src("src/styles.css");
    const imports = [...main.matchAll(/@import "([^"]+)";/g)].map((m) => m[1]);
    expect(imports).toContain("./styles/app-frame.css");
    expect(imports.indexOf("./styles/app-frame.css")).toBeLessThan(imports.indexOf("./styles/mission-control.css"));
    const css = src("src/styles/app-frame.css");
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.taas-shimmer/);
  });
});

describe("default skeletons are a calm shimmer", () => {
  it("the router default is a shimmer on the page's frame", () => {
    const pending = renderToStaticMarkup(<RoutePendingSkeleton />);
    expect(pending).toContain("taas-shimmer");
    expect(pending).not.toMatch(/animate-pulse|bg-muted/);
  });
  it("page skeletons shimmer under the switch; with it off they are unchanged", () => {
    const sk = renderToStaticMarkup(<Skeleton className="h-4 w-20" />);
    expect(sk).toContain("animate-pulse rounded-md bg-primary/10");
    const css = src("src/styles/mission-control.css");
    expect(css).toMatch(/\.tf-mc\[data-motion="on"\] :where\(\.animate-pulse\.bg-primary\\\/10[^{]*::after \{\s*animation: tf-mc-shimmer/);
  });
});

describe("display font preload (draft page H1 FOUT)", () => {
  it("client pages ask for the heading weights up front; public pages do not", () => {
    const links = radarFontPreloadLinks("/client/positions/abc/edit");
    expect(links.map((l) => l.href)).toEqual([
      "/fonts/mission-control/space-grotesk-latin-600-normal.woff2",
      "/fonts/mission-control/space-grotesk-latin-700-normal.woff2",
    ]);
    for (const l of links) {
      expect(l).toMatchObject({ rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous" });
      expect(src("src/styles/mission-control.css")).toContain(`url("${l.href}")`);
    }
    expect(radarFontPreloadLinks("/client")).toHaveLength(2);
    expect(radarFontPreloadLinks("/")).toEqual([]);
    expect(radarFontPreloadLinks("/clients-stories")).toEqual([]);
    expect(src("src/routes/__root.tsx")).toContain("...radarFontPreloadLinks(pathname)");
  });
});

describe("Radar toasts (#9)", () => {
  it("a skin is laid over the toaster only while registered, last one wins", () => {
    expect(getToastSkin()).toBeNull();
    const a = setToastSkin({ position: "top-left" });
    const b = setToastSkin(RADAR_TOAST_SKIN);
    expect(getToastSkin()).toBe(RADAR_TOAST_SKIN);
    a();
    expect(getToastSkin()).toBe(RADAR_TOAST_SKIN);
    b();
    expect(getToastSkin()).toBeNull();
    b();
    expect(getToastSkin()).toBeNull();
  });

  it("small pill at the bottom centre, above the phone bar, no red, no close cross", () => {
    expect(RADAR_TOAST_SKIN.position).toBe("bottom-center");
    expect(RADAR_TOAST_SKIN.richColors).toBe(false);
    expect(RADAR_TOAST_SKIN.closeButton).toBe(false);
    expect(RADAR_TOAST_SKIN.className).toContain("mc-toaster");
    expect((RADAR_TOAST_SKIN.mobileOffset as { bottom: number }).bottom).toBeGreaterThanOrEqual(88);
    const icons = RADAR_TOAST_SKIN.icons!;
    expect(renderToStaticMarkup(<>{icons.success}</>)).toContain("mc-toast-orb");
    expect(renderToStaticMarkup(<>{icons.error}</>)).toContain('data-tone="error"');
  });

  it("the root toaster reads the skin and lets it win; the scope registers it", () => {
    const sonner = src("src/components/ui/sonner.tsx");
    expect(sonner).toContain("useToastSkin()");
    expect(sonner.indexOf("{...props}")).toBeLessThan(sonner.indexOf("{...(skin ?? {})}"));
    expect(sonner).not.toMatch(/tf-mc/);
    expect(src("src/components/client/mission/mission-control-scope.tsx")).toContain("<RadarToastSkin />");
  });
});

describe("empty states under the switch (14 / 20)", () => {
  const archived = resolveNoRolesState({ status: "closed", hasAnyRole: true });
  const draft = resolveNoRolesState({ status: "draft", hasAnyRole: true });

  it("orb, one sentence and one action; no Status / Right now / What fills this", () => {
    const html = renderToStaticMarkup(
      withRouter(
        <RadarSurfaceSkin>
          <SurfaceState content={archived} />
        </RadarSurfaceSkin>,
      ),
    );
    expect(html).toContain('data-radar-empty="roles.closed"');
    expect(html).toContain("mc-orb");
    expect(html).toContain('data-size="S"');
    expect(html).toContain("Nothing archived");
    expect(html).toContain(radarEmptySentence(archived));
    expect(html).not.toMatch(/Right now|What fills this|Status<|Nothing is happening/i);
    expect(html.match(/mc-btn--primary/g)).toHaveLength(1);
  });

  it("with the switch off the classic card is unchanged", () => {
    const html = renderToStaticMarkup(withRouter(<SurfaceState content={draft} />));
    expect(html).toContain('data-surface-state="roles.draft"');
    expect(html).toContain("What fills this");
    expect(html).not.toContain("mc-orb");
  });

  it("a callback action is a real button", () => {
    const html = renderToStaticMarkup(
      withRouter(
        <RadarSurfaceSkin>
          <SurfaceState content={{ ...archived, action: { label: "Clear filters" } }} onAction={() => {}} />
        </RadarSurfaceSkin>,
      ),
    );
    expect(html).toMatch(/<button[^>]*mc-btn--primary[^>]*>Clear filters<\/button>/);
  });

  it("the Draft tab offers a new role in the workspace, not the public intake", () => {
    expect(draft.action).toEqual({ label: "Start a new role", to: "/client/positions/new" });
  });

  it("an empty tab that already settled stays put while the list refetches", () => {
    // Deleting the last draft: the list refetches after the delete lands.
    expect(
      showRolesRefreshSkeleton({ hasRoleData: true, rowCount: 0, isFetching: true, tabHadRows: false, tabShownEmpty: true }),
    ).toBe(false);
    // First visit to an empty tab while it refreshes: still the skeleton.
    expect(
      showRolesRefreshSkeleton({ hasRoleData: true, rowCount: 0, isFetching: true, tabHadRows: false, tabShownEmpty: false }),
    ).toBe(true);
  });

  it("never two orbs on a page: the empty state's steps aside", () => {
    expect(src("src/styles/mission-control.css")).toContain(
      ".tf-mc main:has(.mc-orb:not(.mc-empty .mc-orb)) .mc-empty .mc-orb { display: none; }",
    );
  });
});

describe("round 3 tokens", () => {
  const css = src("src/styles/mission-control.css");
  it("defines elevation, radius, type and motion as variables", () => {
    for (const token of [
      "--mc-elev-2-shadow: 0 8px 24px rgba(20, 40, 90, 0.08)",
      "--mc-elev-1-border: #E3EAF7",
      "--mc-r-control: 6px",
      "--mc-r-card: 12px",
      "--mc-r-hero: 20px",
      "--mc-fs-h1: 40px",
      "--mc-fs-h2: 32px",
      "--mc-fs-h3: 24px",
      "--mc-fs-body: 15px",
      "--mc-fs-small: 13px",
      "--mc-fs-micro: 11px",
      "--mc-micro-tracking: 0.08em",
      "--mc-dur-press: 120ms",
      "--mc-dur-hover: 180ms",
      "--mc-dur-panel: 240ms",
      "--mc-dur-hero: 400ms",
      "--mc-ease: cubic-bezier(0.2, 0.8, 0.2, 1)",
      "--mc-shadow: none;",
    ]) {
      expect(css).toContain(token);
    }
  });
});

describe("phone", () => {
  it("the sticky action bar and the top bar's back link are marked for the phone rules", () => {
    const shell = src("src/components/workspace/workspace-shell.tsx");
    expect(shell).toContain("data-phone-action-bar");
    expect(shell).toContain("data-shell-back");
    const mobile = src("src/styles/client-mobile.css");
    expect(mobile).toMatch(/:has\(\[data-phone-action-bar\]\)[^{]*#workspace-main > div \{\s*padding-bottom: calc\(var\(--ws-phone-bar-h\)/);
    expect(mobile).toMatch(/:has\(\[data-shell-back\]\)[^{]*svg\.lucide-arrow-left/);
  });
});
