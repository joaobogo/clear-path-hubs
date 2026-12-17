import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClientExperienceFlag } from "@/lib/client/experience-flag.functions";

/** React Query key for the workspace's client experience switch. */
export const clientExperienceQueryKey = (orgId: string | null) =>
  ["client", "experience", orgId] as const;

/**
 * Layout-level read of the switch. The client layout calls this once for the
 * active workspace and provides the answer to every page below it, so pages do
 * not each fetch it. Anything other than a confirmed `true` is off: while it
 * loads, on error, and with no workspace, the client sees today's screens.
 * Turning the switch on or off takes effect on the next page load (staleTime),
 * which is all the spec asks for.
 */
export function useClientExperienceV2Query(orgId: string | null): boolean {
  const read = useServerFn(getClientExperienceFlag);
  const q = useQuery({
    queryKey: clientExperienceQueryKey(orgId),
    queryFn: () => read({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    staleTime: Infinity,
    retry: false,
  });
  return q.data?.v2 === true;
}

export const ClientExperienceContext = createContext<boolean>(false);

/** True only inside a workspace whose switch staff turned on. */
export function useClientExperienceV2(): boolean {
  return useContext(ClientExperienceContext);
}
