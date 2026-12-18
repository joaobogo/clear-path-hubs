// "Delete permanently" for an archived role that was never sent for review:
// the archived cards on the Roles list, the role page and the role editor. An
// archived role that was submitted, went live or holds candidates gets a plain
// "Delete" that only opens an explanation and never calls the server.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { deleteWorkspacePosition } from "@/lib/client-positions.functions";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { logTechnical, normalizeError } from "@/lib/error-taxonomy";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  applyRoleStatusChange,
  removeRoleOptimistically,
  roleDeleteEligibility,
} from "@/lib/positions/role-archive";

export function DeleteRoleButton({
  orgId,
  positionId,
  title,
  status,
  submittedAt,
  approvedAt,
  candidateCount,
  size = "sm",
  className,
  onDeleted,
  trigger = "button",
  confirmOpen: controlledOpen,
  onConfirmOpenChange,
  copy = "archived",
  onCollapse,
  collapseMs = 0,
}: {
  orgId: string;
  positionId: string;
  title?: string | null;
  status: string;
  /** When the role was sent for review; a submitted role is never deleted here. */
  submittedAt?: string | null;
  approvedAt?: string | null;
  /** Candidates on the role, when known; the server checks again. */
  candidateCount?: number | null;
  size?: "sm" | "default";
  className?: string;
  onDeleted?: () => void;
  /**
   * "none": render only the dialogs, opened through confirmOpen (a "…" menu
   * item or a hover icon elsewhere opens it). Default: the button.
   */
  trigger?: "button" | "none";
  confirmOpen?: boolean;
  onConfirmOpenChange?: (open: boolean) => void;
  /** Dialog wording: an archived role, or a draft ("Delete this draft role?"). */
  copy?: "archived" | "draft";
  /**
   * Called as the delete starts, before the role leaves the list: the row
   * plays its collapse for collapseMs, then the role is removed and the
   * server delete runs (Roles rows, switch on). Toast then says "Deleted."
   */
  onCollapse?: () => void;
  collapseMs?: number;
}) {
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const deleteFn = useServerFn(deleteWorkspacePosition);
  const [ownOpen, setOwnOpen] = useState(false);
  const confirmOpen = controlledOpen ?? ownOpen;
  const setConfirmOpen = (next: boolean) => {
    if (controlledOpen === undefined) setOwnOpen(next);
    onConfirmOpenChange?.(next);
  };
  const [explainOpen, setExplainOpen] = useState(false);
  const verdict = roleDeleteEligibility({ status, submittedAt, approvedAt, candidateCount });
  const canDelete = verdict.kind === "delete";
  const name = title || "Untitled role";

  const remove = useMutation({
    mutationFn: () => {
      // Belt and braces: the server refuses too, but a role that is not
      // eligible never even asks it.
      if (!canDelete) throw new Error(verdict.explanation);
      return deleteFn({ data: { orgId, positionId } });
    },
    // Optimistic (QA review 18 Dec, item 15): the eligibility rules were
    // checked above, so the role leaves the list at once and comes back with
    // the reason only if the server refuses.
    onMutate: async () => {
      if (!canDelete) return { rollback: () => {} };
      setConfirmOpen(false);
      if (onCollapse) {
        onCollapse();
        if (collapseMs > 0) await new Promise((r) => setTimeout(r, collapseMs));
      }
      const rollback = removeRoleOptimistically(queryClient, { orgId, positionId });
      if (!onCollapse) toast.loading(`Deleting “${name}”…`, { id: `role-delete-${positionId}` });
      onDeleted?.();
      return { rollback };
    },
    onSuccess: () => {
      toast.success(onCollapse ? "Deleted." : `“${name}” deleted.`, { id: `role-delete-${positionId}` });
      void applyRoleStatusChange(queryClient, { orgId, positionId, status: null });
    },
    onError: (e: unknown, _vars, ctx) => {
      setConfirmOpen(false);
      toast.dismiss(`role-delete-${positionId}`);
      ctx?.rollback();
      const normalized = normalizeError(e, { tone: "client" });
      logTechnical(e, normalized, { surface: "role-delete" });
      toast.error(lifecycleFailureMessage(e, "delete", normalized.correlationId));
    },
  });

  return (
    <>
      {trigger === "none" ? null : (
      <Button
        type="button"
        size={size}
        variant="ghost"
        // Only a delete that will really happen looks destructive; the
        // explanation variant is a quiet button (QA: a red Delete on a role
        // under review).
        className={`${canDelete ? "text-destructive hover:text-destructive" : "text-muted-foreground"}${className ? ` ${className}` : ""}`}
        disabled={!hydrated || remove.isPending}
        aria-label={title ? (canDelete ? `Delete ${title} permanently` : `Delete ${title}`) : undefined}
        data-qa-action={canDelete ? "role-delete" : "role-delete-explain"}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (canDelete) setConfirmOpen(true);
          else setExplainOpen(true);
        }}
      >
        {remove.isPending ? "Deleting…" : canDelete ? "Delete permanently" : "Delete"}
      </Button>
      )}
      <AlertDialog
        open={confirmOpen}
        onOpenChange={(next) => {
          if (!remove.isPending) setConfirmOpen(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {copy === "draft" ? "Delete this draft role?" : "Delete this role permanently?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {copy === "draft"
                ? `“${name}” will be removed permanently. This cannot be undone. If you'd rather keep a record of it, archive it instead.`
                : `“${name}” will be removed for good. This cannot be undone. If you might want it back later, keep it archived instead.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              {copy === "draft" ? "Keep the draft" : "Keep it archived"}
            </AlertDialogCancel>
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
      <AlertDialog open={explainOpen} onOpenChange={setExplainOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This role can't be deleted from here</AlertDialogTitle>
            <AlertDialogDescription>
              {verdict.kind === "delete" ? "" : verdict.explanation}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Link to="/client/conversations">Contact us</Link>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
