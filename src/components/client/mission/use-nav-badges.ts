import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClientPositions } from "@/lib/client-positions.functions";
import { listConversations } from "@/lib/conversations.functions";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { unreadMessagesTotal, waitingOnYouTotal } from "./workspace-pill-model";

/**
 * Live counts for the sidebar (spec 5): Candidates = candidates waiting on
 * you, Messages = unread messages. Both read the queries the Roles and
 * Messages pages already run, under the same keys, so the cache is shared and
 * nothing new is counted. null while loading (the badge shimmers); undefined
 * when a read failed (no badge rather than a wrong one).
 */
export function useClientNavBadges(orgId: string | null | undefined): Record<string, number | null | undefined> {
  const listFn = useServerFn(getClientPositions);
  const convoFn = useServerFn(listConversations);
  const roles = useQuery({
    queryKey: ["client-positions", orgId, "all"],
    queryFn: () => withQueryTimeout(listFn({ data: { orgId: orgId! } })) as unknown as Promise<unknown[]>,
    enabled: !!orgId,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
  const threads = useQuery({
    queryKey: ["conversations", orgId],
    queryFn: () => convoFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    staleTime: 60_000,
  });
  const waiting = roles.isError
    ? undefined
    : waitingOnYouTotal(roles.data as Array<{ kpis?: { waiting_on_you?: number | null } }> | undefined);
  const unread = threads.isError
    ? undefined
    : unreadMessagesTotal((threads.data as { items?: Array<{ unread?: number }> } | undefined)?.items);
  return {
    "/client/candidates": waiting,
    "/client/conversations": unread,
  };
}
