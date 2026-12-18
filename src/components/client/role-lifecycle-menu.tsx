// "…" overflow menu on the role detail header: pause the search, resume it, or
// archive the role. Written in the same voice as the "Not moving forward"
// dialog — say plainly what happens, then let the person decide.

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MoreHorizontal, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { setClientRoleState } from "@/lib/client/role-lifecycle.functions";
import {
  ARCHIVE_UNDO_TOAST_MS,
  applyRoleStatusChange,
  canPauseRole,
} from "@/lib/positions/role-archive";
import { useRestoreRole } from "@/components/client/use-restore-role";

type State = "active" | "paused" | "archived";

const COPY: Record<
  Exclude<State, "active">,
  { title: string; description: string; confirmLabel: string; done: string }
> = {
  paused: {
    title: "Pause this search",
    description:
      "We stop sourcing for this role until you resume it. Candidates already delivered stay in your workspace.",
    confirmLabel: "Pause search",
    done: "Search paused",
  },
  archived: {
    title: "Archive this role",
    description:
      "It moves to Archived and any search for it stops. Candidates already delivered stay in your workspace.",
    confirmLabel: "Archive role",
    done: "Role archived",
  },
};

export function RoleLifecycleMenu({
  orgId,
  positionId,
  positionTitle,
  status,
  disabled,
  onChanged,
}: {
  /** The workspace: lets the caches update at once and Undo restore an archive. */
  orgId?: string;
  positionId: string;
  positionTitle?: string | null;
  status: string;
  disabled?: boolean;
  onChanged?: () => void;
}) {
  const [pending, setPending] = useState<Exclude<State, "active"> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Controlled so the menu closes as soon as an item is picked; with
  // preventDefault on the item it used to stay open behind the dialog and
  // after the archive (QA M1).
  const [menuOpen, setMenuOpen] = useState(false);
  const queryClient = useQueryClient();
  const setState = useServerFn(setClientRoleState);
  // Undo after an archive goes through Restore, which puts the role back to a
  // status the database allows (a draft stays a draft).
  const restore = useRestoreRole({
    orgId: orgId ?? "",
    positionId,
    onRestored: () => onChanged?.(),
  });

  const mutation = useMutation({
    mutationFn: (v: { state: State }) => setState({ data: { positionId, state: v.state } }),
    onSuccess: (result, v) => {
      setPending(null);
      setFailure(null);
      setMenuOpen(false);
      const newStatus = String((result as { status?: string }).status ?? v.state);
      // The badge, the list and the summaries read the new status at once.
      if (orgId) void applyRoleStatusChange(queryClient, { orgId, positionId, status: newStatus });
      else void queryClient.invalidateQueries();
      onChanged?.();

      if (v.state === "active") {
        toast.success("Sourcing resumed for this role");
        return;
      }
      const previous = (result as { previousStatus?: string }).previousStatus;
      toast.success(COPY[v.state as Exclude<State, "active">].done, {
        // Long enough to read and reach Undo (it used to vanish in ~4 s).
        duration: ARCHIVE_UNDO_TOAST_MS,
        action:
          previous && previous !== v.state
            ? {
                label: "Undo",
                onClick: () =>
                  v.state === "archived" && orgId
                    ? restore.mutate(previous)
                    : mutation.mutate({ state: previous as State }),
              }
            : undefined,
      });
    },
    onError: (err: unknown) => {
      // The role stays exactly as it was — the change simply did not happen.
      setFailure(
        err instanceof Error && err.message
          ? "We couldn't change this role. Please try again."
          : "We couldn't change this role. Please try again.",
      );
    },
  });

  const isPaused = status === "paused";
  // Pause only means something while a search is running: a draft, a role in
  // review or an archived role has none (QA L4).
  const canPause = canPauseRole(status);
  const busy = mutation.isPending || restore.isPending;

  return (
    <>
      <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled || busy}
            aria-label="More actions for this role"
            data-qa-action="role-overflow-menu"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {isPaused ? (
            <DropdownMenuItem
              onSelect={() => {
                setMenuOpen(false);
                mutation.mutate({ state: "active" });
              }}
              data-qa-action="role-resume"
            >
              Resume search
            </DropdownMenuItem>
          ) : canPause ? (
            <DropdownMenuItem
              onSelect={() => {
                setMenuOpen(false);
                setFailure(null);
                setPending("paused");
              }}
              data-qa-action="role-pause"
            >
              Pause search
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            disabled={status === "archived"}
            onSelect={() => {
              setMenuOpen(false);
              setFailure(null);
              setPending("archived");
            }}
            data-qa-action="role-archive"
          >
            Archive role
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RoleStateConfirmDialog
        kind={pending}
        positionTitle={positionTitle}
        busy={busy}
        failure={failure}
        onCancel={() => {
          setPending(null);
          setFailure(null);
        }}
        onConfirm={() => pending && mutation.mutate({ state: pending })}
      />
    </>
  );
}

/**
 * The confirmation shown before a role is paused or archived. One dialog for
 * the role page's "…" menu and the role editor's Archive button, so archiving
 * asks the same question in both places (QA M10).
 */
export function RoleStateConfirmDialog({
  kind,
  positionTitle,
  busy,
  failure,
  onCancel,
  onConfirm,
}: {
  /** What is being confirmed; null keeps the dialog closed. */
  kind: "paused" | "archived" | null;
  positionTitle?: string | null;
  busy: boolean;
  failure?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const copy = kind ? COPY[kind] : null;
  return (
    <Dialog
      open={kind !== null}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy?.title}</DialogTitle>
          <DialogDescription>
            {positionTitle ? `${positionTitle}. ` : ""}
            {copy?.description}
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          You can undo this straight away, or bring the role back later from your Roles list.
        </p>

        {failure && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
          >
            <p className="font-medium">Nothing changed — this didn't go through.</p>
            <p className="text-muted-foreground">{failure}</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={onConfirm} data-qa-action="role-lifecycle-confirm">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {failure ? "Try again" : (copy?.confirmLabel ?? "Confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
