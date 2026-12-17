/**
 * Nothing in the client area may become unreachable with the new client
 * experience on (John, 17 Dec 2026, addition to build spec v2: "If it is not
 * on the new home, it must stay in the nav, the More section, or its current
 * page").
 *
 * This builds the link graph from source. Entry points are what a client sees
 * on every page with the switch on: the layout's nav and primary action
 * (src/routes/_authenticated/client.tsx), the section tabs
 * (CLIENT_SECTION_GROUPS), and the home. With the switch on the home is the
 * mission control home module once it exists, and today's Overview until then
 * (Phase 1 keeps the Overview). From each reachable page it follows every
 * client URL written in that page's module and in the modules it imports.
 *
 * Every route file that renders a page must be reached. Routes that only
 * redirect are old bookmarks; they need no inbound link, but the page they
 * redirect to must be reachable.
 *
 * When Phase 2 adds src/components/client/mission/mission-control-home.tsx,
 * the test switches to it automatically, so anything reachable only from
 * today's Overview fails here until it is placed on the new home, in the nav,
 * in "More", or on another reachable page.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { CLIENT_SECTION_GROUPS } from "@/config/workspace-sections";

const ROOT = process.cwd();
const ROUTES = join(ROOT, "src/routes/_authenticated");
const LAYOUT = join(ROUTES, "client.tsx");
const SECTIONS = join(ROOT, "src/config/workspace-sections.ts");
const OVERVIEW = join(ROUTES, "client.index.tsx");
/** Today's Overview since Phase 2 (the route renders it with the switch off). */
const CURRENT_OVERVIEW = join(ROOT, "src/components/client/overview/current-overview.tsx");
export const MISSION_HOME = join(ROOT, "src/components/client/mission/mission-control-home.tsx");

const rel = (p: string) => relative(ROOT, p).split(sep).join("/");

interface RouteFile {
  file: string;
  pattern: string; // e.g. /client/positions/$id
  redirectsOnly: boolean;
  redirectTo: string | null;
  outletOnly: boolean;
}

function routeFiles(): RouteFile[] {
  return readdirSync(ROUTES)
    .filter((f) => /^client(\..+)?\.tsx$/.test(f))
    .map((f) => {
      const file = join(ROUTES, f);
      const src = readFileSync(file, "utf8");
      const id = /createFileRoute\("([^"]+)"\)/.exec(src)?.[1] ?? "";
      const pattern =
        id
          .replace(/^\/_authenticated/, "")
          .split("/")
          .map((s) => (s.startsWith("$") ? s.replace(/_$/, "") : s))
          .join("/")
          .replace(/\/$/, "") || "/client";
      const hasComponent = /\bcomponent\s*:/.test(src);
      const redirectTo = /redirect\(\{\s*to:\s*"([^"]+)"/.exec(src)?.[1] ?? null;
      return {
        file,
        pattern,
        redirectsOnly: !hasComponent && redirectTo != null,
        redirectTo,
        outletOnly: /component:\s*\(\)\s*=>\s*<Outlet\s*\/>/.test(src),
      };
    });
}

