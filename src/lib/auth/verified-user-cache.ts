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
