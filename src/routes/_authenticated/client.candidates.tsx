import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RoutePendingSkeleton } from "@/components/workspace/route-pending";
import { CandidatesRoutePending } from "@/components/client/mission/radar-loading";

export const Route = createFileRoute("/_authenticated/client/candidates")({
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.candidates.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  // QA 18 Dec round 2 (item 14): on the way to a candidate this layout can be
  // the pending match (its code loads first), and the router's grey default
  // showed instead of the radar. Switch on: the radar line; off: unchanged.
  pendingComponent: () => (
    <CandidatesRoutePending>
      <RoutePendingSkeleton />
    </CandidatesRoutePending>
  ),
  component: () => <Outlet />,
});
