import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import type { IncompleteRole } from "@/lib/position-readiness.functions";
import { roleDetailsReassurance } from "@/lib/client/role-details-copy";
import { computeClientRoleStatus } from "@/lib/client-role-status";

/**
 * Optional polish, not a blocker. Intake stays light on purpose: anything still
 * open is something we go over together on the call. This names the details so
 * a client who wants to fill them in now can, and nothing waits on them.
 */
export function RoleDetailsNeededBanner({
  roles,
  sourcingLive = false,
  slim = false,
}: {
  roles: IncompleteRole[];
  /**
   * One quiet row that opens to the list, for pages where the hero must come
   * first (the new Overview: on a phone the full banner filled the first
   * screen and pushed the shortlist below the fold; report 18 Dec).
   */
  slim?: boolean;
  /**
   * Whether the workspace actually has a live role. This banner asserted "your
   * workspace is live and sourcing is already moving" unconditionally, so on a
   * workspace whose only role was submitted-but-unpaid it contradicted the
   * payment banner beside it (audit #4, M15). The reassurance is only true
   * when something is genuinely running.
   */
  sourcingLive?: boolean;
}) {
  if (roles.length === 0) return null;

  const headline =
    roles.length === 1
      ? "One role can be sharpened with a few optional details"
      : `${roles.length} roles can be sharpened with a few optional details`;

  if (slim) {
    return (
      <details
        data-testid="role-details-needed"
        data-variant="slim"
        className="group rounded-xl border border-border bg-card px-4 py-2.5"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm [&::-webkit-details-marker]:hidden">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 font-medium">{headline}</span>
          <span className="shrink-0 text-xs font-semibold text-primary group-open:hidden">Show</span>
          <span className="hidden shrink-0 text-xs font-semibold text-primary group-open:inline">Hide</span>
        </summary>
        <p className="mt-1 text-sm text-muted-foreground">
          {roleDetailsReassurance(roles, sourcingLive)}
        </p>
        <RoleList roles={roles} />
      </details>
    );
  }

  return (
    <div
      data-testid="role-details-needed"
      className="rounded-xl border border-border bg-muted/40 p-4"
    >
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="h-4 w-4 text-primary" aria-hidden />
        {headline}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {roleDetailsReassurance(roles, sourcingLive)}
      </p>
      <RoleList roles={roles} />
    </div>
  );
}

function RoleList({ roles }: { roles: IncompleteRole[] }) {
  return (
      <ul className="mt-4 space-y-3">
        {roles.map((role) => (
          <li key={role.positionId} className="rounded-lg border border-border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {role.title}
                  {/* Each role says what it is, so a role under review is
                      never read as a draft (QA Review 3). */}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {computeClientRoleStatus({ status: role.status }).label}
                  </span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Optional to add:{" "}
                  {role.gaps.slice(0, 4).map((g) => g.label).join(", ")}
                  {role.gaps.length > 4 ? ` and ${role.gaps.length - 4} more` : ""}.
                </p>
              </div>
              <Link
                to="/client/positions/$id/edit"
                params={{ id: role.positionId }}
                search={{ step: role.gaps[0]?.step }}
                className="shrink-0 whitespace-nowrap rounded-md border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:bg-muted"
              >
                Add details
              </Link>
            </div>
          </li>
        ))}
      </ul>
  );
}
