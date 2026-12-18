/**
 * What the role brief says about itself (QA 18 Dec round 3, item 2): its badge
 * and the short line beside it follow the role's real status. A draft read
 * "In review" and "Kept in sync with your approved brief" before; neither was
 * true. Pure, for tests.
 */
export type RoleBriefStatusKey =
  | "draft"
  | "in_review"
  | "needs_input"
  | "approved"
  | "live"
  | "paused"
  | "closed"
  | "archived";

export type RoleBriefStatus = {
  key: RoleBriefStatusKey;
  /** The badge beside "Role brief". */
  label: string;
  /** One short line on the right of the brief's header. */
  note: string;
};

export function roleBriefStatus(input: {
  status: string | null | undefined;
  approvedAt?: string | null;
}): RoleBriefStatus {
  const s = String(input.status ?? "").trim().toLowerCase();
  if (s === "draft" || s === "") {
    return { key: "draft", label: "Draft", note: "Not sent yet. Nothing runs until you deploy it." };
  }
  if (s === "submitted" || s === "under_review") {
    return { key: "in_review", label: "In review", note: "We review it within 1 business day." };
  }
  if (s === "needs_clarification") {
    return { key: "needs_input", label: "Needs your answer", note: "We asked one question about this brief." };
  }
  if (s === "archived") return { key: "archived", label: "Archived", note: "The brief as it was when archived." };
  if (s === "closed" || s === "filled" || s === "cancelled") {
    return { key: "closed", label: "Closed", note: "The brief this search ran on." };
  }
  if (s === "paused" || s === "on_hold") {
    return { key: "paused", label: "Paused", note: "Kept in sync with your approved brief." };
  }
  if (s === "active") return { key: "live", label: "Live", note: "Kept in sync with your approved brief." };
  if (s === "approved" || input.approvedAt) {
    return { key: "approved", label: "Approved", note: "Kept in sync with your approved brief." };
  }
  return { key: "in_review", label: "In review", note: "We review it within 1 business day." };
}

/**
 * Text stored in sentence case reads in sentence case: no title-casing of
 * values such as "As per local law" (QA 18 Dec round 3, item 2). Only the
 * first letter is raised; everything else is left as it was typed.
 */
export function sentenceCase(value: string | null | undefined): string {
  const t = String(value ?? "").trim();
  if (!t) return "";
  return t.charAt(0).toUpperCase() + t.slice(1);
}
