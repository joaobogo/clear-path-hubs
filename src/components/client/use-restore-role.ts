// Restore an archived role. Shared by the archive Undo toast and the Restore
// buttons so both say and do the same thing.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { restoreWorkspacePosition } from "@/lib/client-positions.functions";
import { lifecycleFailureMessage } from "@/lib/positions/lifecycle-failure";
import { logTechnical, normalizeError } from "@/lib/error-taxonomy";
import {
  applyRoleStatusChange,
  roleRestoredMessage,
  type RoleRestoreTarget,
} from "@/lib/positions/role-archive";

/**
 * Put an archived role back with restoreWorkspacePosition, then bring every
 * cache that shows its status in line.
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
    mutationFn: async (toStatus: RoleRestoreTarget) => {
      const res = await restoreFn({ data: { orgId, positionId, toStatus } });
      return { toStatus, status: String((res as { status?: string }).status ?? toStatus) };
    },
    onSuccess: ({ toStatus, status }) => {
      toast.success(roleRestoredMessage(toStatus));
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
