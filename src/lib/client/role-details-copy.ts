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
const DRAFT_STATUSES = new Set(["draft"]);
const IN_REVIEW_STATUSES = new Set(["submitted", "under_review", "needs_clarification"]);
const UNDEPLOYED_STATUSES = new Set([...DRAFT_STATUSES, ...IN_REVIEW_STATUSES]);

const CLOSING = "Add these details now if you like, or we go over them together on the call.";

/**
 * The line is worded for the roles it lists: "drafts" only when every one is
 * a draft (QA Review 3: it called a role Under review a draft).
 */
export function roleDetailsReassurance(
  roles: ReadonlyArray<{ status?: string | null }>,
  sourcingLive: boolean,
): string {
  const statuses = roles.map((r) => String(r.status ?? ""));
  const all = (set: Set<string>) => statuses.length > 0 && statuses.every((s) => set.has(s));
  const one = statuses.length === 1;
  if (sourcingLive && all(SOURCING_STATUSES)) {
    return "Nothing is blocked — sourcing on these roles is already moving. Add these now if you like, or we go over them together on the call.";
  }
  if (all(DRAFT_STATUSES)) {
    return one
      ? `This role is a draft and isn't deployed yet, so sourcing hasn't started. ${CLOSING}`
      : `These roles are drafts and aren't deployed yet, so sourcing hasn't started. ${CLOSING}`;
  }
  if (all(IN_REVIEW_STATUSES)) {
    return one
      ? `This role is under review and isn't live yet, so sourcing hasn't started. ${CLOSING}`
      : `These roles are under review and aren't live yet, so sourcing hasn't started. ${CLOSING}`;
  }
  if (all(UNDEPLOYED_STATUSES)) {
    return `None of these roles is live yet, so sourcing hasn't started. ${CLOSING}`;
  }
  return "These details are not what you are waiting on. Add them now if you like, or we go over them together on the call.";
}
