import { Link } from "@tanstack/react-router";
import { Check, ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SignOutButton } from "@/components/sign-out-button";
import { useOrgSwitch, type OrgSwitcherOrg } from "@/components/workspace/org-switcher";
import { workspaceInitials, workspaceRoleLabel } from "./workspace-pill-model";

/**
 * Spec 5 (round 3, John): the workspace pill at the bottom of the sidebar,
 * above Collapse. A 28px initials square, the workspace name (14px, app font,
 * semibold) and the person's role (12px, muted). One click opens the menu:
 * switch workspace (only with several), Account, My profile, Sign out.
 * Switching reuses the existing switcher's logic (useOrgSwitch).
 */
export function WorkspacePill({
  name,
  role,
  activeOrgId,
  organizations,
  canManage,
  collapsed,
  linkSearch,
}: {
  name: string;
  role: string;
  activeOrgId: string;
  organizations: OrgSwitcherOrg[];
  canManage: boolean;
  collapsed: boolean;
  linkSearch?: Record<string, string | undefined>;
}) {
  const switchTo = useOrgSwitch(activeOrgId);
  const roleLabel = workspaceRoleLabel(role);
  const initials = workspaceInitials(name);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mc-ws-pill"
          data-collapsed={collapsed ? "true" : undefined}
          aria-label={`${name}, ${roleLabel}. Workspace menu`}
          data-workspace-pill="true"
        >
          <span className="mc-ws-pill__mark" aria-hidden="true">
            {initials}
          </span>
          {collapsed ? null : (
            <>
              <span className="mc-ws-pill__text">
                <span className="mc-ws-pill__name">{name}</span>
                <span className="mc-ws-pill__role">{roleLabel}</span>
              </span>
              <ChevronsUpDown className="mc-ws-pill__chev" aria-hidden="true" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        {organizations.length > 1 ? (
          <>
            <DropdownMenuLabel>Switch workspace</DropdownMenuLabel>
            {organizations.map((o) => {
              const isActive = o.id === activeOrgId;
              return (
                <DropdownMenuItem
                  key={o.id}
                  onSelect={(e) => {
                    e.preventDefault();
                    void switchTo(o.id);
                  }}
                  className="flex items-start gap-2"
                >
                  <Check
                    className={isActive ? "mt-0.5 h-3.5 w-3.5" : "mt-0.5 h-3.5 w-3.5 text-transparent"}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{o.name}</span>
                    <span className="block truncate text-xs" style={{ color: "var(--mc-muted)" }}>
                      {workspaceRoleLabel(o.role)}
                    </span>
                  </span>
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
          </>
        ) : null}
        {canManage ? (
          <DropdownMenuItem asChild>
            <Link to="/client/account" search={linkSearch as never}>
              Account
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link to="/me/profile">My profile</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <div className="p-0">
            <SignOutButton className="flex w-full items-center gap-2 px-2 py-1.5 text-sm" />
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
