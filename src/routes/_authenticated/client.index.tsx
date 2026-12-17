import { createFileRoute } from "@tanstack/react-router";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { makeWorkspacePending } from "@/components/workspace/pending-states";
import { CurrentOverview } from "@/components/client/overview/current-overview";
import { MissionControlHome } from "@/components/client/mission/mission-control-home";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";

const RoutePending = makeWorkspacePending({ shape: "kpis", kpis: true, width: "7xl" });
export const Route = createFileRoute("/_authenticated/client/")({
  pendingMs: 150,
  pendingComponent: RoutePending,
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.index.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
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
