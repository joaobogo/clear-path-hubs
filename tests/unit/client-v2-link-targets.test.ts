/**
 * Email, notification and search links into the client area open the same
 * page with the new client experience on and off (John, 17 Dec 2026, addition
 * to build spec v2, items 4 and 5).
 *
 * The switch never changes routing: it only wraps the client layout's tree.
 * So "the right page with the flag on and off" reduces to two checks, both
 * made here from source:
 *   1. every client URL the server writes into a notification, an email or a
 *      search result names a real client route (a page, or a redirect to one);
 *   2. nothing that routes, links, or reads and writes per-user settings
 *      (saved views, notification preferences, onboarding state, timezone,
 *      compare selection) refers to the switch or to the .tf-mc scope.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const ROUTES = join(ROOT, "src/routes/_authenticated");
const rel = (p: string) => relative(ROOT, p).split(sep).join("/");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "__tests__") continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const routePatterns = readdirSync(ROUTES)
  .filter((f) => /^client(\..+)?\.tsx$/.test(f))
  .map((f) => /createFileRoute\("([^"]+)"\)/.exec(readFileSync(join(ROUTES, f), "utf8"))?.[1] ?? "")
  .map(
    (id) =>
      id
        .replace(/^\/_authenticated/, "")
        .split("/")
        .map((s) => (s.startsWith("$") ? s.replace(/_$/, "") : s))
        .join("/")
        .replace(/\/$/, "") || "/client",
  );

const matchesRoute = (url: string) =>
  routePatterns.some((pattern) => {
    const a = pattern.split("/");
    const b = url.split("/");
    return a.length === b.length && a.every((seg, i) => seg === b[i] || seg.startsWith("$") || b[i] === "$param");
  });

function clientUrls(file: string): string[] {
  const src = readFileSync(file, "utf8");
  const out = new Set<string>();
  for (const m of src.matchAll(/["'`](\/client(?:\/(?:[A-Za-z0-9_.\-]+|\$\{[^}]+\}|\$[A-Za-z]+))*)\/?(?=["'`?#])/g)) {
    out.add(m[1].replace(/\$\{[^}]+\}/g, "$param").replace(/\$[A-Za-z]+/g, "$param"));
  }
  return [...out];
}

/**
 * Links that point nowhere. Phase 1 found two (/client/approvals and
 * /client/talent-memory); both were fixed on 17 Dec 2026. Keep it empty.
 */
const BROKEN_TODAY: string[] = [];

describe("client links written by the server and the app resolve to a client route", () => {
  const files = walk(join(ROOT, "src")).filter((f) => !f.startsWith(join(ROOT, "src/routeTree")));
  const unresolved = new Map<string, string[]>();
  for (const f of files) {
    for (const u of clientUrls(f)) {
      if (matchesRoute(u)) continue;
      unresolved.set(u, [...(unresolved.get(u) ?? []), rel(f)]);
    }
  }

  it("finds the notification and email link builders", () => {
    // Guards against a scan that silently finds nothing.
    const scanned = new Set(files.map(rel));
    for (const f of [
      "src/lib/notifications/client-link.ts",
      "src/lib/notification-email.server.ts",
      "src/lib/client-weekly-update.server.ts",
    ]) {
      if (statSync(join(ROOT, f), { throwIfNoEntry: false })) expect(scanned.has(f)).toBe(true);
    }
    expect(files.length).toBeGreaterThan(200);
  });

  it("every client URL names a page or a redirect, known broken links aside", () => {
    const bad = [...unresolved.keys()].filter((u) => !BROKEN_TODAY.includes(u));
    expect(bad, JSON.stringify(Object.fromEntries(unresolved), null, 2)).toEqual([]);
  });

  it("the known-broken list is exact", () => {
    expect([...unresolved.keys()].sort()).toEqual([...BROKEN_TODAY].sort());
  });
});

