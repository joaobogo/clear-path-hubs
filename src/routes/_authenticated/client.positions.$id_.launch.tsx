import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { LaunchBlueprintZone, LaunchShell } from "@/components/client/mission/launch-shell";
import { planChannelsFromBlueprint } from "@/lib/client/launch-orbit";
import { launchSeedFromCache } from "@/lib/client/launch-seed";
import { SecondaryButton } from "@/components/client/mission/buttons";
import { GeneratedBlueprintPanel } from "@/components/positions/generated-blueprint-panel";
import { launchSequenceModel, launchTimingLines, REVIEW_STATUSES } from "@/lib/client/launch-sequence";
import { FIRST_SHORTLIST_BUSINESS_DAYS } from "@/config/offer-facts";
import { Card } from "@/components/client/mission/card";
import { blueprintSummary } from "@/lib/blueprint-summary";
import {
  getDemoReplayRole,
  getWorkspaceDemoStatus,
  runDemoLaunch,
} from "@/lib/client/demo-launch.functions";
import { toastError } from "@/lib/toast-error";
import { confirmRoleBlueprint } from "@/lib/client-positions.functions";
import { isPositionAnalysable } from "@/lib/blueprint-trigger";
import { ConfirmBlueprintCard, awaitingBlueprintConfirm } from "@/components/client/mission/confirm-blueprint-card";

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
    meta: [{ title: "Your new role · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.positions.$id_.launch.tsx"),
  component: LaunchPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** blueprint_status values that mean the analysis is still running. */
const BLUEPRINT_IN_PROGRESS = new Set([
  "queued",
  "not_started",
  "analyzing_jd",
  "researching_company",
  "drafting_blueprint",
]);

function LaunchPage() {
  const { id } = Route.useParams();
  const orgSearch = useClientOrgSearch();
  const ctxFn = useServerFn(getClientContext);
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const orgId: string | null = ctxQuery.data?.active?.organization_id ?? null;
  // What the editor already knew at Deploy (its cached copy of the role), so
  // the header and the shell are on screen at once instead of after a 6 s
  // skeleton (QA 18 Dec round 3: Deploy → Launch took 7.2 s).
  const qc = useQueryClient();
  const [seed] = useState(() => launchSeedFromCache(qc, id));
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
  if (!orgId || flag.isPending) return seed ? <LaunchShell seed={seed} /> : <PositionDetailPending />;
  if (flag.data?.v2 !== true) {
    return (
      <Navigate to="/client/positions/$id" params={{ id }} search={orgSearch ? { org: orgSearch } : {}} replace />
    );
  }
  return (
    <LaunchView
      orgId={orgId}
      positionId={id}
      companyName={(ctxQuery.data?.active as Any)?.name ?? null}
      seed={seed}
    />
  );
}

function LaunchView({
  orgId,
  positionId,
  companyName,
  seed,
}: {
  orgId: string;
  positionId: string;
  companyName: string | null;
  seed: ReturnType<typeof launchSeedFromCache>;
}) {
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
    // Every 4 s while the blueprint is being built (whatever the rest of the
    // launch says), and while the launch is still moving; never cached
    // (getClientPositionDetail sends no-store), so "ready" lands within
    // seconds and the Confirm blueprint action appears right here.
    refetchInterval: (q) => {
      const pos = (q.state.data as Any)?.position;
      const bs = String(pos?.blueprint_status ?? "");
      // A live, paused or closed role is never analysed, whatever its
      // analysis status says, so there is nothing to wait for.
      const analysing = BLUEPRINT_IN_PROGRESS.has(bs) && isPositionAnalysable(pos?.status ?? null);
      return analysing || keepPolling ? 4000 : false;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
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
            planChannels: planChannelsFromBlueprint(position.blueprint),
          })
        : null,
    [position, data?.launch, companyName, observed],
  );

  // QA 18 Dec round 3 (part F): the page opened scrolled to its bottom. It
  // opens at the top, once, and nothing here scrolls it afterwards.
  const openedAtTop = useRef(false);
  useEffect(() => {
    if (openedAtTop.current || !model || typeof window === "undefined") return;
    openedAtTop.current = true;
    window.scrollTo({ top: 0, left: 0 });
  }, [model]);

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
      toast.success("Demo role created.");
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
        toast.info("No finished demo launch to replay yet.");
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

  // The blueprint sign-off, the same call the role page makes.
  const confirmFn = useServerFn(confirmRoleBlueprint);
  const confirm = useMutation({
    mutationFn: () => confirmFn({ data: { orgId, positionId } }),
    onSuccess: () => {
      toast.success("Blueprint confirmed.");
      void detail.refetch();
    },
    onError: (e: unknown) => toastError(e, { fallback: "We couldn't record that. Please try again." }),
  });

  if (detail.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard title="We couldn't load this role" error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }
  // The shell (header, orb, log and blueprint places) while the role loads,
  // in the same layout, so nothing jumps when it lands.
  if (!position || !model) return <LaunchShell seed={seed} companyName={companyName} />;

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

  const needsConfirm = awaitingBlueprintConfirm(position as Any);
  // The calm "what happens next" card (part F): the offer's own shortlist
  // promise, no invented counts.
  const timing = launchTimingLines({
    model,
    briefApproved: !!position.approved_at || String(position.status ?? "") === "active",
    shortlistBusinessDays: FIRST_SHORTLIST_BUSINESS_DAYS,
  });

  const blueprintStatus = String(position.blueprint_status ?? "");
  return (
    // overflow-anchor: none — log lines and the brief arriving below never
    // pull the page down with them. Spec 1: one column, 880px at most.
    <div className="mx-auto w-full max-w-[880px] space-y-6 px-4 py-6 sm:px-6 sm:py-8" style={{ overflowAnchor: "none" }}>
      <LaunchSequence
        hideAction={needsConfirm}
        key={`${positionId}:${replay ?? ""}`}
        model={model}
        demoReplay={isDemo && replay === "demo"}
        autoReplay={isDemo && replay === "demo"}
        toolbar={toolbar}
        backTo={{ label: "Continue in the background", to: "/client/positions/$id", params: { id: positionId } }}
        dashboardLink
        beforeStage={
          needsConfirm ? (
            <ConfirmBlueprintCard
              onConfirm={() => confirm.mutate()}
              confirming={confirm.isPending}
              reviewHref="#role-blueprint"
            />
          ) : null
        }
        aside={
          timing ? (
            <Card className="h-full p-4" aria-label="What happens next" data-testid="launch-timing-card">
              <p className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
                {timing[0]}
              </p>
              {timing.slice(1).map((line) => (
                <p key={line} className="mt-1 text-sm" style={{ color: "var(--mc-text-2)" }}>
                  {line}
                </p>
              ))}
            </Card>
          ) : null
        }
      />
      {/* Spec 1: a fixed-height place for the blueprint while it is drafted,
          so the page does not grow 1081 → 3353px when it lands; it fades in
          and long sections stay folded. The panel below still starts and
          watches the analysis exactly as the role page does, with its retry
          and edit controls; its step list is hidden (decision 10A). */}
      <LaunchBlueprintZone
        drafting={BLUEPRINT_IN_PROGRESS.has(blueprintStatus)}
        ready={blueprintStatus === "ready"}
      >
        <div id="role-blueprint" className="scroll-mt-24">
          <GeneratedBlueprintPanel
            position={position}
            audience="client"
            editTo={{ to: "/client/positions/$id/edit", params: { id: positionId } }}
            onConfirm={() => confirm.mutate()}
            confirming={confirm.isPending}
            hideStageList
            // QA 18 Dec round 2 (item 13): a role under review shows one
            // headline above; the panel appears once the brief is ready.
            // While it is drafted the placeholder above holds its place.
            onlyWhenReady={
              BLUEPRINT_IN_PROGRESS.has(blueprintStatus) || REVIEW_STATUSES.has(String(position.status ?? ""))
            }
          />
        </div>
      </LaunchBlueprintZone>
    </div>
  );
}
