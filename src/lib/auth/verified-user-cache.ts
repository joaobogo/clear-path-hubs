/**
 * Round 3 speed pass: the protected-route gate (/_authenticated beforeLoad)
 * asked the auth server "who is this?" (supabase.auth.getUser, one network
 * round trip) on EVERY navigation and on every hover preload of a sidebar
 * link, before the destination's own reads could start.
 *
 * The answer is now kept for a short while, tied to the exact access token it
 * was given for. A navigation within that window, with the same token still
 * in the browser's session, reuses it; a new token (refresh, sign-in as
 * someone else), sign-out, or an older answer asks the server again.
 *
 * This gate is navigation control, not the security boundary (route.tsx):
 * every read and write is still checked server-side on every request.
 */
export const VERIFIED_USER_TTL_MS = 2 * 60 * 1000;

type Verified<U> = { token: string; user: U; at: number };

let verified: Verified<unknown> | null = null;

/** The kept answer for this token, if it is recent enough. */
export function cachedVerifiedUser<U>(
  token: string | null | undefined,
  now: number = Date.now(),
): U | null {
  if (!token || !verified) return null;
  if (verified.token !== token) return null;
  if (now - verified.at > VERIFIED_USER_TTL_MS || now < verified.at) return null;
  return verified.user as U;
}

export function rememberVerifiedUser<U>(
  token: string | null | undefined,
  user: U | null | undefined,
  now: number = Date.now(),
): void {
  verified = token && user ? { token, user, at: now } : null;
}

export function forgetVerifiedUser(): void {
  verified = null;
}

/**
 * Wave 5 speed pass (cold load showed only "Signing you in…" for seconds):
 * on a full page load nothing is kept yet, so the gate waited for the auth
 * server before the workspace could even start its own reads. With a token in
 * the browser that is not about to expire, the gate now lets the page start
 * at once and asks the auth server in the background (the same getUser call);
 * a "no" there still sends the visitor to sign in. Every read and write is
 * checked server-side either way, so a stale token shows no data.
 */
export function canStartBeforeVerify(
  session: { expires_at?: number | null; access_token?: string | null; user?: unknown } | null | undefined,
  now: number = Date.now(),
  marginMs = 30_000,
): boolean {
  if (!session?.access_token || !session.user || !session.expires_at) return false;
  return session.expires_at * 1000 > now + marginMs;
}

/**
 * What a failed background check means. Only a clear "not signed in" answer
 * sends the visitor to sign in; a network hiccup or a server error does not
 * (the next navigation asks again).
 */
export function backgroundVerifyOutcome(
  result: { user?: unknown; error?: { name?: string; status?: number } | null },
  online = true,
): "ok" | "signed-out" | "unknown" {
  if (result.user && !result.error) return "ok";
  if (!online) return "unknown";
  const e = result.error;
  if (!e) return "signed-out";
  if (e.name === "AuthRetryableFetchError") return "unknown";
  if (typeof e.status === "number" && (e.status === 0 || e.status >= 500)) return "unknown";
  return "signed-out";
}
