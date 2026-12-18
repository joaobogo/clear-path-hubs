/**
 * The one line shown when Archive, Restore or Delete fails.
 *
 * A sentence the server wrote for the reader ("This role already has
 * candidates attached, so it can only be archived") is shown as-is. Known
 * database refusals (a lifecycle transition the guard trigger does not allow
 * yet, a statement timeout) become a plain sentence. Anything else technical,
 * a policy error or a database message, becomes a plain sentence with a
 * reference to quote. It never blames the person's access (QA F-28: "This
 * area isn't part of your workspace access" for what was a policy bug).
 *
 * Pure module: the server functions use the same mapping before they throw.
 */
import { looksTechnical } from "@/lib/error-taxonomy";

export type LifecycleAction = "archive" | "delete" | "restore";

export const LIFECYCLE_TIMEOUT_MESSAGE = "That took too long. Please try again.";
export const RESTORE_NOT_AVAILABLE_MESSAGE =
  "Restoring isn't available yet for this role. Contact us and we'll restore it.";
export const DELETE_NOT_AVAILABLE_MESSAGE =
  "Deleting isn't available yet for this role. Contact us and we'll remove it.";
export const ARCHIVE_NOT_AVAILABLE_MESSAGE =
  "This role can't be archived from here. Contact us and we'll take care of it.";

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error)
    return String((error as { message?: unknown }).message ?? "");
  return typeof error === "string" ? error : "";
}

/** Postgres 57014 (query_canceled), however it reaches us. */
export function isStatementTimeout(error: unknown): boolean {
  const code =
    error && typeof error === "object" ? String((error as { code?: unknown }).code ?? "") : "";
  if (code === "57014") return true;
  return /statement timeout|canceling statement|57014/i.test(messageOf(error));
}

/** The lifecycle guard trigger refused the move ("invalid_position_transition: archived -> draft"). */
export function isInvalidTransition(error: unknown): boolean {
  return /invalid_position_transition/i.test(messageOf(error));
}

/**
 * A plain sentence for a database refusal this module knows, or null when the
 * error is not one of them. Used by the server before it throws, and by the
 * client in case a raw message gets through anyway.
 */
export function knownLifecycleRefusal(error: unknown, action: LifecycleAction): string | null {
  if (isStatementTimeout(error)) return LIFECYCLE_TIMEOUT_MESSAGE;
  if (isInvalidTransition(error)) {
    if (action === "restore") return RESTORE_NOT_AVAILABLE_MESSAGE;
    if (action === "delete") return DELETE_NOT_AVAILABLE_MESSAGE;
    return ARCHIVE_NOT_AVAILABLE_MESSAGE;
  }
  const raw = messageOf(error);
  if (/\bposition_not_draft\b/.test(raw)) return DELETE_NOT_AVAILABLE_MESSAGE;
  if (/\bposition_has_candidates\b/.test(raw))
    return "This role has candidates, so only TaaSFlow can remove it. Contact us and we'll take care of it.";
  return null;
}

export function lifecycleFailureMessage(
  error: unknown,
  action: LifecycleAction,
  reference: string,
): string {
  const known = knownLifecycleRefusal(error, action);
  if (known) return known;
  const raw = error instanceof Error ? error.message.replace(/^Error:\s*/, "").trim() : "";
  const written =
    raw.length > 0 &&
    raw.length < 220 &&
    /\s/.test(raw) &&
    !looksTechnical(raw) &&
    !/row-level security|permission denied|forbidden|violates|policy|statement|->|_[a-z]+_/i.test(
      raw,
    );
  if (written) return raw;
  return `We couldn't ${action} this role. Try again, or contact us with reference ${reference}.`;
}
