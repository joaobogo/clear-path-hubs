/**
 * Tab placement uses the same lifecycle model as the displayed role status.
 *
 * The old tab set only knew four statuses (active/draft/paused/closed), so a
 * role sitting in `under_review`, `submitted`, `needs_clarification` or
 * `approved` matched no tab and appeared nowhere — reachable only from
 * Overview or Messages. Every status a role can hold must land in exactly one
 * tab, and anything we don't know about falls into "Under review" (the
 * pre-live bucket) and is logged.
 */

export const ROLE_STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "draft", label: "Draft" },
  { key: "review", label: "Under review" },
  { key: "paused", label: "Paused" },
  { key: "closed", label: "Archived" },
] as const;

export type RoleStatusTabKey = Exclude<(typeof ROLE_STATUS_TABS)[number]["key"], "all">;

const STATUS_TO_TAB: Record<string, RoleStatusTabKey> = {
  active: "active",
  approved: "active",
  draft: "draft",
  submitted: "review",
  under_review: "review",
  needs_clarification: "review",
  paused: "paused",
  filled: "closed",
  closed: "closed",
  archived: "closed",
};

const warned = new Set<string>();

export function roleStatusTab(status: string | null | undefined): RoleStatusTabKey {
  const key = String(status ?? "").trim();
  const tab = STATUS_TO_TAB[key];
  if (tab) return tab;
  if (key && !warned.has(key)) {
    warned.add(key);
    console.warn(
      `[roles] unmapped position status "${key}" — showing it under "Under review". Add it to STATUS_TO_TAB.`,
    );
  }
  return "review";
}


/** DB statuses that belong to a tab — used for server-side filtering. */
export function statusesForRoleTab(tab: string): string[] {
  if (tab === "all") return Object.keys(STATUS_TO_TAB);
  return Object.entries(STATUS_TO_TAB)
    .filter(([, t]) => t === tab)
    .map(([s]) => s);
}

export function roleStatusTabLabel(tab: string): string {
  return ROLE_STATUS_TABS.find((t) => t.key === tab)?.label ?? tab;
}

/** Per-tab counts across every role in the workspace. */
/**
 * Per-tab counts across every role in the workspace.
 *
 * Placement follows the role's own lifecycle status, not the derived client
 * status: the derived value collapses draft/submitted/under_review into one
 * bucket and re-reads an archived role with live candidates as Active, which is
 * why Draft and Archived could sit at 0 while those roles existed.
 */
export function countRolesByTab(
  rows: Array<{ status?: unknown; client_status?: { key?: string } | null }>,
): Record<RoleStatusTabKey | "all", number> {
  const counts: Record<RoleStatusTabKey | "all", number> = {
    all: rows.length,
    active: 0,
    draft: 0,
    review: 0,
    paused: 0,
    closed: 0,
  };
  for (const r of rows) {
    counts[roleTabForRow(r)] += 1;
  }
  return counts;
}

/** The one tab a role belongs to, preferring its real lifecycle status. */
export function roleTabForRow(row: {
  status?: unknown;
  client_status?: { key?: string } | null;
}): RoleStatusTabKey {
  const raw = String(row.status ?? "").trim();
  if (raw && STATUS_TO_TAB[raw]) return STATUS_TO_TAB[raw];
  return roleStatusTab(row.client_status?.key);
}

/**
 * The tab a `?status=` value selects. Links and people use the raw lifecycle
 * word ("archived", "under_review", "submitted") as well as the tab key, and
 * an unknown value matched no tab: /client/positions?status=archived showed
 * "0 roles in archived", no tab highlighted and the wrong empty state (QA M2).
 * Every lifecycle status maps to the tab its roles sit in; anything unknown
 * falls back to All.
 */
export function roleTabFromParam(value: unknown): RoleStatusTabKey | "all" {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (!raw || raw === "all") return "all";
  if (ROLE_STATUS_TABS.some((t) => t.key === raw)) return raw as RoleStatusTabKey;
  if (STATUS_TO_TAB[raw]) return STATUS_TO_TAB[raw];
  if (raw === "drafts") return "draft";
  if (raw === "live" || raw === "open") return "active";
  return "all";
}

/**
 * Whether the Roles list shows its "Refreshing…" skeleton instead of the
 * tab's rows or empty state. Always until the list has loaded once; and while
 * an empty tab is refetched, so a role just archived elsewhere is not hidden
 * behind "Nothing archived". But not when this tab emptied under the user's
 * own action (Restore moved its last role out): the refetch will not bring a
 * row back, so the five-row skeleton only flashed before the same empty state
 * (report 18 Dec).
 */
export function showRolesRefreshSkeleton(input: {
  hasRoleData: boolean;
  rowCount: number;
  isFetching: boolean;
  /** This tab showed rows earlier in this visit and has not settled empty since. */
  tabHadRows: boolean;
  /**
   * This tab already showed its settled empty state in this visit. A later
   * refetch (the one after a delete or restore lands) keeps that state on
   * screen instead of swapping it for the skeleton and back (QA 18 Dec round
   * 3, item 20: the Draft tab flashed "Refreshing…" after deleting the last
   * draft). A row that arrives still replaces it.
   */
  tabShownEmpty?: boolean;
}): boolean {
  if (!input.hasRoleData) return true;
  return input.rowCount === 0 && input.isFetching && !input.tabHadRows && !input.tabShownEmpty;
}
