/**
 * Wave 5 · Roles and Candidates build themselves on the first load of a
 * session: the "should animate" decision, the stagger timing, the row props
 * and the exact-height skeleton rows.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient } from "@tanstack/react-query";
import {
  LIST_BUILD_MS,
  LIST_STAGGER_MAX,
  LIST_STAGGER_MS,
  listBuildMode,
  listBuildSessionKey,
  listBuildTotalMs,
  listStaggerDelay,
} from "../list-build";
import {
  candidatesListCached,
  CountUp,
  listRowBuildProps,
  MissionCandidateRowsSkeleton,
  MissionRolesListSkeleton,
  rolesListCached,
} from "../list-build-in";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("listBuildMode: should the rows build in?", () => {
  it("animates only a cold first load of the session with motion allowed", () => {
    expect(listBuildMode({ warmAtStart: false, builtThisSession: false, reducedMotion: false })).toBe("animate");
  });

  it("shows warm data instantly", () => {
    expect(listBuildMode({ warmAtStart: true, builtThisSession: false, reducedMotion: false })).toBe("instant");
  });

  it("builds once per session", () => {
    expect(listBuildMode({ warmAtStart: false, builtThisSession: true, reducedMotion: false })).toBe("instant");
  });

  it("never animates with reduced motion", () => {
    expect(listBuildMode({ warmAtStart: false, builtThisSession: false, reducedMotion: true })).toBe("instant");
  });

  it("keeps one session flag per page", () => {
    expect(listBuildSessionKey("roles")).not.toBe(listBuildSessionKey("candidates"));
  });
});

describe("stagger timing", () => {
  it("uses the house panel timing: 240ms rows, 40ms apart, 8 staggered", () => {
    expect(LIST_BUILD_MS).toBe(240);
    expect(LIST_STAGGER_MS).toBe(40);
    expect(LIST_STAGGER_MAX).toBe(8);
  });

  it("steps 40ms per row for the first 8 rows", () => {
    expect([0, 1, 2, 7].map((i) => listStaggerDelay(i))).toEqual([0, 40, 80, 280]);
  });

  it("brings every row after the 8th in at once", () => {
    expect(listStaggerDelay(8)).toBe(320);
    expect(listStaggerDelay(9)).toBe(320);
    expect(listStaggerDelay(500)).toBe(320);
  });

  it("is safe with odd input", () => {
    expect(listStaggerDelay(-3)).toBe(0);
    expect(listStaggerDelay(Number.NaN)).toBe(0);
    expect(listStaggerDelay(2.7)).toBe(80);
  });

  it("totals the last row's delay plus one row's rise", () => {
    expect(listBuildTotalMs(0)).toBe(0);
    expect(listBuildTotalMs(1)).toBe(240);
    expect(listBuildTotalMs(3)).toBe(80 + 240);
    expect(listBuildTotalMs(40)).toBe(320 + 240);
  });

  it("row props carry the class and delay only while building", () => {
    expect(listRowBuildProps(false, 3)).toEqual({});
    const p = listRowBuildProps(true, 3);
    expect(p.className).toBe("mc-list-in");
    expect((p.style as Record<string, string>)["--mc-list-delay"]).toBe("120ms");
    expect((listRowBuildProps(true, 12).style as Record<string, string>)["--mc-list-delay"]).toBe("320ms");
  });
});

describe("warm cache", () => {
  const org = "11111111-1111-4111-8111-111111111111";

  it("roles: warm only when a full roles list is cached", () => {
    const qc = new QueryClient();
    expect(rolesListCached(qc)).toBe(false);
    qc.setQueryData(["client-positions", org, "other"], []);
    expect(rolesListCached(qc)).toBe(false);
    qc.setQueryData(["client-positions", org, "all"], []);
    expect(rolesListCached(qc)).toBe(true);
  });

  it("candidates: warm from its own key, or from the Overview's read of everyone when nothing is filtered", () => {
    const qc = new QueryClient();
    const key = ["client-candidates", org, "", "all", "all", "all"];
    expect(candidatesListCached(qc, key, org, true)).toBe(false);
    qc.setQueryData(["client-candidates", org, "overview-best"], []);
    expect(candidatesListCached(qc, key, org, true)).toBe(true);
    expect(candidatesListCached(qc, key, org, false)).toBe(false);
    qc.setQueryData(key, []);
    expect(candidatesListCached(qc, key, org, false)).toBe(true);
  });
});

describe("skeleton rows and count-up", () => {
  it("roles skeleton uses the real row box, line boxes and action slot", () => {
    const html = renderToStaticMarkup(<MissionRolesListSkeleton rows={3} />);
    expect(html.match(/class="mc-role-row"/g)?.length).toBe(3);
    for (const cls of ["mc-role-row__main", "mc-role-row__title", "mc-role-row__meta", "mc-role-row__bar", "mc-role-row__hover", "mc-role-row__slot", "mc-btn--sm", "mc-icon-btn"]) {
      expect(html).toContain(cls);
    }
    expect(html).toContain('aria-hidden="true"');
  });

  it("candidates skeleton uses the real row box with ring, name, line and why-fit line", () => {
    const html = renderToStaticMarkup(<MissionCandidateRowsSkeleton rows={2} />);
    expect(html.match(/class="mc-cand-row"/g)?.length).toBe(2);
    for (const cls of ["mc-score-ring", "mc-cand-row__name", "mc-cand-row__sub", "mc-cand-row__why", "mc-cand-row__stage", "mc-cand-row__action"]) {
      expect(html).toContain(cls);
    }
  });

  it("count-up shows the real number when not building", () => {
    expect(renderToStaticMarkup(<CountUp value={7} animate={false} />)).toBe("7");
    expect(renderToStaticMarkup(<CountUp value={7} animate={false}>{(n) => `${n} roles`}</CountUp>)).toBe("7 roles");
    // Building: it starts from 0 and climbs to the real number on screen.
    expect(renderToStaticMarkup(<CountUp value={7} animate />)).toBe("0");
  });
});

describe("wiring", () => {
  it("the list keyframes animate only transform and opacity, at 240ms on the house ease", () => {
    const css = src("src/styles/mission-control.css");
    const frames = /@keyframes tf-mc-list-in\s*\{([\s\S]*?)\}\s*\}/.exec(css)?.[1] ?? "";
    const props = [...frames.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) expect(["transform", "opacity"]).toContain(p);
    expect(css).toMatch(/\.tf-mc \.mc-list-in \{[^}]*tf-mc-list-in 240ms cubic-bezier\(\.2, \.8, \.2, 1\)/);
  });

  it("both pages build their rows in and keep a bounded route pending", () => {
    for (const p of [
      "src/routes/_authenticated/client.positions.index.tsx",
      "src/routes/_authenticated/client.candidates.index.tsx",
    ]) {
      const s = src(p);
      expect(s).toContain("useListBuild(");
      expect(s).toContain("ListRoutePending");
      expect(s).toMatch(/makeWorkspacePending/);
    }
    expect(src("src/components/client/mission/list-route-pending.tsx")).toContain("SkeletonTimeout");
  });
});
