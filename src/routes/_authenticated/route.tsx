import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { ensureFreshSession, useSessionKeepAlive } from "@/lib/auth/session-keepalive";
import { AppFramePending } from "@/components/workspace/app-frame-loader";
import {
  backgroundVerifyOutcome,
  cachedVerifiedUser,
  canStartBeforeVerify,
  rememberVerifiedUser,
} from "@/lib/auth/verified-user-cache";

/** One background check per token at a time. */
let verifying: string | null = null;

/**
 * Cold load: the page started on the browser's own session; confirm it with
 * the auth server now, and send the visitor to sign in only on a clear "no"
 * (after one refresh attempt, as the gate itself does).
 */
function verifyInBackground(token: string, href: string) {
  if (verifying === token) return;
  verifying = token;
  void (async () => {
    try {
      let res = await supabase.auth.getUser();
      if (res.error || !res.data.user) {
        const state = await ensureFreshSession();
        if (state === "refreshed" || state === "fresh") res = await supabase.auth.getUser();
      }
      const outcome = backgroundVerifyOutcome(
        { user: res.data.user, error: res.error as { name?: string; status?: number } | null },
        typeof navigator === "undefined" ? true : navigator.onLine !== false,
      );
      if (outcome === "ok") {
        const { data: after } = await supabase.auth.getSession();
        rememberVerifiedUser(after.session?.access_token, res.data.user);
      } else if (outcome === "signed-out" && typeof window !== "undefined") {
        const q = new URLSearchParams({ redirect: href, reason: "expired" });
        window.location.assign(`/login?${q.toString()}`);
      }
    } catch {
      /* unknown: the server still checks every read; the next navigation asks again */
    } finally {
      if (verifying === token) verifying = null;
    }
  })();
}

/**
 * Protected-route gate.
 *
 * The session lives in the browser, so this check runs client-side inside
 * `beforeLoad` — it resolves before any child component or loader renders,
 * so protected UI never mounts for an unauthenticated visitor.
 *
 * This gate is navigation control, not the security boundary. Every read and
 * write behind it is enforced server-side by row-level security and by the
 * `requireSupabaseAuth` middleware on server functions, so a forged client
 * state yields no data. The subtree is also marked noindex so protected
 * screens never enter a search index.
 */
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // What the server sends for this client-only subtree, and what stays up
  // while the session is checked: the app's frame with "Opening your
  // workspace…", never the router's bare grey blocks (QA 18 Dec round 3,
  // 12c). Bounded: AppFramePending wraps it in SkeletonTimeout.
  pendingComponent: AppFramePending,
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async ({ location }) => {
    // Round 3 speed pass: this ran getUser() (a round trip to the auth
    // server) on every navigation and every hover preload. The server's
    // answer is reused for a couple of minutes while the browser still holds
    // the very token it was given for and that token is not about to expire
    // (verified-user-cache.ts); anything else asks the server again.
    const { data: local } = await supabase.auth.getSession();
    const localSession = local.session;
    const tokenLive =
      !!localSession?.expires_at && localSession.expires_at * 1000 > Date.now() + 30_000;
    const kept = tokenLive ? cachedVerifiedUser<User>(localSession?.access_token) : null;
    if (kept) return { user: kept };
    // Wave 5 speed pass: a full page load used to wait here for the auth
    // server before the workspace could start any of its own reads. With a
    // live token in the browser, start now and check in the background.
    if (localSession && canStartBeforeVerify(localSession)) {
      verifyInBackground(localSession.access_token, location.href);
      return { user: localSession.user as User };
    }
    // getUser() verifies the token against the auth server rather than
    // trusting whatever is in local storage.
    let { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      // An access token that simply aged out is recoverable: refresh it before
      // bouncing anyone, so a working session never drops on a plain navigation.
      const state = await ensureFreshSession();
      if (state === "refreshed" || state === "fresh") {
        ({ data, error } = await supabase.auth.getUser());
      }
    }
    if (error || !data.user) {
      // Carry both the destination and the reason, so sign-in explains what
      // happened and returns the user to where they were.
      throw redirect({ to: "/login", search: { redirect: location.href, reason: "expired" } });
    }
    const { data: after } = await supabase.auth.getSession();
    rememberVerifiedUser(after.session?.access_token, data.user);
    return { user: data.user };
  },
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/route.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  useSessionKeepAlive();
  return <Outlet />;
}
