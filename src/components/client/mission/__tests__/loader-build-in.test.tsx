/**
 * QA 18 Dec round 3 (agent "loader"): the app-frame radar loader with its
 * honest step line, and the Overview that builds itself on first load.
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
import {
  APP_FRAME_RESET_MS,
  APP_FRAME_STEP_MS,
  APP_FRAME_STEPS,
  clockStep,
  mountClock,
  msToNextStep,
} from "@/components/workspace/app-frame-steps";
import { AppFrameLoader } from "@/components/workspace/app-frame-loader";
import {
  BUILD_GAP_MS,
  buildChecklist,
  combineParts,
  countUpValue,
  DEFAULT_OVERVIEW_SHAPE,
  firstBuildMode,
  msUntilNextReveal,
  parseOverviewShape,
  queryPart,
  stagedReveal,
} from "../first-build";
import { buildInProps } from "../build-in";
import { RadarBriefingCard } from "../radar-briefing-card";
import { WaitingStripSkeleton } from "../waiting-strip";
import { ActivityFeed } from "../activity-feed";
import { MissionRoleCardSkeleton } from "../role-card";
import { buildRadarBriefing } from "@/lib/client/radar-briefing";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

function withRouter(node: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/client"] }),
  });
  return <RouterContextProvider router={router as never}>{node}</RouterContextProvider>;
}

describe("app-frame loader steps", () => {
  it("names work in progress, in order, never a result", () => {
    expect(APP_FRAME_STEPS).toEqual(["Signing you in…", "Opening your workspace…", "Loading your roles…"]);
    for (const s of APP_FRAME_STEPS) expect(s).toMatch(/…$/);
  });

  it("advances on a timer and stops on the last step", () => {
    const c = mountClock(null, 0, "session");
    expect(clockStep(c, 0)).toBe(0);
    expect(msToNextStep(c, 0)).toBe(APP_FRAME_STEP_MS);
    expect(clockStep(c, APP_FRAME_STEP_MS)).toBe(1);
    expect(clockStep(c, APP_FRAME_STEP_MS * 2 + 10)).toBe(2);
    expect(clockStep(c, 60_000)).toBe(2);
    expect(msToNextStep(c, APP_FRAME_STEP_MS * 2)).toBeNull();
  });

  it("is one continuous moment across the frames of a cold load", () => {
    // Route pending at 0, then the client layout mounts its frame at 1.3s.
    let c = mountClock(null, 0, "session");
    c = { ...c, leftAt: 1300 };
    c = mountClock(c, 1300, "workspace");
    expect(clockStep(c, 1300)).toBe(1);
    // A later phase never steps the line back...
    c = { ...c, leftAt: 2600 };
    c = mountClock(c, 2600, "look");
    expect(clockStep(c, 2600, "look")).toBe(2);
    // ...and a long sign-in (capped at step 1) still passes "Opening your
    // workspace…" before "Loading your roles…".
    let slow = mountClock(null, 0, "session");
    slow = { ...slow, leftAt: 5000 };
    slow = mountClock(slow, 5000, "workspace");
    expect(clockStep(slow, 5000, "workspace")).toBe(1);
    expect(clockStep(slow, 5000 + APP_FRAME_STEP_MS, "workspace")).toBe(2);
    // ...and a phase that starts later than the clock moves it forward.
    const fresh = mountClock(null, 0, "workspace");
    expect(clockStep(fresh, 0)).toBe(1);
  });

  it("the route-level frame (staff pages too) never claims it is loading roles", () => {
    const c = mountClock(null, 0, "session");
    expect(clockStep(c, 60_000, "session")).toBe(1);
    expect(msToNextStep(c, APP_FRAME_STEP_MS, "session")).toBeNull();
    expect(clockStep(c, 60_000, "workspace")).toBe(2);
  });

  it("starts over when no frame has been on screen for a while", () => {
    let c = mountClock(null, 0, "session");
    c = { ...c, leftAt: 5000 };
    c = mountClock(c, 5000 + APP_FRAME_RESET_MS + 1, "session");
    expect(clockStep(c, 5000 + APP_FRAME_RESET_MS + 1)).toBe(0);
  });

  it("renders the radar, every step in one slot and the phase's first step active", () => {
    const html = renderToStaticMarkup(<AppFrameLoader phase="workspace" />);
    expect(html).toContain("taas-radar__sweep");
    expect(html).toContain("taas-radar__rings");
    for (const s of APP_FRAME_STEPS) expect(html).toContain(s);
    expect(html).toMatch(/data-active="true">Opening your workspace…/);
    expect(html).toMatch(/class="sr-only">Opening your workspace…/);
    expect(html).not.toMatch(/tf-mc|--mc-|taas-frame__orb/);
  });

  it("reduced motion stills the radar but keeps the steps", () => {
    const css = src("src/styles/app-frame.css");
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.taas-radar__sweep/);
    expect(reduced).toMatch(/animation: none/);
    expect(reduced).not.toMatch(/taas-frame__step[^}]*display: none/);
    // Compositor-only motion.
    const frames = [...css.matchAll(/@keyframes taas-radar-[\w-]+\s*\{([\s\S]*?)\}\s*\}/g)].map((m) => m[1]);
    expect(frames.length).toBe(3);
    for (const f of frames) {
      const props = [...f.matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]);
      for (const p of props) expect(["transform", "opacity"]).toContain(p);
    }
  });
});

describe("first build of the Overview", () => {
  it("animates only the first uncached build of a session, never under reduced motion", () => {
    const base = { hadDataAtMount: false, builtThisSession: false, reducedMotion: false };
    expect(firstBuildMode(base)).toBe("animate");
    expect(firstBuildMode({ ...base, hadDataAtMount: true })).toBe("instant");
    expect(firstBuildMode({ ...base, builtThisSession: true })).toBe("instant");
    expect(firstBuildMode({ ...base, reducedMotion: true })).toBe("instant");
  });

  it("reveals sections in order, one beat apart, each only when its data is in", () => {
    const none = [null, null, null, null];
    let shown = stagedReveal([true, true, true, true], none, 0, "animate");
    expect(shown).toEqual([0, null, null, null]);
    expect(msUntilNextReveal([true, true, true, true], shown, 50)).toBe(BUILD_GAP_MS - 50);
    shown = stagedReveal([true, true, true, true], shown, BUILD_GAP_MS, "animate");
    expect(shown).toEqual([0, BUILD_GAP_MS, null, null]);
    // Roles ready but the strip is not: roles wait (strict order).
    const waiting = stagedReveal([true, false, true, true], [0, null, null, null], 1000, "animate");
    expect(waiting).toEqual([0, null, null, null]);
    expect(msUntilNextReveal([true, false, true, true], waiting, 1000)).toBeNull();
    // Never hides again.
    expect(stagedReveal([false, false, false, false], [0, 5, null, null], 9, "animate")).toEqual([0, 5, null, null]);
  });

  it("instant mode shows whatever is ready at once", () => {
    expect(stagedReveal([true, false, true, true], [null, null, null, null], 7, "instant")).toEqual([7, null, 7, 7]);
  });

  it("ticks each checklist part from the real query state", () => {
    expect(queryPart({ status: "pending" })).toBe("loading");
    expect(queryPart({ status: "success", data: [] })).toBe("done");
    expect(queryPart({ status: "error" })).toBe("failed");
    // Placeholder or cached data counts as in.
    expect(queryPart({ status: "pending", data: { a: 1 } })).toBe("done");
    expect(combineParts("done", "loading")).toBe("loading");
    expect(combineParts("done", "failed")).toBe("failed");
    expect(combineParts("done", "done")).toBe("done");

    const line = buildChecklist([
      { label: "Roles", state: "done" },
      { label: "Candidates", state: "done" },
      { label: "Activity", state: "loading" },
    ]);
    expect(line.building).toBe(true);
    expect(line.text).toBe("Building your dashboard · Roles ✓ · Candidates ✓ · Activity …");
    expect(line.text).not.toMatch(/\d/);
    expect(buildChecklist([{ label: "Roles", state: "done" }]).building).toBe(false);
  });

  it("remembers the Overview's shape safely", () => {
    expect(parseOverviewShape(null)).toEqual(DEFAULT_OVERVIEW_SHAPE);
    expect(parseOverviewShape("not json")).toEqual(DEFAULT_OVERVIEW_SHAPE);
    expect(parseOverviewShape('{"strip":false,"roles":40,"activity":-2}')).toEqual({
      strip: false,
      roles: 6,
      activity: 0,
    });
  });

  it("counts up from 0 to the real number and lands on it exactly", () => {
    expect(countUpValue(12, 0)).toBe(0);
    expect(countUpValue(12, 1)).toBe(12);
    expect(countUpValue(12, 2)).toBe(12);
    const mid = countUpValue(12, 0.5);
    expect(mid).toBeGreaterThan(6);
    expect(mid).toBeLessThan(12);
  });

  it("stagger: 80ms per item, nothing at all when not animating", () => {
    expect(buildInProps(false, 3)).toEqual({});
    const p = buildInProps(true, 3);
    expect(p.className).toBe("mc-build-in");
    expect(p.style).toEqual({ "--mc-build-delay": "240ms" });
  });
});

describe("Overview build-in pieces", () => {
  const briefing = buildRadarBriefing({
    roles: [],
    queue: [],
    waitingOnYou: null,
    activeRoles: null,
    newThisWeek: null,
    rolesNeedingDetails: [],
    pendingPaymentRoles: [],
    paymentsEnabled: false,
    workspaceHasRoles: true,
  });

  it("the hero holds its shape while loading and shows the live checklist, no claims", () => {
    const html = renderToStaticMarkup(
      withRouter(
        <RadarBriefingCard
          briefing={briefing}
          canCreateRoles
          loading
          checklist={[
            { label: "Roles", state: "done" },
            { label: "Candidates", state: "loading" },
            { label: "Activity", state: "loading" },
          ]}
        />,
      ),
    );
    expect(html).toContain("Building your dashboard");
    expect(html).toContain('data-state="done"');
    expect(html).toContain("mc-skel-text");
    expect(html).not.toContain(briefing.headline);
    expect(html).toContain('aria-busy="true"');
  });

  it("settled: the Radar line is the one shown, the checklist is hidden in the same slot", () => {
    const html = renderToStaticMarkup(
      withRouter(
        <RadarBriefingCard
          briefing={briefing}
          canCreateRoles
          statusWord="LIVE"
          checklist={[{ label: "Roles", state: "done" }]}
          animate
        />,
      ),
    );
    expect(html).toContain(briefing.headline);
    expect(html).toMatch(/data-swap="radar">[\s\S]*DEEP SEARCH RADAR · [\s\S]*LIVE/);
    expect(html).toMatch(/aria-hidden="true" data-swap="build"/);
    expect(html).toContain("mc-build-in");
  });

  it("skeletons are built from the real classes so the reveal does not move anything", () => {
    const strip = renderToStaticMarkup(<WaitingStripSkeleton />);
    expect(strip).toContain("mc-waiting-strip");
    expect(strip.match(/mc-chip-person sm:/g)?.length).toBe(3);
    const card = renderToStaticMarkup(<MissionRoleCardSkeleton />);
    expect(card).toContain("mc-stagebar");
    expect(card).toContain("mc-btn mc-btn--block");
    const feed = renderToStaticMarkup(<ActivityFeed items={[]} loadingRows={4} />);
    expect(feed.match(/<li /g)?.length).toBe(4);
    expect(feed).not.toContain("Nothing new yet");
  });

  it("the build-in motion is opacity and an 8px rise, 400ms, house ease, and only inside .tf-mc", () => {
    const css = src("src/styles/mission-control.css");
    expect(css).toMatch(/@keyframes tf-mc-build-in\s*\{\s*from \{ opacity: 0; transform: translateY\(8px\); \}/);
    expect(css).toMatch(/\.tf-mc \.mc-build-in \{\s*animation: tf-mc-build-in 400ms var\(--mc-ease\) both;/);
  });
});
