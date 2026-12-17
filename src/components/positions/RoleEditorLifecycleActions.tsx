// Archive / Delete controls for the client role editor. Without these a freshly
// created draft had no way out: only "Cancel" was offered.
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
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
  restoreWorkspacePosition,
} from "@/lib/client-positions.functions";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { logTechnical, normalizeError } from "@/lib/error-taxonomy";
import { useHydrated } from "@/hooks/use-hydrated";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";

export function RoleEditorLifecycleActions({
  orgId,
  positionId,
  title,
  status,
}: {
  orgId: string;
  positionId: string;
  title: string;
  status: string;
}) {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const archiveFn = useServerFn(archiveWorkspacePosition);
  const deleteFn = useServerFn(deleteWorkspacePosition);
  const restoreFn = useServerFn(restoreWorkspacePosition);

  // Never "this area isn't part of your workspace access" for these two
  // actions (QA F-28): a sentence we wrote is shown as-is; anything technical
  // becomes one plain line with a reference to quote.
  const fail = (e: unknown, action: "archive" | "delete") => {
    const normalized = normalizeError(e, { tone: "client" });
    logTechnical(e, normalized, { surface: `role-editor-${action}` });
    toast.error(lifecycleFailureMessage(e, action, normalized.correlationId));
  };
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isDraft = status === "draft";

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: kpiCacheKeys.client.positions(orgId) });
    void queryClient.invalidateQueries({ queryKey: kpiCacheKeys.client.position(positionId) });
    void queryClient.invalidateQueries({ queryKey: kpiCacheKeys.client.overview(orgId) });
  };

  const archive = useMutation({
    mutationFn: () => archiveFn({ data: { orgId, positionId } }),
    onSuccess: (res) => {
      invalidate();
      const previous = (res as { previousStatus?: string }).previousStatus;
      const canUndo = !!previous && ["draft", "submitted", "needs_clarification"].includes(previous);
      toast.success(`“${title || "Untitled role"}” archived. You'll find it under Closed.`, {
        action: canUndo
          ? {
              label: "Undo",
              onClick: () => {
                void restoreFn({
                  data: { orgId, positionId, toStatus: previous as "draft" | "submitted" | "needs_clarification" },
                })
                  .then(() => {
                    invalidate();
                    toast.success("Role restored.");
                  })
                  .catch((e: unknown) => fail(e, "archive"));
              },
            }
          : undefined,
      });
      void navigate({ to: "/client/positions", search: { status: "closed" } as never });
    },
    onError: (e: unknown) => fail(e, "archive"),
  });

  const remove = useMutation({
    mutationFn: () => deleteFn({ data: { orgId, positionId } }),
    onSuccess: () => {
      invalidate();
      setConfirmOpen(false);
      toast.success(`“${title || "Untitled role"}” deleted.`);
      void navigate({ to: "/client/positions", search: { status: "draft" } as never });
    },
    onError: (e: unknown) => {
      setConfirmOpen(false);
      fail(e, "delete");
    },
  });

  const busy = archive.isPending || remove.isPending;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => archive.mutate()}
        disabled={!hydrated || busy || status === "archived"}
      >
        {archive.isPending ? "Archiving…" : "Archive"}
      </Button>
      {isDraft && (
        <Button
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
          disabled={!hydrated || busy}
        >
          Delete
        </Button>
      )}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this draft role?</AlertDialogTitle>
            <AlertDialogDescription>
              “{title || "Untitled role"}” will be removed permanently. This cannot be
              undone. If you'd rather keep a record of it, archive it instead.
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
    </>
  );
}
