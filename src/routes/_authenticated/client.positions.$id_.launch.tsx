import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { getClientContext } from "@/lib/client-context.functions";
import { getClientExperienceFlag } from "@/lib/client/experience-flag.functions";
import { CLIENT_EXPERIENCE_QUERY_OPTIONS, clientExperienceQueryKey } from "@/hooks/use-client-experience-v2";
import { positionDetailQuery } from "@/lib/client-position-detail-query";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { PositionDetailPending } from "@/components/client/position-detail/pending";
import { QueryErrorCard } from "@/components/client/query-error";
import { LaunchSequence } from "@/components/client/mission/launch-sequence";
import { SecondaryButton } from "@/components/client/mission/buttons";
import { GeneratedBlueprintPanel } from "@/components/positions/generated-blueprint-panel";
import { launchSequenceModel } from "@/lib/client/launch-sequence";
import { blueprintSummary } from "@/lib/blueprint-summary";
import {
  getDemoReplayRole,
  getWorkspaceDemoStatus,
  runDemoLaunch,
} from "@/lib/client/demo-launch.functions";
import { toastError } from "@/lib/toast-error";

/**
 * Screen 4+ · Launch sequence (build spec section 9C), for a signed-in client
 * right after they submit a role, and for the demo workspace on sales calls.
 *
 * Only with the workspace's client experience switch on. With it off (or
 * while it is unknown and then off) this URL is the role page, so nothing
 * changes for a client on today's screens.
 */
