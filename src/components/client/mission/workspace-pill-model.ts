/**
 * Pure helpers for the sidebar's workspace pill and nav badges (round 3,
 * spec 5). No data is counted here: the badges read figures the app's
 * existing queries already return.
 */

import { formatEnumLabel } from "@/lib/human-labels";

const ROLE_LABELS: Record<string, string> = {
  client_admin: "Client admin",
  client_editor: "Editor",
  client_viewer: "Viewer",
  platform_admin: "TaaSFlow staff",
  operations: "TaaSFlow staff",
};

/** "client_admin" → "Client admin"; unknown roles read in plain words. */
export function workspaceRoleLabel(role: string | null | undefined): string {
  const key = String(role ?? "").trim();
  if (ROLE_LABELS[key]) return ROLE_LABELS[key];
  return key ? formatEnumLabel(key) : "Member";
}

/** "Northwind Talent" → "NT"; "TEST - FGV Design QA" → "TF"; one word → two letters. */
export function workspaceInitials(name: string | null | undefined): string {
  const words = String(name ?? "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

/** Candidates waiting on the client: the sum the Roles list already shows. */
export function waitingOnYouTotal(
  rows: ReadonlyArray<{ kpis?: { waiting_on_you?: number | null } | null }> | null | undefined,
): number | null {
  if (!rows) return null;
  let n = 0;
  for (const r of rows) n += Number(r.kpis?.waiting_on_you ?? 0) || 0;
  return n;
}

/** Unread messages across the workspace's threads, as the Messages list reads them. */
export function unreadMessagesTotal(
  threads: ReadonlyArray<{ unread?: number | null }> | null | undefined,
): number | null {
  if (!threads) return null;
  let n = 0;
  for (const t of threads) n += Math.max(0, Number(t.unread ?? 0) || 0);
  return n;
}
