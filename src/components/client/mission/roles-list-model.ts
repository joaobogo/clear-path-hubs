/**
 * Round 3 · Roles list (report 18 Dec, section 3 / G: "Linear issue list").
 * Pure helpers for the dense role rows: the status dot, the one next action,
 * and the workspace sentence that replaces the ACTIVE / HIRES boxes. Every
 * figure is read from the rows getClientPositions returned; nothing is
 * counted a new way.
 */
import type { Row } from "@/components/client/position-list/position-cards";
import { isRoleArchived } from "@/lib/positions/role-archive";
import { NO_WAITING, waitingFromKpis } from "@/lib/kpis/waiting-on-you";
import { roleStatusTone, type RoleStatusTone } from "@/lib/client-role-status-tone";
import { ROLE_PROGRESS_LABELS, ROLE_PROGRESS_STAGES } from "@/lib/client-role-progress";

/** The row's status dot: the one status palette (src/lib/client-role-status-tone). */
export type RowDotTone = RoleStatusTone;

export function rowDotTone(r: Pick<Row, "status" | "client_status" | "kpis">): RowDotTone {
  return roleStatusTone({ status: r.status, clientStatusKey: r.client_status?.key ?? null });
}

/**
 * What the slim stage bar says. A draft is not "Briefed" (QA round 3: draft
 * rows read Briefed): until the role is sent it says so, with no segment lit.
 * A role in review waits on us, an archived one is frozen.
 */
export type RowStage = {
  label: string;
  /** Segments lit (0 = none). */
  lit: number;
  total: number;
  inactive: boolean;
};

export function rowStage(r: Pick<Row, "status" | "client_status" | "progress">): RowStage | null {
  const p = r.progress;
  const total = p && p.steps.length > 0 ? p.steps.length : ROLE_PROGRESS_STAGES.length;
  const tone = roleStatusTone({ status: r.status, clientStatusKey: r.client_status?.key ?? null });
  const archived = isRoleArchived(r.status);
  if (r.status === "draft" || (!archived && r.client_status?.key === "draft")) {
    return { label: "Draft · not sent yet", lit: 0, total, inactive: true };
  }
  if (!archived && tone === "setup") {
    return { label: "Being reviewed by us", lit: 0, total, inactive: true };
  }
  if (!p || p.steps.length === 0) return archived ? { label: "Archived", lit: 0, total, inactive: true } : null;
  const current = Math.max(0, Math.min(p.currentIndex, p.steps.length - 1));
  const stageLabel = p.currentLabel ?? ROLE_PROGRESS_LABELS[ROLE_PROGRESS_STAGES[current]];
  if (archived) {
    // Never sent: nothing was briefed to us, so no stage is claimed.
    return { label: "Archived", lit: 0, total, inactive: true };
  }
  return { label: stageLabel, lit: current + 1, total, inactive: !!p.inactive };
}

export type RowNextAction =
  | { kind: "restore" }
  | {
      kind: "link";
      label: string;
      to: string;
      params?: Record<string, string>;
      search?: Record<string, unknown>;
      /** Why: the server's action sentence or the next milestone. */
      hint: string | null;
      /** True when the client is the one who has to act. */
      needsYou: boolean;
    };

/** The ONE next action a role row shows. */
export function rowNextAction(r: Row): RowNextAction {
  if (isRoleArchived(r.status)) return { kind: "restore" };
  // "Review N" is the to-review part only, the length of the list it opens;
  // interview feedback is not in that list (src/lib/kpis/waiting-on-you.ts).
  const counts = waitingFromKpis(r.kpis as never) ?? NO_WAITING;
  const toReview = counts.to_review;
  const target = r.action_target ?? null;
  if (target?.kind === "review_candidates" || toReview > 0) {
    return {
      kind: "link",
      label: toReview > 0 ? `Review ${toReview}` : "Review candidates",
      to: "/client/candidates",
      search: target?.kind === "review_candidates" ? { ...target.search } : { position: r.id, review: "awaiting" },
      hint: r.action_required ?? null,
      needsYou: true,
    };
  }
  if (target?.kind === "offer_response") {
    return {
      kind: "link",
      label: "Track the offer",
      to: "/client/candidates",
      search: { ...target.search },
      hint: r.action_required ?? null,
      needsYou: true,
    };
  }
  if (counts.feedback > 0) {
    return {
      kind: "link",
      label: "Give feedback",
      to: "/client/candidates",
      search: { position: r.id, stage: "interview_process", view: "board" },
      hint: r.action_required ?? null,
      needsYou: true,
    };
  }
  if (r.status === "draft") {
    return {
      kind: "link",
      label: "Finish role",
      to: "/client/positions/$id/edit",
      params: { id: r.id },
      hint: r.action_required ?? null,
      needsYou: true,
    };
  }
  if (r.action_required) {
    return {
      kind: "link",
      label: "Add details",
      to: "/client/positions/$id/edit",
      params: { id: r.id },
      hint: r.action_required,
      needsYou: true,
    };
  }
  return {
    kind: "link",
    label: "Open role",
    to: "/client/positions/$id",
    params: { id: r.id },
    hint: r.next_milestone ?? null,
    needsYou: false,
  };
}

/** "3 active roles · 6 waiting on you · 1 hire" — the Radar line on Roles. */
export function rolesRadarSentence(rows: readonly Row[]): string {
  let active = 0;
  let waiting = 0;
  let hires = 0;
  for (const p of rows) {
    if (["active", "approved"].includes(p.status)) active += 1;
    waiting += Number(p.kpis.waiting_on_you ?? 0);
    hires += Number(p.kpis.hires ?? 0);
  }
  if (rows.length === 0) return "No roles yet. Start one and the search begins once we've reviewed it.";
  const parts = [
    `${active} active ${active === 1 ? "role" : "roles"}`,
    waiting > 0 ? `${waiting} waiting on you` : "nothing waiting on you",
    `${hires} ${hires === 1 ? "hire" : "hires"}`,
  ];
  return parts.join(" · ");
}

/** How long a deleted row takes to collapse before it leaves the list. */
export const ROW_COLLAPSE_MS = 180;

/**
 * What the hover column (left of the action slot) offers. A draft gets the
 * trash icon when it may be deleted; its candidate/board icons led nowhere
 * (round 3: "hover icons for drafts lead nowhere"). A role in review has no
 * pipeline yet either. Archived rows keep delete inside the "…" menu.
 */
export function rowHoverKind(
  r: Pick<Row, "status" | "client_status">,
  deletable: boolean,
): "trash" | "pipeline" | "none" {
  if (isRoleArchived(r.status)) return "none";
  if (r.status === "draft") return deletable ? "trash" : "none";
  const tone = roleStatusTone({ status: r.status, clientStatusKey: r.client_status?.key ?? null });
  if (tone === "setup") return "none";
  return "pipeline";
}