export const Route = createFileRoute("/_authenticated/client/positions/$id_/launch")({
  validateSearch: (search: Record<string, unknown>): { org?: string; replay?: "demo" } => ({
    org: typeof search.org === "string" ? search.org : undefined,
    replay: search.replay === "demo" ? "demo" : undefined,
  }),
  head: () => ({
    meta: [{ title: "Launching your search · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.positions.$id_.launch.tsx"),
  component: LaunchPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function LaunchPage() {
  const { id } = Route.useParams();
  const orgSearch = useClientOrgSearch();
  const ctxFn = useServerFn(getClientContext);
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const orgId: string | null = ctxQuery.data?.active?.organization_id ?? null;
  const flagFn = useServerFn(getClientExperienceFlag);
  // Same key and read as the client layout, so this is the cached answer.
  const flag = useQuery({
    queryKey: clientExperienceQueryKey(orgId),
    queryFn: () => flagFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    ...CLIENT_EXPERIENCE_QUERY_OPTIONS,
  });

  if (ctxQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard title="We couldn't load this role" error={ctxQuery.error} onRetry={() => ctxQuery.refetch()} />
      </div>
    );
  }
  if (!orgId || flag.isPending) return <PositionDetailPending />;
  if (flag.data?.v2 !== true) {
    return (
      <Navigate to="/client/positions/$id" params={{ id }} search={orgSearch ? { org: orgSearch } : {}} replace />
    );
  }
  return <LaunchView orgId={orgId} positionId={id} companyName={(ctxQuery.data?.active as Any)?.name ?? null} />;
}

function LaunchView({ orgId, positionId, companyName }: { orgId: string; positionId: string; companyName: string | null }) {
  const { replay } = Route.useSearch();
  const orgSearch = useClientOrgSearch();
  const navigate = useNavigate();
  const [observed, setObserved] = useState<Record<string, string>>({});
  const lastStatus = useRef<string | null>(null);
  const [keepPolling, setKeepPolling] = useState(true);

  // getClientPositionDetail, polled while the page is open and the launch is
  // still moving. React Query pauses the interval while the tab is hidden.
  const detail = useQuery({
    ...positionDetailQuery(orgId, positionId),
    refetchInterval: keepPolling ? 4000 : false,
    refetchIntervalInBackground: false,
  });
  const data = detail.data as Any;
  const position = data?.position ?? null;

  useEffect(() => {
    const onRefresh = () => void detail.refetch();
    window.addEventListener("client:refresh", onRefresh);
    return () => window.removeEventListener("client:refresh", onRefresh);
  }, [detail.refetch]); // eslint-disable-line react-hooks/exhaustive-deps

  // A blueprint_status change this page saw land is a real transition: stamp
  // it with the moment it arrived. The status found on first load is not
  // stamped, because the page did not see when it happened.
  const status: string | null = position?.blueprint_status ?? null;
  useEffect(() => {
    if (status == null) return;
    if (lastStatus.current != null && lastStatus.current !== status) {
      setObserved((o) => (o[status] ? o : { ...o, [status]: new Date().toISOString() }));
    }
    lastStatus.current = status;
  }, [status]);

  const model = useMemo(
    () =>
      position
        ? launchSequenceModel({
            position,
            launch: data?.launch ?? null,
            summary: blueprintSummary(position.blueprint_status, position.blueprint),
            companyName,
            observed,
          })
        : null,
    [position, data?.launch, companyName, observed],
  );

  useEffect(() => {
    if (model) setKeepPolling(model.shouldPoll);
  }, [model?.shouldPoll]); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo mode: only when this workspace is flagged is_demo.
  const demoFn = useServerFn(getWorkspaceDemoStatus);
  const demo = useQuery({
    queryKey: ["client", "demo-status", orgId],
    queryFn: () => demoFn({ data: { orgId } }),
    staleTime: Infinity,
    retry: false,
  });
  const isDemo = demo.data?.isDemo === true;
  const isStaff = demo.data?.isStaff === true;

  const runFn = useServerFn(runDemoLaunch);
  const run = useMutation({
    mutationFn: () => runFn({ data: { orgId } }),
    onSuccess: (res) => {
      toast.success("Demo role created. Deep Search Radar is starting.");
      void navigate({
        to: "/client/positions/$id/launch",
        params: { id: res.id },
        search: orgSearch ? { org: orgSearch } : {},
      });
    },
    onError: (e: unknown) => toastError(e, { fallback: "We couldn't start the demo launch." }),
  });
  const replayFn = useServerFn(getDemoReplayRole);
  const replayRole = useMutation({
    mutationFn: () => replayFn({ data: { orgId, excludeId: positionId } }),
    onSuccess: (res) => {
      if (!res.id) {
        toast.info("No finished demo launch to replay yet. Run one first.");
        return;
      }
      void navigate({
        to: "/client/positions/$id/launch",
        params: { id: res.id },
        search: { ...(orgSearch ? { org: orgSearch } : {}), replay: "demo" },
      });
    },
    onError: (e: unknown) => toastError(e, { fallback: "We couldn't load a finished launch." }),
  });

  if (detail.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard title="We couldn't load this role" error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }
  if (!position || !model) return <PositionDetailPending />;

  const toolbar =
    isDemo && isStaff ? (
      <>
        <SecondaryButton onClick={() => run.mutate()} disabled={run.isPending} data-testid="run-demo-launch">
          {run.isPending ? "Starting…" : "Run demo launch"}
        </SecondaryButton>
        <SecondaryButton onClick={() => replayRole.mutate()} disabled={replayRole.isPending}>
          Replay a finished launch
        </SecondaryButton>
      </>
    ) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <LaunchSequence
        key={`${positionId}:${replay ?? ""}`}
        model={model}
        demoReplay={isDemo && replay === "demo"}
        autoReplay={isDemo && replay === "demo"}
        toolbar={toolbar}
        backTo={{ label: "Continue in the background", to: "/client/positions/$id", params: { id: positionId } }}
      />
      {/* Starts and watches the analysis exactly as the role page does, with
          its retry and edit controls; its step list is hidden (decision 10A). */}
      <GeneratedBlueprintPanel
        position={position}
        audience="client"
        editTo={{ to: "/client/positions/$id/edit", params: { id: positionId } }}
        hideStageList
      />
    </div>
  );
}
