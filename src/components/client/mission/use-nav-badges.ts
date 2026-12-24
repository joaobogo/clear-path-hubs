import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClientPositions } from "@/lib/client-positions.functions";
import { listConversations } from "@/lib/conversations.functions";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { unreadMessagesTotal } from "./workspace-pill-model";
import { sumWaiting, type WaitingCounts } from "@/lib/kpis/waiting-on-you";

/**
 * Live counts for the sidebar (spec 5): Candidates = candidates to review (the
 * "Awaiting your review" list on the Candidates page; interview feedback is
 * not in that list, so it is not in this badge), Messages = unread messages. Both read the queries the Roles and
 * Messages pages already run, under the same keys, so the cache is shared and
 * nothing new is counted. null while loading (the badge shimmers); undefined
 * when a read failed (no badge rather than a wrong one).
 */
export function useClientNavBadges(orgId: string | null | undefined): Record<string, number | null | undefined> {
  const waiting = useClientWaitingCounts(orgId);
  const convoFn = useServerFn(listConversations);
  const threads = useQuery({
    queryKey: ["conversations", orgId],
    queryFn: () => convoFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    staleTime: 60_000,
  });
  const unread = threads.isError
    ? undefined
    : unreadMessagesTotal((threads.data as { items?: Array<{ unread?: number }> } | undefined)?.items);
  return {
    "/client/candidates": waiting === undefined ? undefined : waiting === null ? null : waiting.to_review,
    "/client/conversations": unread,
  };
}

/**
 * What is waiting on the client across the workspace (to review, feedback,
 * total), summed from the Roles list read (same query key, shared cache). null
 * while loading, undefined when the read failed.
 */
export function useClientWaitingCounts(orgId: string | null | undefined): WaitingCounts | null | undefined {
  const listFn = useServerFn(getClientPositions);
  const roles = useQuery({
    queryKey: ["client-positions", orgId, "all"],
    queryFn: () => withQueryTimeout(listFn({ data: { orgId: orgId! } })) as unknown as Promise<unknown[]>,
    enabled: !!orgId,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
  if (roles.isError) return undefined;
  return sumWaiting(roles.data as Array<{ kpis?: Record<string, number | null> }> | undefined);
}
