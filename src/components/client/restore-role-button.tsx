// "Restore" for an archived role: the role editor, the role page and the
// archived cards on the Roles list. Before this the Undo toast after an archive
// (a few seconds) was the only way back. Where the role goes is decided on the
// server from its own record (restoreTargetStatus).
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import { useRestoreRole } from "@/components/client/use-restore-role";

export function RestoreRoleButton({
  orgId,
  positionId,
  title,
  previousStatus,
  size = "sm",
  variant = "outline",
  className,
  onRestored,
}: {
  orgId: string;
  positionId: string;
  title?: string | null;
  /** The status before the archive, when known: used if the rules allow it. */
  previousStatus?: string | null;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "secondary";
  className?: string;
  onRestored?: (status: string) => void;
}) {
  const hydrated = useHydrated();
  const restore = useRestoreRole({ orgId, positionId, onRestored });
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      disabled={!hydrated || restore.isPending}
      aria-label={title ? `Restore ${title}` : undefined}
      data-qa-action="role-restore"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        restore.mutate(previousStatus ?? null);
      }}
    >
      {restore.isPending ? "Restoring…" : "Restore"}
    </Button>
  );
}
