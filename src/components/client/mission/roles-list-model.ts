/**
 * Round 3 · Roles list (report 18 Dec, section 3 / G: "Linear issue list").
 * Pure helpers for the dense role rows: the status dot, the one next action,
 * and the workspace sentence that replaces the ACTIVE / HIRES boxes. Every
 * figure is read from the rows getClientPositions returned; nothing is
 * counted a new way.
 */
import type { Row } from "@/components/client/position-list/position-cards";
import { isRoleArchived } from "@/lib/positions/role-archive";

export type RowDotTone = "green" | "cyan" | "amber" | "neutral";

export function rowDotTone(r: Pick<Row, "status" | "client_status" | "kpis">): RowDotTone {
  if (isRoleArchived(r.status)) return "neutral";
  const key = r.client_status?.key ?? r.status;
  if (key === "paused") return "amber";
  if (key === "closed" || key === "archived") return "neutral";
  if (key === "draft" || key === "under_review" || key === "review" || r.status === "draft") return "cyan";
  return "green";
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
  const waiting = Number(r.kpis.waiting_on_you ?? 0);
  const target = r.action_target ?? null;
  if (target?.kind === "review_candidates" || waiting > 0) {
    return {
      kind: "link",
      label: waiting > 0 ? `Review ${waiting}` : "Review candidates",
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
