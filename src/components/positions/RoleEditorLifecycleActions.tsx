// Archive / Delete / Restore controls for the client role editor. Without these
// a freshly created draft had no way out: only "Cancel" was offered.
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  applyRoleStatusChange,
  removeRoleOptimistically,
  isRoleArchived,
  roleDeleteEligibility,
} from "@/lib/positions/role-archive";
import { RestoreRoleButton } from "@/components/client/restore-role-button";
import { DeleteRoleButton } from "@/components/client/delete-role-button";
import { RoleStateConfirmDialog } from "@/components/client/role-lifecycle-menu";
import { useRestoreRole } from "@/components/client/use-restore-role";

export function RoleEditorLifecycleActions({
  orgId,
  positionId,
  title,
  status,
  submittedAt,
  approvedAt,
  disabled,
  onLeaving,
  menu = false,
}: {
  orgId: string;
  positionId: string;
  title: string;
  status: string;
  /** When the role was sent for review: a submitted role can only be archived. */
  submittedAt?: string | null;
  /** When the role was first approved (went live): decides Delete on an archived role. */
  approvedAt?: string | null;
  /** True while the editor is saving or submitting. */
  disabled?: boolean;
  /** Called just before an archive or delete leaves the editor on purpose. */
  onLeaving?: () => void;
  /**
   * Archive and Delete behind a "…" menu instead of two buttons ahead of the
   * editor's own actions (client experience switch; test report 18 Dec).
   * Same handlers, same confirm dialogs.
   */
  menu?: boolean;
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
  // Archive asks first, with the same dialog as the role page (QA M10).
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  // Delete on a role that is no longer a draft: explains why it can only be
  // archived instead of offering a delete the server would refuse.
  const [explainOpen, setExplainOpen] = useState(false);
  const deleteVerdict = roleDeleteEligibility({ status, submittedAt, approvedAt });
  const canDelete = deleteVerdict.kind === "delete";
  const isArchived = isRoleArchived(status);

  // Undo from the toast: the editor has been left by then, so nothing reloads.
  const undo = useRestoreRole({ orgId, positionId });

  const archive = useMutation({
    mutationFn: () => archiveFn({ data: { orgId, positionId } }),
    onSuccess: (res) => {
      setExplainOpen(false);
      setArchiveConfirmOpen(false);
      // The list, the role page and this editor all read "Archived" from here
      // on; before, cached copies kept "Under review" / "submitted".
      void applyRoleStatusChange(queryClient, { orgId, positionId, status: "archived" });
      const previous = (res as { previousStatus?: string }).previousStatus;
      const canUndo = !!previous && previous !== "archived";
      toast.success(`“${title || "Untitled role"}” archived. You'll find it under Archived.`, {
        duration: ARCHIVE_UNDO_TOAST_MS,
        action: canUndo
          ? {
              label: "Undo",
              // The server checks the previous status against the role's own
              // record, so Undo never asks for a move the database refuses.
              onClick: () => undo.mutate(previous),
            }
          : undefined,
      });
      onLeaving?.();
      void navigate({ to: "/client/positions", search: { status: "closed" } as never });
    },
    onError: (e: unknown) => {
      setExplainOpen(false);
      setArchiveConfirmOpen(false);
      fail(e, "archive");
    },
  });

  // Delete is optimistic (QA review 18 Dec, item 15: about 15 s on
  // "Deleting…"). The eligibility rules are checked here first, so a refusal
  // is rare: the role leaves the list and the editor is left at once, and the
  // list is put back with the reason if the server says no.
  const remove = useMutation({
    mutationFn: () => {
      // Never ask the server to delete a role the rules say can't be deleted.
      if (!canDelete) throw new Error(deleteVerdict.explanation);
      return deleteFn({ data: { orgId, positionId } });
    },
    onMutate: () => {
      if (!canDelete) return { rollback: () => {} };
      setConfirmOpen(false);
      const rollback = removeRoleOptimistically(queryClient, { orgId, positionId });
      toast.loading(`Deleting “${title || "Untitled role"}”…`, { id: `role-delete-${positionId}` });
      onLeaving?.();
      void navigate({ to: "/client/positions", search: { status: "draft" } as never });
      return { rollback };
    },
    onSuccess: () => {
      toast.success(`“${title || "Untitled role"}” deleted.`, { id: `role-delete-${positionId}` });
      void applyRoleStatusChange(queryClient, { orgId, positionId, status: null });
    },
    onError: (e: unknown, _vars, ctx) => {
      setConfirmOpen(false);
      toast.dismiss(`role-delete-${positionId}`);
      ctx?.rollback();
      fail(e, "delete");
    },
  });

  const busy = archive.isPending || remove.isPending || !!disabled;

  if (isArchived) {
    // Archived: the way back is here, not only in a toast that has gone, and
    // an archived role that never went live can be deleted for good.
    return (
      <>
        <RestoreRoleButton
          orgId={orgId}
          positionId={positionId}
          title={title}
          size="default"
          // The editor's own copy of the role was dropped; reload it so the
          // status line and these buttons show the restored role.
          onRestored={() => void router.invalidate()}
        />
        <DeleteRoleButton
          orgId={orgId}
          positionId={positionId}
          title={title}
          status={status}
          submittedAt={submittedAt ?? null}
          approvedAt={approvedAt ?? null}
          size="default"
          onDeleted={() => {
            onLeaving?.();
            void navigate({ to: "/client/positions", search: { status: "closed" } as never });
          }}
        />
      </>
    );
  }

  const askDelete = () => (canDelete ? setConfirmOpen(true) : setExplainOpen(true));

  return (
    <>
      {menu ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              disabled={!hydrated || busy}
              aria-label="More actions for this role"
              data-qa-action="role-editor-overflow-menu"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          {/* Opens down and to the left of "…", which sits at the right of
              the header, and keeps 16px from any edge: it overlapped the
              sidebar by 27px (QA round 3, item 6). */}
          <DropdownMenuContent align="end" side="bottom" sideOffset={6} collisionPadding={16} className="w-52">
            <DropdownMenuItem onSelect={() => setArchiveConfirmOpen(true)} data-qa-action="role-archive">
              {archive.isPending && !explainOpen ? "Archiving…" : "Archive role"}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={askDelete}
              className={canDelete ? "text-destructive focus:text-destructive" : undefined}
              data-qa-action={canDelete ? "role-delete" : "role-delete-explain"}
            >
              {canDelete ? "Delete draft" : "Delete"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <>
          <Button
            variant="outline"
            onClick={() => setArchiveConfirmOpen(true)}
            disabled={!hydrated || busy}
          >
            {archive.isPending && !explainOpen ? "Archiving…" : "Archive"}
          </Button>
          <Button
            variant="ghost"
            // Red only when Delete really deletes; on a role sent for review it
            // just explains, so it must not look destructive.
            className={canDelete ? "text-destructive hover:text-destructive" : "text-muted-foreground"}
            data-qa-action={canDelete ? "role-delete" : "role-delete-explain"}
            onClick={askDelete}
            disabled={!hydrated || busy}
          >
            Delete
          </Button>
        </>
      )}
      <RoleStateConfirmDialog
        kind={archiveConfirmOpen ? "archived" : null}
        positionTitle={title || "Untitled role"}
        busy={archive.isPending}
        onCancel={() => setArchiveConfirmOpen(false)}
        onConfirm={() => archive.mutate()}
      />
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
              className={buttonVariants({ variant: "destructive" })}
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
              {deleteVerdict.kind === "delete" ? "" : deleteVerdict.explanation} Archiving keeps its
              record, and you can restore it later.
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
