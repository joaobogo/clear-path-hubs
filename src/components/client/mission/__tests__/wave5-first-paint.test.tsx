import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<object>()),
  useServerFn: (fn: unknown) => fn,
}));

import {
  DEFAULT_OVERVIEW_SHAPE,
  expectedRoleCards,
  skeletonShape,
} from "@/components/client/mission/first-build";
import { backgroundVerifyOutcome, canStartBeforeVerify } from "@/lib/auth/verified-user-cache";
import { DemoWorkspaceLabel } from "@/components/client/mission/demo-workspace-label";
import { InfoRequestsPanel } from "@/components/client/info-requests";
import { clientExperienceQueryKey, seedClientExperience, seedClientExperienceFromContext } from "@/hooks/use-client-experience-v2";

const ROOT = join(__dirname, "../../../../..");
const src = (f: string) => readFileSync(join(ROOT, f), "utf8");
const ORG = "11111111-1111-4111-8111-111111111111";

function withQuery(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

describe("wave 5 · Overview skeleton matches the final layout", () => {
  it("role skeleton count comes from the Roles list when no shape is stored", () => {
    const list = [
      { status: "active" },
      { status: "approved" },
      { status: "closed" },
      { status: "filled" },
      { status: "paused" },
    ];
    expect(expectedRoleCards(list)).toBe(2);
    expect(expectedRoleCards([{ status: "draft" }, { status: "under_review" }, { status: "active" }])).toBe(3);
    expect(expectedRoleCards(Array.from({ length: 9 }, () => ({ status: "active" })))).toBe(6);
    expect(expectedRoleCards(undefined)).toBeNull();
    expect(skeletonShape(null, 2)).toEqual({ ...DEFAULT_OVERVIEW_SHAPE, roles: 2 });
    expect(skeletonShape(null, null)).toEqual(DEFAULT_OVERVIEW_SHAPE);
    // A shape remembered from the last visit wins.
    expect(skeletonShape({ strip: false, roles: 1, activity: 2 }, 4)).toEqual({ strip: false, roles: 1, activity: 2 });
  });

  it("open requests render nothing while loading on the Overview (no vanishing block)", () => {
    const quiet = withQuery(<InfoRequestsPanel orgId={ORG} quietWhileLoading />);
    expect(quiet).toBe("");
    // Elsewhere (role page, today's Overview) the placeholder is unchanged.
    const loud = withQuery(<InfoRequestsPanel orgId={ORG} />);
    expect(loud).toContain('data-testid="info-requests-loading"');
  });

  it("the demo bar renders at first paint when the context already knows", () => {
    expect(withQuery(<DemoWorkspaceLabel orgId={ORG} known />)).toContain('data-testid="demo-workspace-label"');
    expect(withQuery(<DemoWorkspaceLabel orgId={ORG} known={false} />)).toBe("");
    expect(withQuery(<DemoWorkspaceLabel orgId={ORG} />)).toBe("");
    // The workspace context carries it, so the layout and My profile pass it.
    expect(src("src/lib/client-context.functions.ts")).toMatch(/is_demo: isDemo/);
    expect(src("src/routes/_authenticated/client.tsx")).toMatch(/known=\{/);
    expect(src("src/routes/_authenticated/me.tsx")).toMatch(/known=\{/);
  });

  it("the build line and the Radar line never show at once (sequential crossfade)", () => {
    const css = src("src/styles/mission-control.css");
    expect(css).toMatch(/\.mc-build-swap > \[aria-hidden="true"\] \{\s*transition: opacity 160ms var\(--mc-ease\) 0ms;/);
    expect(css).toMatch(/\.mc-build-swap > :not\(\[aria-hidden="true"\]\) \{\s*transition: opacity 240ms var\(--mc-ease\) 160ms;/);
  });

  it("the briefing card keeps the loading card's height once its words are in", () => {
    const card = src("src/components/client/mission/radar-briefing-card.tsx");
    expect(card).toMatch(/minHeight: heldHeight/);
  });
});

describe("wave 5 · cold load starts without serial waits", () => {
  const now = 1_700_000_000_000;
  it("a live token in the browser lets the page start before the auth server answers", () => {
    const s = { access_token: "t", user: { id: "u" }, expires_at: now / 1000 + 3600 };
    expect(canStartBeforeVerify(s, now)).toBe(true);
    expect(canStartBeforeVerify({ ...s, expires_at: now / 1000 + 10 }, now)).toBe(false);
    expect(canStartBeforeVerify({ ...s, access_token: "" }, now)).toBe(false);
    expect(canStartBeforeVerify({ ...s, user: null }, now)).toBe(false);
    expect(canStartBeforeVerify(null, now)).toBe(false);
    expect(src("src/routes/_authenticated/route.tsx")).toMatch(/canStartBeforeVerify\(localSession\)/);
  });

  it("only a clear 'not signed in' from the background check sends to sign in", () => {
    expect(backgroundVerifyOutcome({ user: { id: "u" }, error: null })).toBe("ok");
    expect(backgroundVerifyOutcome({ user: null, error: { name: "AuthApiError", status: 401 } })).toBe("signed-out");
    expect(backgroundVerifyOutcome({ user: null, error: { name: "AuthSessionMissingError", status: 400 } })).toBe("signed-out");
    expect(backgroundVerifyOutcome({ user: null, error: null })).toBe("signed-out");
    expect(backgroundVerifyOutcome({ user: null, error: { name: "AuthRetryableFetchError", status: 0 } })).toBe("unknown");
    expect(backgroundVerifyOutcome({ user: null, error: { name: "AuthApiError", status: 503 } })).toBe("unknown");
    expect(backgroundVerifyOutcome({ user: null, error: { name: "AuthApiError", status: 401 } }, false)).toBe("unknown");
  });

  it("the look is read beside the context on a cold load and seeds the switch's cache", () => {
    const qc = new QueryClient();
    expect(seedClientExperience(qc, { orgId: ORG, v2: true })).toBe(true);
    expect(qc.getQueryData(clientExperienceQueryKey(ORG))).toEqual({ v2: true });
    // An answer already in is never overwritten.
    expect(seedClientExperience(qc, { orgId: ORG, v2: false })).toBe(false);
    expect(qc.getQueryData(clientExperienceQueryKey(ORG))).toEqual({ v2: true });
    expect(seedClientExperience(qc, { orgId: null, v2: true })).toBe(false);
    // The look now rides with the workspace context (one request): whoever
    // fetches the context seeds the switch's cache.
    expect(src("src/routes/_authenticated/client.tsx")).toMatch(/seedClientExperienceFromContext\(queryClient, res\)/);
    expect(src("src/lib/client/route-prefetch.ts")).toMatch(/seedClientExperienceFromContext\(qc, res\)/);
    expect(seedClientExperienceFromContext(new QueryClient(), { active: { organization_id: ORG, experience_v2: null } })).toBe(false);
    const qc2 = new QueryClient();
    expect(seedClientExperienceFromContext(qc2, { active: { organization_id: ORG, experience_v2: false } })).toBe(true);
    expect(qc2.getQueryData(clientExperienceQueryKey(ORG))).toEqual({ v2: false });
  });
});
