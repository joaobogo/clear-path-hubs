/**
 * The one line shown when Archive or Delete fails in the role editor.
 *
 * A sentence the server wrote for the reader ("This role already has
 * candidates attached, so it can only be archived") is shown as-is. Anything
 * technical — a policy error, a database message — becomes a plain sentence
 * with a reference to quote. It never blames the person's access (QA F-28:
 * "This area isn't part of your workspace access" for what was a policy bug).
 */
import { looksTechnical } from "@/lib/error-taxonomy";

export function lifecycleFailureMessage(
  error: unknown,
  action: "archive" | "delete" | "restore",
  reference: string,
): string {
  const raw = error instanceof Error ? error.message.replace(/^Error:\s*/, "").trim() : "";
  const written =
    raw.length > 0 &&
    raw.length < 220 &&
    !looksTechnical(raw) &&
    !/row-level security|permission denied|forbidden|violates|policy/i.test(raw);
  if (written) return raw;
  return `We couldn't ${action} this role. Try again, or contact us with reference ${reference}.`;
}
