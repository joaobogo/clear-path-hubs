import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirmAction } from "@/components/ds";
import { MoreHorizontal, Copy } from "lucide-react";
import {
  availableLifecycleActions,
  LIFECYCLE_ACTIONS,
  type LifecycleAction,
} from "@/lib/position-lifecycle";
import { setPositionLifecycle, duplicatePosition } from "@/lib/position-lifecycle.functions";

/**
 * The words a client reads in this menu (review 18 Dec, round 3: the "Manage"
 * menu still spoke the old staff language, a "lifecycle" heading and
 * "sourcing" verbs). The actions and the rules behind them are
 * unchanged (LIFECYCLE_ACTIONS); only what the menu says is.
 */
export const LIFECYCLE_MENU_COPY: Record<LifecycleAction, string> = {
  submit: "Send for review",
  publish: "Go live",
  pause: "Pause the search",
  resume: "Resume the search",
  close: "Close the role",
  reopen: "Reopen the role",
  archive: "Archive the role",
  unarchive: "Restore the role",
};

/** What the toast says once the change is saved. */
const LIFECYCLE_DONE_COPY: Record<LifecycleAction, string> = {
  submit: "Sent for review",
  publish: "The role is live",
  pause: "Search paused",
  resume: "Search resumed",
  close: "Role closed",
  reopen: "Role reopened",
  archive: "Role archived",
  unarchive: "Role restored",
};

/**
 * Lifecycle menu for a role: publish, pause, resume, close, reopen,
 * archive and duplicate. Only transitions the current status actually
 * permits are rendered, and destructive ones require a confirmation with an
 * audit reason.
 */
export function PositionLifecycleMenu({
  positionId,
  status,
  title,
  disabled,
  onChanged,
  editRoute = "/client/positions/$id/edit",
}: {
  positionId: string;
  status: string;
  title: string;
  disabled?: boolean;
  onChanged?: () => void;
  editRoute?: "/client/positions/$id/edit" | "/admin/positions/$id/edit";
}) {
  const navigate = useNavigate();
  const { confirm, confirmDialog } = useConfirmAction();
  const lifecycleFn = useServerFn(setPositionLifecycle);
  const duplicateFn = useServerFn(duplicatePosition);

  const transition = useMutation({
    mutationFn: (v: { action: LifecycleAction; reason?: string }) =>
      lifecycleFn({ data: { positionId, action: v.action, reason: v.reason } }),
    onSuccess: (_r, v) => {
      toast.success(`${LIFECYCLE_DONE_COPY[v.action]}.`);
      onChanged?.();
    },
    onError: (e: unknown) =>
      toast.error(
        e instanceof Error && e.message.startsWith("invalid_transition")
          ? "This role has already changed. Refresh to see where it is now."
          : "We couldn't update this role. Please try again.",
      ),
  });

  const duplicate = useMutation({
    mutationFn: () => duplicateFn({ data: { positionId } }),
    onSuccess: (r) => {
      toast.success(`Copied into a new draft role: ${r.title}`);
      void navigate({ to: editRoute, params: { id: r.id }, search: { step: undefined } as never });
    },
    onError: () => toast.error("We couldn't copy this role. Please try again."),
  });

  const actions = availableLifecycleActions(status);
  const busy = transition.isPending || duplicate.isPending;

  async function run(action: LifecycleAction) {
    const rule = LIFECYCLE_ACTIONS[action];
    if (rule.destructive) {
      const result = await confirm({
        title: `${LIFECYCLE_MENU_COPY[action]}?`,
        object: title,
        description:
          action === "close"
            ? "The search stops and the job post comes down. You can reopen the role later."
            : "The role moves to Archived and can no longer be changed.",
        impact:
          action === "close"
            ? ["Deep Search Radar stops looking for new people", "The public job post comes down", "Candidates already here stay with the role"]
            : ["Its candidates and history stay on record", "It no longer counts as an open role"],
        tone: "destructive",
        confirmLabel: LIFECYCLE_MENU_COPY[action],
        reason: { label: "Why? (kept in the role's history)", required: action === "archive" },
      });
      if (!result.confirmed) return;
      transition.mutate({ action, reason: result.reason || undefined });
      return;
    }
    transition.mutate({ action });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={disabled || busy}>
            <MoreHorizontal className="mr-1.5 h-4 w-4" />
            Manage
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Role status
          </DropdownMenuLabel>
          {actions.length === 0 ? (
            <DropdownMenuItem disabled>Nothing to change right now</DropdownMenuItem>
          ) : (
            actions.map((a) => (
              <DropdownMenuItem
                key={a}
                onSelect={(e) => {
                  e.preventDefault();
                  void run(a);
                }}
                className={LIFECYCLE_ACTIONS[a].destructive ? "text-destructive" : undefined}
                data-qa-action={`position-${a}`}
              >
                {LIFECYCLE_MENU_COPY[a]}
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              duplicate.mutate();
            }}
            data-qa-action="position-duplicate"
          >
            <Copy className="mr-2 h-4 w-4" />
            Copy into a new draft role
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirmDialog}
    </>
  );
}