/** Resolves an import specifier to a source file, or null outside src/. */
function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(ROOT, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  for (const cand of [base, `${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) {
    if (existsSync(cand) && /\.(tsx?|ts)$/.test(cand)) return cand;
  }
  return null;
}

/**
 * A module and everything it renders or uses inside src/, except server code.
 *
 * Importing a component file is not the same as showing it: the client layout
 * imports AGENT_RAIL_QUERY_KEY from agent-activity-rail.tsx but never renders
 * the rail, so the rail's link to /client/agents is not on screen. A .tsx file
 * is followed only when one of the names imported from it is rendered as a JSX
 * tag (<Name) in the importing file. Plain .ts helpers (link maps, next-step
 * builders) are followed whenever imported, and `export ... from` re-exports
 * pass through.
 */
function moduleClosure(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const src = readFileSync(entry, "utf8");
  for (const m of src.matchAll(/(import|export)\s([^;]*?)from\s+["']([^"']+)["']/g)) {
    const [, kind, clause, spec] = m;
    if (/^\s*type\s/.test(clause)) continue;
    const target = resolveImport(entry, spec);
    if (!target) continue;
    if (/\.(server|functions)\.tsx?$/.test(target)) continue;
    if (target.startsWith(ROUTES + sep)) continue; // pages are nodes, not imports
    if (kind === "import" && target.endsWith(".tsx")) {
      const names = clause
        .replace(/[{}]/g, ",")
        .split(",")
        .map((n) => n.trim().replace(/^type\s+/, ""))
        .filter(Boolean)
        .map((n) => (n.includes(" as ") ? n.split(" as ")[1].trim() : n.replace(/^\*\s+as\s+/, "")));
      const rendered = names.some((n) => new RegExp(`<${n}[\\s/>.]`).test(src) || new RegExp(`\\b${n}\\.[A-Z]\\w*`).test(src) || new RegExp(`component:\\s*${n}\\b`).test(src));
      if (!rendered) continue;
    }
    moduleClosure(target, seen);
  }
  return seen;
}

/**
 * Shared copy maps that hold entries for many surfaces, most of them not on
 * the page that imports the map. Counting every link in them would credit a
 * page with links it never shows (the catalogue's /client/agents entry belongs
 * to the agent rail, which nothing renders). Each target these maps link to is
 * reachable through the nav or the section tabs, which this test checks on its
 * own.
 */
const MULTI_SURFACE_MAPS = new Set([join(ROOT, "src/lib/empty-states/empty-state-catalogue.ts")]);

/** Every client URL written in a module: "/client/x", `/client/x/${id}`. */
function clientLinks(file: string): string[] {
  if (MULTI_SURFACE_MAPS.has(file)) return [];
  const src = readFileSync(file, "utf8");
  const out = new Set<string>();
  for (const m of src.matchAll(/["'`](\/client(?:\/(?:[A-Za-z0-9_.\-]+|\$\{[^}]+\}|\$[A-Za-z]+))*)\/?(?=["'`?#])/g)) {
    out.add(m[1].replace(/\$\{[^}]+\}/g, "$param").replace(/\$[A-Za-z]+/g, "$param"));
  }
  return [...out];
}

function matches(pattern: string, url: string): boolean {
  const a = pattern.split("/");
  const b = url.split("/");
  if (a.length !== b.length) return false;
  return a.every((seg, i) => seg === b[i] || seg.startsWith("$") || b[i] === "$param");
}

function reachability(home: string) {
  const routes = routeFiles();
  const pages = routes.filter((r) => !r.redirectsOnly && !r.outletOnly);
  const pageFor = (url: string) => pages.filter((p) => matches(p.pattern, url));
  const redirectFor = (url: string) => routes.filter((r) => r.redirectsOnly && matches(r.pattern, url));

  const reached = new Map<string, string>(); // pattern -> how it was reached
  const queue: Array<{ url: string; via: string }> = [];
  const visit = (url: string, via: string) => queue.push({ url, via });

  // On every page: the layout and everything it renders (nav, primary action,
  // workspace shell, global search, notification bell). The section tab row
  // is not on every page: SectionTabs draws a group's tabs only on a page in
  // that group, and only when the group has two or more tabs.
  for (const mod of moduleClosure(LAYOUT)) {
    if (mod === SECTIONS) continue;
    for (const u of clientLinks(mod)) visit(u, `layout (${rel(mod)})`);
  }
  visit("/client", "home");
  const tabsShownOn = (pattern: string) =>
    CLIENT_SECTION_GROUPS.filter(
      (g) =>
        g.tabs.length >= 2 &&
        g.tabs.some((t) => pattern === t.to || pattern.startsWith(`${t.to}/`)),
    ).flatMap((g) => g.tabs.map((t) => t.to));

  while (queue.length) {
    const { url, via } = queue.shift()!;
    for (const r of redirectFor(url)) if (r.redirectTo) visit(r.redirectTo, `${via} → redirect ${r.pattern}`);
    for (const p of pageFor(url)) {
      if (reached.has(p.pattern)) continue;
      reached.set(p.pattern, via);
      for (const to of tabsShownOn(p.pattern)) visit(to, `${p.pattern} (section tabs)`);
      const entry = p.pattern === "/client" ? home : p.file;
      for (const mod of moduleClosure(entry)) {
        for (const u of clientLinks(mod)) visit(u, `${p.pattern} (${rel(mod)})`);
      }
    }
  }
  const unreachable = pages.map((p) => p.pattern).filter((p) => !reached.has(p));
  return { routes, pages, reached, unreachable };
}

