import { Briefcase, Building2, LayoutDashboard, MessageSquare, Users } from "lucide-react";
import type { WorkspaceNavItem } from "@/components/workspace/workspace-shell";

export type ClientNavDef = WorkspaceNavItem & { everyone: boolean };

/**
 * The client workspace's left menu. Five primary destinations (Overview,
 * Roles, Candidates, Messages, Account) carry the whole client job; everything
 * else is demoted into tabs inside those pages (see CLIENT_SECTION_GROUPS).
 *
 * One definition, read by the client layout and by the personal pages
 * (My profile, Privacy & settings) when a client opens them, so the menu is
 * the same everywhere and there is always a way back to the workspace (M9).
 */
export const CLIENT_NAV: ClientNavDef[] = [
  {
    to: "/client",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
    everyone: true,
    hint: "What needs you today",
  },
  {
    to: "/client/positions",
    label: "Roles",
    icon: Briefcase,
    everyone: true,
    hint: "Roles, interviews, offers",
  },
  {
    to: "/client/candidates",
    label: "Candidates",
    icon: Users,
    everyone: true,
    hint: "Shortlist, pipeline, talent pool",
    // D9: the talent pool is a tab under Candidates, not its own sidebar entry.
    alsoMatches: ["/client/talent-pool"],
  },
  {
    to: "/client/conversations",
    label: "Messages",
    icon: MessageSquare,
    everyone: true,
    hint: "Threads, inbox, all messages",
  },
  {
    to: "/client/account",
    label: "Account",
    icon: Building2,
    everyone: false,
    hint: "Team, plan, settings",
  },
];

/** The menu a viewer sees: Account only for people who can manage the workspace. */
export function clientNavItems(canManage: boolean): WorkspaceNavItem[] {
  return CLIENT_NAV.filter((t) => t.everyone || canManage).map(({ everyone: _e, ...rest }) => rest);
}
