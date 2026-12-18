// Archive / Delete / Restore controls for the client role editor. Without these
// a freshly created draft had no way out: only "Cancel" was offered.
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  archiveWorkspacePosition,
  deleteWorkspacePosition,
} from "@/lib/client-positions.functions";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { logTechnical, normalizeError } from "@/lib/error-taxonomy";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  ARCHIVE_UNDO_TOAST_MS,
  ROLE_RESTORE_TARGETS,
  SUBMITTED_ROLE_DELETE_EXPLANATION,
  applyRoleStatusChange,
  canDeleteRole,
  isRoleArchived,
  type RoleRestoreTarget,
} from "@/lib/positions/role-archive";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { useRestoreRole } from "@/components/client/use-restore-role";

export function RoleEditorLifecycleActions({
  orgId,
  positionId,
  title,
  status,
  submittedAt,
}: {
  orgId: string;
  positionId: string;
  title: string;
  status: string;
  /** When the role was first submitted: decides where Restore puts it. */
  submittedAt?: string | null;
}) {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const archiveFn = useServerFn(archiveWorkspacePosition);
  const deleteFn = useServerFn(deleteWorkspacePosition);

  // Never "this area isn't part of your workspace access" for these two
  // actions (QA F-28): a sentence we wrote is shown as-is; anything technical
  // becomes one plain line with a reference to quote.
  const fail = (e: unknown, action: "archive" | "delete") => {
    const normalized = normalizeError(e, { tone: "client" });
    logTechnical(e, normalized, { surface: `role-editor-${action}` });
    toast.error(lifecycleFailureMessage(e, action, normalized.correlationId));
  };
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Delete on a role that is no longer a draft: explains why it can only be
  // archived instead of offering a delete the server would refuse.
  const [explainOpen, setExplainOpen] = useState(false);
  const isDraft = canDeleteRole(status);
  const isArchived = isRoleArchived(status);

  // Undo from the toast: the editor has been left by then, so nothing reloads.
  const undo = useRestoreRole({ orgId, positionId });

  const archive = useMutation({
    mutationFn: () => archiveFn({ data: { orgId, positionId } }),
    onSuccess: (res) => {
      setExplainOpen(false);
      // The list, the role page and this editor all read "Archived" from here
      // on; before, cached copies kept "Under review" / "submitted".
      void applyRoleStatusChange(queryClient, { orgId, positionId, status: "archived" });
      const previous = (res as { previousStatus?: string }).previousStatus;
      const canUndo = !!previous && (ROLE_RESTORE_TARGETS as readonly string[]).includes(previous);
      toast.success(`“${title || "Untitled role"}” archived. You'll find it under Archived.`, {
        duration: ARCHIVE_UNDO_TOAST_MS,
        action: canUndo
          ? {
              label: "Undo",
              onClick: () => undo.mutate(previous as RoleRestoreTarget),
            }
          : undefined,
      });
      void navigate({ to: "/client/positions", search: { status: "closed" } as never });
    },
    onError: (e: unknown) => {
      setExplainOpen(false);
      fail(e, "archive");
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteFn({ data: { orgId, positionId } }),
    onSuccess: () => {
      setConfirmOpen(false);
      void applyRoleStatusChange(queryClient, { orgId, positionId, status: null });
      toast.success(`“${title || "Untitled role"}” deleted.`);
      void navigate({ to: "/client/positions", search: { status: "draft" } as never });
    },
    onError: (e: unknown) => {
      setConfirmOpen(false);
      fail(e, "delete");
    },
  });

  const busy = archive.isPending || remove.isPending;

  if (isArchived) {
    // Archived: the way back is here, not only in a toast that has gone.
    return (
      <RestoreRoleButton
        orgId={orgId}
        positionId={positionId}
        title={title}
        submittedAt={submittedAt}
        size="default"
        // The editor's own copy of the role was dropped; reload it so the
        // status line and these buttons show the restored role.
        onRestored={() => void router.invalidate()}
      />
    );
  }

  return (
    <>
      <Button variant="outline" onClick={() => archive.mutate()} disabled={!hydrated || busy}>
        {archive.isPending && !explainOpen ? "Archiving…" : "Archive"}
      </Button>
      <Button
        variant="ghost"
        className="text-destructive hover:text-destructive"
        onClick={() => (isDraft ? setConfirmOpen(true) : setExplainOpen(true))}
        disabled={!hydrated || busy}
      >
        Delete
      </Button>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this draft role?</AlertDialogTitle>
            <AlertDialogDescription>
              “{title || "Untitled role"}” will be removed permanently. This cannot be undone. If
              you'd rather keep a record of it, archive it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Keep the draft</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                remove.mutate();
              }}
              disabled={remove.isPending}
            >
              {remove.isPending ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={explainOpen}
        onOpenChange={(next) => {
          if (!archive.isPending) setExplainOpen(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This role can't be deleted</AlertDialogTitle>
            <AlertDialogDescription>
              {SUBMITTED_ROLE_DELETE_EXPLANATION} Archiving keeps its record, and you can restore it
              later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archive.isPending}>Close</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                archive.mutate();
              }}
              disabled={archive.isPending}
            >
              {archive.isPending ? "Archiving…" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
