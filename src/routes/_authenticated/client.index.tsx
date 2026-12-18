import { createFileRoute } from "@tanstack/react-router";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { makeWorkspacePending } from "@/components/workspace/pending-states";
import { CurrentOverview } from "@/components/client/overview/current-overview";
import { MissionControlHome } from "@/components/client/mission/mission-control-home";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { prefetchClientScreen } from "@/lib/client/route-prefetch";
import { loadClientOverview } from "@/lib/client-overview.functions";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { cachedAllCandidates } from "@/lib/client/shared-query-cache";
import { withQueryTimeout } from "@/lib/client/query-timeout";

const RoutePending = makeWorkspacePending({ shape: "kpis", kpis: true, width: "7xl" });
export const Route = createFileRoute("/_authenticated/client/")({
  pendingMs: 150,
  pendingComponent: RoutePending,
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.index.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  // Round 3 speed pass: hovering "Overview" in the sidebar (or arriving here)
  // starts the Overview read under the key useOverviewData reads. Not awaited:
  // the page never waits on the loader, so the first-build animation runs as
  // before when nothing is cached, and cached data shows at once.
  loader: ({ context, location }) => {
    const org = (location.search as { org?: string } | undefined)?.org ?? null;
    void prefetchClientScreen(context.queryClient, org, (orgId) => [
      {
        queryKey: ["client-overview", orgId],
        queryFn: () => withQueryTimeout(loadClientOverview({ data: { orgId } })),
      },
      // Best score per role and the "Candidates" build step read every
      // candidate; skipped when the Candidates page already read them (the
      // Overview then opens with that answer, shared-query-cache.ts).
      ...(cachedAllCandidates(context.queryClient, orgId)
        ? []
        : [
            {
              queryKey: ["client-candidates", orgId, "overview-best"],
              queryFn: () => withQueryTimeout(getClientCandidates({ data: { orgId } })),
            },
          ]),
    ]);
  },
  head: () => ({
    meta: [{ title: "Overview · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  component: OverviewPage,
});

/**
 * With the workspace's client experience switch off (every real client until
 * John turns it on), this is today's Overview, unchanged. With it on, the
 * mission control home. Both read useOverviewData.
 */
function OverviewPage() {
  const v2 = useClientExperienceV2();
  return v2 ? <MissionControlHome /> : <CurrentOverview />;
}