/**
 * Pages no rendered link reaches TODAY, with the switch off. They open only
 * from a typed or bookmarked URL (/client/agents is linked only from the agent
 * rail and status strip, which nothing renders). This is a pre-existing gap, not something the new
 * experience caused; it is listed in the Phase 1 report for John to decide
 * (link them from More, or retire them). The list may only shrink: a new
 * orphan fails below.
 *
 * Phase 2 linked all three from "More"; John's decision 10A (17 Dec 2026)
 * keeps them hidden until after Phase 4, so the switch-on home leaves exactly
 * the same three unlinked as today, and no other page.
 */
const ORPHANED_TODAY = ["/client/agents", "/client/dashboards", "/client/data"];

describe("client routes stay reachable with the new client experience on", () => {
  const v1 = reachability(existsSync(CURRENT_OVERVIEW) ? CURRENT_OVERVIEW : OVERVIEW);
  const v2 = reachability(existsSync(MISSION_HOME) ? MISSION_HOME : OVERVIEW);

  it("finds the client routes", () => {
    expect(v2.routes.length).toBeGreaterThan(20);
    expect(v2.pages.map((p) => p.pattern)).toContain("/client/positions/$id");
  });

  it("nothing reachable today becomes unreachable with the switch on", () => {
    const lost = v2.unreachable.filter((p) => !v1.unreachable.includes(p));
    expect(
      lost,
      "unreachable with client_experience_v2 on but reachable today. " +
        "Put a link on the new home, in the nav, in More, or on a reachable page.",
    ).toEqual([]);
  });

  it("reaches every page from the nav, the home, or a linked page (known orphans aside)", () => {
    if (existsSync(MISSION_HOME)) expect([...v2.unreachable].sort(), "switch on: the same three hidden pages").toEqual([...ORPHANED_TODAY].sort());
    expect(v2.unreachable.filter((p) => !ORPHANED_TODAY.includes(p))).toEqual([]);
    expect(v1.unreachable.filter((p) => !ORPHANED_TODAY.includes(p))).toEqual([]);
  });

  it("the known-orphan list is exact, so it cannot hide a page that is reachable", () => {
    expect([...v1.unreachable].sort()).toEqual([...ORPHANED_TODAY].sort());
  });

  it("every legacy redirect still lands on a reachable page", () => {
    const bad = v2.routes
      .filter((r) => r.redirectsOnly)
      .filter((r) => !v2.pages.some((p) => matches(p.pattern, r.redirectTo!) && v2.reached.has(p.pattern)))
      .map((r) => `${r.pattern} → ${r.redirectTo}`);
    expect(bad).toEqual([]);
  });

  it("the walker sees real edges (guards against a scan that finds nothing)", () => {
    expect(v2.reached.get("/client/positions/new")).toBeDefined();
    expect(v2.reached.get("/client/candidates/$id")).toBeDefined();
    expect(v2.reached.get("/client/conversations/$conversationId")).toBeDefined();
    expect(v2.reached.get("/client/outreach")).toMatch(/global-search-dialog|outreach/);
  });
});
