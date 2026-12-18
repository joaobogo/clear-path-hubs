/**
 * New role: the live test-record rule, checked in the browser BEFORE the job
 * description is read (QA 18 Dec, account 2). The server refused "TEST -
 * Operations Coordinator" only after a 10-second read, as a toast; now the
 * Role title field says so the moment the title is typed. The server guard in
 * createWorkspacePosition stays the authority: this only says it sooner.
 *
 * Same rule as the server: qaGuardValues on the title, skipped when the
 * workspace may hold test roles (a QA-safe workspace, or an internal tester:
 * getNewRoleTitleRule). While that is unknown nothing is shown.
 */
import { qaGuardValues } from "@/lib/qa-guard";

export type NewRoleTitleRule = { testTitlesAllowed: boolean };

export const TEST_TITLE_MESSAGE =
  "This title looks like a test record, and a live workspace can't hold test roles. Use the real role title, without words like TEST or QA.";

/** The message for under Role title, or null when the title is fine (or the rule is unknown). */
export function newRoleTitleProblem(
  title: string | null | undefined,
  rule: NewRoleTitleRule | null | undefined,
): string | null {
  const t = String(title ?? "").trim();
  if (!t || !rule || rule.testTitlesAllowed) return null;
  if (qaGuardValues([t]).ok) return null;
  return TEST_TITLE_MESSAGE;
}
