/**
 * Round 3 speed pass: start a client screen's main read as early as possible.
 *
 * Route loaders run when a sidebar link is hovered or focused (the links use
 * preload="intent") and again on navigation, before the page mounts. These
 * helpers let a loader
 *  - learn the workspace id without waiting for a fresh context read when one
 *    is already cached or was remembered from the last visit (warm-start.ts),
 *  - start the screen's read in the background, under the exact key and with
 *    the exact call the page itself uses, so the page finds it in flight or
 *    done. Nothing is awaited: a loader never holds the page back, and the
 *    Overview's first-build animation still runs when there is nothing cached.
 */
import type { QueryClient } from "@tanstack/react-query";
import { getClientContext } from "@/lib/client-context.functions";
import { readWarm, warmKeys } from "@/lib/client/warm-start";
import { seedClientExperienceFromContext } from "@/hooks/use-client-experience-v2";

type Ctx = { active?: { organization_id?: string } | null } | null | undefined;

const orgOf = (ctx: Ctx): string | undefined => ctx?.active?.organization_id ?? undefined;

/**
 * The active workspace id for a loader. Cached context first, then last
 * visit's remembered context (put in the cache marked out of date, exactly as
 * the client layout does, so it is re-read), then a real read.
 */
export async function loaderClientOrgId(
  qc: QueryClient,
  org: string | null | undefined,
): Promise<string | undefined> {
  const key = ["client-context", org ?? null] as const;
  const cached = qc.getQueryData<Ctx>(key);
  if (orgOf(cached)) return orgOf(cached);
  const warm = readWarm<Ctx>(warmKeys.context(org ?? null))?.data;
  if (orgOf(warm)) {
    if (cached === undefined) qc.setQueryData(key, warm, { updatedAt: 0 });
    return orgOf(warm);
  }
  const ctx = await qc.ensureQueryData({
    queryKey: key,
    queryFn: async () => {
      const res = await getClientContext({ data: org ? { orgId: org } : {} });
      // The look rides with the context (wave 5 cold load); seed it here too,
      // since this read can be the one the layout's query joins.
      seedClientExperienceFromContext(qc, res);
      return res;
    },
  });
  return orgOf(ctx as Ctx);
}

/**
 * Start `queryFn` under `queryKey` unless a fresh answer is already cached.
 * Never awaited, never throws: the page's own query shows any error.
 */
export function prefetchInBackground(
  qc: QueryClient,
  queryKey: readonly unknown[],
  queryFn: () => Promise<unknown>,
): void {
  void qc.prefetchQuery({ queryKey, queryFn }).catch(() => undefined);
}

/**
 * Loader body for a client screen whose main read needs only the workspace
 * id: resolve the id (see loaderClientOrgId), then start the read. Resolves
 * as soon as the read has been started.
 */
export async function prefetchClientScreen(
  qc: QueryClient,
  org: string | null | undefined,
  reads: (orgId: string) => Array<{ queryKey: readonly unknown[]; queryFn: () => Promise<unknown> }>,
): Promise<void> {
  try {
    const orgId = await loaderClientOrgId(qc, org);
    if (!orgId) return;
    for (const r of reads(orgId)) prefetchInBackground(qc, r.queryKey, r.queryFn);
  } catch {
    // The page's own queries retry and show the reason.
  }
}
