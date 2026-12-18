// Restore an archived role. Shared by the archive Undo toast and the Restore
// buttons so both say and do the same thing.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { restoreWorkspacePosition } from "@/lib/client-positions.functions";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { logTechnical, normalizeError } from "@/lib/error-taxonomy";
import { applyRoleStatusChange, roleRestoredMessage } from "@/lib/positions/role-archive";

/**
 * Put an archived role back with restoreWorkspacePosition, then bring every
 * cache that shows its status in line. The server decides where the role goes
 * from its own record (restoreTargetStatus); the caller may pass the status it
 * had before the archive (Undo knows it), which wins when the rule allows it.
 */
export function useRestoreRole({
  orgId,
  positionId,
  onRestored,
}: {
  orgId: string;
  positionId: string;
  onRestored?: (status: string) => void;
}) {
  const queryClient = useQueryClient();
  const restoreFn = useServerFn(restoreWorkspacePosition);
  return useMutation({
    mutationFn: async (previousStatus?: string | null) => {
      const res = await restoreFn({
        data: { orgId, positionId, previousStatus: previousStatus ?? null },
      });
      return { status: String((res as { status?: string }).status ?? "") };
    },
    onSuccess: ({ status }) => {
      toast.success(roleRestoredMessage(status));
      void applyRoleStatusChange(queryClient, { orgId, positionId, status });
      onRestored?.(status);
    },
    onError: (e: unknown) => {
      const normalized = normalizeError(e, { tone: "client" });
      logTechnical(e, normalized, { surface: "role-restore" });
      toast.error(lifecycleFailureMessage(e, "restore", normalized.correlationId));
    },
  });
}
