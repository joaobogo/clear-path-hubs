/**
 * When the client workspace welcome tour may open.
 *
 * QA (Dec 2026): right after self-serve sign-up the 7-step tour covered the
 * "New role" form, and it came back on every reload because the only record
 * of it was written when the tour was skipped or finished. The rules now:
 *
 *  - never during the first-time flow: not on the new-role screens, and not
 *    while the workspace has no roles yet (or the count is still unknown);
 *  - at most once per person: the moment it opens it is remembered on this
 *    device, keyed by user id, and skipping or finishing it also stores the
 *    server-side profile flag (`client_onboarding_dismissed_at`), so it never
 *    returns on another device either.
 *
 * Pure apart from the storage helpers, which take the storage as an argument
 * and swallow storage errors (private mode, quota) rather than throw.
 */

const SEEN_KEY_PREFIX = "taasflow:client-onboarding-tour-seen:";

export function onboardingTourSeenKey(userId: string): string {
  return `${SEEN_KEY_PREFIX}${userId}`;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function hasSeenOnboardingTourLocally(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
): boolean {
  if (!storage || !userId) return false;
  try {
    return storage.getItem(onboardingTourSeenKey(userId)) !== null;
  } catch {
    return false;
  }
}

export function markOnboardingTourSeenLocally(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
): void {
  if (!storage || !userId) return;
  try {
    storage.setItem(onboardingTourSeenKey(userId), new Date().toISOString());
  } catch {
    /* storage unavailable: the server flag still covers skip and finish */
  }
}

/** The screens a new workspace uses to add its first role. */
export function isNewRoleFlowPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  return path === "/client/positions/new" || path.startsWith("/client/positions/new/");
}

export type OnboardingTourGateInput = {
  /** Staff looking at the workspace through a support view never get the tour. */
  supportViewActive: boolean;
  hasActiveWorkspace: boolean;
  /** Server flag; anything but null means skipped or finished before. */
  dismissedAt: string | null | undefined;
  /** Whether the workspace has at least one role; null/undefined = not known yet. */
  hasRoles: boolean | null | undefined;
  pathname: string;
  /** Already opened once on this device for this user. */
  seenLocally: boolean;
};

export function shouldShowOnboardingTour(input: OnboardingTourGateInput): boolean {
  if (input.supportViewActive) return false;
  if (!input.hasActiveWorkspace) return false;
  if (input.dismissedAt !== null) return false; // set, or not loaded yet
  if (input.seenLocally) return false;
  if (input.hasRoles !== true) return false;
  if (isNewRoleFlowPath(input.pathname)) return false;
  return true;
}
