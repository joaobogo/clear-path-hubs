/**
 * Reassurance line under "roles can be sharpened with a few optional details".
 *
 * It said "your workspace is live and sourcing is already moving" whenever the
 * workspace had any open role, even when the roles listed in the banner were
 * undeployed drafts (first-time flow F-17 / B5). The copy now follows the
 * status of the roles it is about: it only claims sourcing is moving when
 * every listed role is actually being sourced.
 */
const SOURCING_STATUSES = new Set(["active", "approved"]);
const UNDEPLOYED_STATUSES = new Set(["draft", "submitted", "needs_clarification"]);

export function roleDetailsReassurance(
  roles: ReadonlyArray<{ status?: string | null }>,
  sourcingLive: boolean,
): string {
  const statuses = roles.map((r) => String(r.status ?? ""));
  const allSourcing = statuses.length > 0 && statuses.every((s) => SOURCING_STATUSES.has(s));
  if (sourcingLive && allSourcing) {
    return "Nothing is blocked — sourcing on these roles is already moving. Add these now if you like, or we go over them together on the call.";
  }
  if (statuses.length > 0 && statuses.every((s) => UNDEPLOYED_STATUSES.has(s))) {
    return statuses.length === 1
      ? "This role is a draft and isn't deployed yet, so sourcing hasn't started. Add these details now if you like, or we go over them together on the call."
      : "These roles are drafts and aren't deployed yet, so sourcing hasn't started. Add these details now if you like, or we go over them together on the call.";
  }
  return "These details are not what you are waiting on. Add them now if you like, or we go over them together on the call.";
}
