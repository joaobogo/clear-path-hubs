import { createContext, useContext } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClientExperienceBoot, getClientExperienceFlag } from "@/lib/client/experience-flag.functions";
import { getWarmUser, readWarm, warmKeys, writeWarm } from "@/lib/client/warm-start";

/** React Query key for the workspace's client experience switch. */
export const clientExperienceQueryKey = (orgId: string | null) =>
  ["client", "experience", orgId] as const;

/** One freshness rule for every read of the switch (layout, launch, reveal). */
export const CLIENT_EXPERIENCE_QUERY_OPTIONS = {
  staleTime: 60_000,
  refetchOnWindowFocus: true,
  retry: 1,
} as const;

/**
 * Layout-level read of the switch. The client layout calls this once for the
 * active workspace and provides the answer to every page below it, so pages do
 * not each fetch it. Anything other than a confirmed `true` is off: while it
 * loads, on error, and with no workspace, the client sees today's screens.
 *
 * Freshness: the answer is re-checked after a minute and whenever the tab
 * regains focus, and one failed read is retried. It used to be kept forever
 * (staleTime: Infinity, no retry), so an "off" read once, for example in the
 * seconds after the column was added, stayed "off" in that tab for good.
 */
export function useClientExperienceV2Query(orgId: string | null): boolean {
  return useClientExperienceV2QueryState(orgId).v2;
}

/** The switch's answer, and whether it is still unknown. */
export type ClientExperienceState = { v2: boolean; loading: boolean };

/**
 * `loading` is true only while the first read for a workspace is in flight
 * and no last-known answer was kept on this device (warm-start.ts). Pages that
 * look different with the switch on show a skeleton then, instead of opening
 * in the old look and swapping a moment later (F-16). With a warm answer, an
 * error, or no workspace it is false and `v2` is as for the boolean read.
 */
export function experienceStateFrom(q: {
  enabled: boolean;
  data: { v2: boolean } | undefined;
  isPending: boolean;
}): ClientExperienceState {
  return {
    v2: q.data?.v2 === true,
    loading: q.enabled && q.data === undefined && q.isPending,
  };
}

export function useClientExperienceV2QueryState(orgId: string | null): ClientExperienceState {
  const read = useServerFn(getClientExperienceFlag);
  const q = useQuery({
    queryKey: clientExperienceQueryKey(orgId),
    queryFn: async () => {
      const res = await read({ data: { orgId: orgId! } });
      // Remember the answer for this workspace so the next full load opens in
      // the right look instead of flashing the other one (warm-start.ts).
      if (orgId) writeWarm(warmKeys.experience(orgId), getWarmUser(), res);
      return res;
    },
    enabled: !!orgId,
    // Last known answer while the fresh one loads; always re-checked.
    initialData: () =>
      orgId ? (readWarm<{ v2: boolean }>(warmKeys.experience(orgId))?.data ?? undefined) : undefined,
    initialDataUpdatedAt: 0,
    ...CLIENT_EXPERIENCE_QUERY_OPTIONS,
  });
  return experienceStateFrom({ enabled: !!orgId, data: q.data, isPending: q.isPending });
}

/**
 * Puts a boot answer ({orgId, v2}) into the switch's cache for that workspace,
 * unless a read for it already answered. Remembered like any other answer.
 */
export function seedClientExperience(
  qc: QueryClient,
  answer: { orgId: string | null; v2: boolean } | null | undefined,
): boolean {
  if (!answer?.orgId) return false;
  const key = clientExperienceQueryKey(answer.orgId);
  if (qc.getQueryData(key) !== undefined) return false;
  qc.setQueryData(key, { v2: answer.v2 === true });
  writeWarm(warmKeys.experience(answer.orgId), getWarmUser(), { v2: answer.v2 === true });
  return true;
}

/**
 * Wave 5 cold load: the workspace context carries the switch for its active
 * workspace (`active.experience_v2`, read with the same access as the switch
 * read itself), so whoever fetches the context seeds the switch's cache and
 * the layout paints without a second request. Unknown (null) seeds nothing.
 */
export function seedClientExperienceFromContext(
  qc: QueryClient,
  ctx: { active?: { organization_id?: string; experience_v2?: boolean | null } | null } | null | undefined,
): boolean {
  const orgId = ctx?.active?.organization_id;
  const v2 = ctx?.active?.experience_v2;
  if (!orgId || typeof v2 !== "boolean") return false;
  return seedClientExperience(qc, { orgId, v2 });
}

/**
 * Cold load (nothing remembered on this device): ask for the switch beside
 * the workspace context instead of after it (getClientExperienceBoot), so the
 * workspace paints one round trip sooner. `enabled` is decided once by the
 * layout: only when it has no remembered workspace.
 */
export function useClientExperienceBoot(orgSearch: string | null, enabled: boolean): void {
  const qc = useQueryClient();
  const read = useServerFn(getClientExperienceBoot);
  useQuery({
    queryKey: ["client", "experience-boot", orgSearch] as const,
    queryFn: async () => {
      const res = await read({ data: orgSearch ? { orgId: orgSearch } : {} });
      seedClientExperience(qc, res);
      return res;
    },
    enabled,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export const ClientExperienceContext = createContext<boolean>(false);
/** True while the client layout is still waiting for the switch's first answer. */
export const ClientExperienceLoadingContext = createContext<boolean>(false);

/** True only inside a workspace whose switch staff turned on. */
export function useClientExperienceV2(): boolean {
  return useContext(ClientExperienceContext);
}

/** Loading-aware read: show a skeleton while `loading`, not the old screen. */
export function useClientExperienceV2State(): ClientExperienceState {
  return { v2: useContext(ClientExperienceContext), loading: useContext(ClientExperienceLoadingContext) };
}