describe("the switch does not touch routing, links or per-user settings", () => {
  const SWITCH = /client_experience_v2|useClientExperienceV2|ClientExperienceContext|experience-flag|tf-mc|MissionControlScope/;

  it("only the client layout, the Overview and the role page read the switch", () => {
    const readers = walk(join(ROOT, "src"))
      .filter((f) => SWITCH.test(readFileSync(f, "utf8")))
      .map(rel)
      .filter(
        (f) =>
          !f.startsWith("src/components/client/mission/") &&
          !f.startsWith("src/lib/client/experience-flag") &&
          f !== "src/hooks/use-client-experience-v2.ts" &&
          // Generated database types list every column; listing it is not reading it.
          f !== "src/integrations/supabase/types.ts" &&
          f !== "src/routes/_authenticated/admin.clients.$id.tsx",
      );
    // Phase 1: the layout wraps the workspace. Phase 2: /client picks the
    // home by it. Phase 3: the role page adds the radar and search channels,
    // a submitted role goes to its launch sequence (edit route), and the
    // launch page is the role page when it is off. Nothing else may branch
    // on it (shared data, settings and links must behave the same either way).
    // Phase 4: the candidate page shows its tabs as sections; the list page
    // adds the listening strip, compare tray and J/K; the board adds the
    // intro-video chip; the reveal page is the list when it is off.
    // Phase 5: the new-role page shows Deep Search Radar beside its field, and
    // the public intake wraps its preview-only activation look in the scope
    // (that look never depends on the workspace switch; see intake-v2.ts).
    // Phase 7: Radar emails and the shared shortlist read the owning
    // workspace's switch through radar-email.ts (fails closed); recipients,
    // timing and what a share link shows do not change.
    // QA 17 Dec: the role page's candidate list starts with nothing ticked;
    // the Roles list and the Compare drawer take the mission control look.
    expect(readers.sort()).toEqual([
      "src/components/client/candidate-comparison.tsx",
      "src/components/client/position-detail/pipeline-board.tsx",
      "src/components/client/position-detail/role-candidates.tsx",
      // Wave 5 cold load: the workspace context read embeds the column so
      // the look arrives with the context (one round trip). It only selects
      // it; the layout is still the one place that branches on it.
      "src/lib/client/context-boot.ts",
      "src/lib/client/radar-email.ts",
      // First-time flow (17 Dec): a workspace created on /start starts with
      // the switch on (it writes the column; it never branches on it).
      "src/lib/start-workspace.functions.ts",
      "src/routes/_authenticated/client.candidates.$id.tsx",
      "src/routes/_authenticated/client.candidates.index.tsx",
      "src/routes/_authenticated/client.candidates.reveal.tsx",
      "src/routes/_authenticated/client.index.tsx",
      "src/routes/_authenticated/client.positions.$id.tsx",
      "src/routes/_authenticated/client.positions.$id_.edit.tsx",
      "src/routes/_authenticated/client.positions.$id_.launch.tsx",
      "src/routes/_authenticated/client.positions.index.tsx",
      "src/routes/_authenticated/client.positions.new.tsx",
      "src/routes/_authenticated/client.tsx",
      // Wave 1 (review 3, M9, 18 Dec): a client's My profile / Privacy pages
      // use the workspace shell and menu, and wear the new look when the
      // workspace's switch is on (paint only; routes and settings unchanged).
      "src/routes/_authenticated/me.tsx",
      "src/routes/intake.tsx",
      // Wave 2 (review 3, 18 Dec): the public sign-in page wears the scope for
      // its look only, like /start; it never reads a workspace's switch.
      "src/routes/login.tsx",
      "src/routes/share.$token.tsx",
      // First-time flow (17 Dec): the public account step wears the scope
      // for its look only; it never reads a workspace's switch.
      "src/routes/start.tsx",
    ]);
  });

  it.each([
    "src/lib/saved-views.functions.ts",
    "src/lib/client-notification-prefs.ts",
    "src/lib/client-settings.functions.ts",
    "src/lib/client-context.functions.ts",
    "src/lib/client-compare-store.ts",
    "src/lib/notifications/client-link.ts",
    "src/components/notification-bell.tsx",
    "src/components/client/onboarding-modal.tsx",
    "src/components/client/overview/use-overview-data.ts",
    "src/components/client/overview/current-overview.tsx",
  ])("%s has no switch-dependent path", (f) => {
    const p = join(ROOT, f);
    if (!statSync(p, { throwIfNoEntry: false })) return;
    expect(readFileSync(p, "utf8")).not.toMatch(SWITCH);
  });

  it("the switch on keeps the same layout tree inside the wrapper", () => {
    const layout = readFileSync(join(ROUTES, "client.tsx"), "utf8");
    // The onboarding modal, the coordinator (realtime refresh) and the
    // [data-client-workspace] phone rules live in `workspace`, which both
    // branches render.
    const workspace = layout.slice(layout.indexOf("const workspace = ("), layout.indexOf("if (!experienceV2) return workspace;"));
    for (const part of ["<ClientCoordinator", "data-client-workspace", "<ClientOnboardingModal", "<Outlet />", "<SectionTabs"]) {
      expect(workspace, part).toContain(part);
    }
    // Phase 3: the demo workspace label sits beside the tree, never inside it.
    expect(layout).toMatch(/<MissionControlScope>\s*\{workspace\}\s*(<DemoWorkspaceLabel [^>]*\/>\s*)?<\/MissionControlScope>/);
  });
});
