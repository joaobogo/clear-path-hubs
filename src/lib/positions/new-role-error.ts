/**
 * New role failures, said inline where the person is looking (QA 18 Dec,
 * account 2 and finding 5): a toast bottom-right covered Cancel, and one failed
 * start showed nothing at all. Same rule as toastError: a sentence written for
 * the reader is kept, raw database or provider text never is (it goes to the
 * private log with a reference the person can quote).
 */
import { looksTechnical, logTechnical, normalizeError } from "@/lib/error-taxonomy";
import { humanizePublishBlockedMessage } from "@/lib/publish-gate";
import { TEST_TITLE_MESSAGE } from "@/lib/positions/new-role-title-guard";

export type NewRoleFailure = {
  /** Where to show it: under Role title (the title is the problem) or under the buttons. */
  field: "title" | "form";
  message: string;
};

const TEST_RECORD = /looks like a test record/i;

export function newRoleFailure(error: unknown, fallback: string): NewRoleFailure {
  const raw = error instanceof Error ? error.message.replace(/^Error:\s*/, "").trim() : "";
  if (raw && TEST_RECORD.test(raw)) {
    return { field: "title", message: TEST_TITLE_MESSAGE };
  }
  if (error instanceof Error && raw.length > 0 && raw.length < 200 && !looksTechnical(raw)) {
    return { field: "form", message: humanizePublishBlockedMessage(raw) || raw };
  }
  const normalized = normalizeError(error, { tone: "client" });
  logTechnical(error, normalized, { surface: "client-new-role" });
  return { field: "form", message: `${fallback} Reference: ${normalized.correlationId}` };
}
