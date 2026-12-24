import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import { getClientContext } from "@/lib/client-context.functions";

import { confirmRoleBlueprint } from "@/lib/client-positions.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { useSupportView } from "@/lib/support-view";
import { AlertCircle, ChevronDown } from "lucide-react";
import { RoleMessagesPanel } from "@/components/client/role-messages-panel";

import { InfoRequestList } from "@/components/client/info-requests";
import { RoleClosureRecord } from "@/components/client/close-role-dialog";
import { RoleRecapPanel } from "@/components/client/role-recap";
import { useRouteRealtime } from "@/hooks/use-route-realtime";

import { PositionDetailPending } from "@/components/client/position-detail/pending";
import { QueryErrorCard } from "@/components/client/query-error";
import { ViewerReadOnlyNotice } from "@/components/client/states";
import { PositionHeader } from "@/components/client/position-detail/header";
import { PositionHandoffView } from "@/components/client/position-detail/handoff-view";
import { RoleStatusSection } from "@/components/client/position-detail/role-status-section";
import { RoleCandidates } from "@/components/client/position-detail/role-candidates";
import { PoolMatchesLine } from "@/components/client/position-detail/pool-matches-line";
import { GeneratedBlueprintPanel } from "@/components/positions/generated-blueprint-panel";
import { RoleBlueprint } from "@/components/product/role-blueprint";
import { RoleStoryPanel } from "@/components/client/position-detail/role-story";
import { NOT_FOUND_CRUMB, useDetailCrumb } from "@/lib/workspace/crumb-label";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { positionDetailQuery } from "@/lib/client-position-detail-query";
import type { PipelineActionTarget } from "@/lib/client-pipeline-language";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarScan } from "@/components/client/mission/radar-scan";
import { MissionLaunchPanel } from "@/components/client/mission/launch-panel";
import { SearchIntensityLine } from "@/components/client/mission/search-intensity-line";
import { isPreparingOnRolePage, radarScanModel } from "@/lib/client/radar-scan";
import { missionLaunchModel } from "@/lib/client/mission-launch";
import { blueprintSummary } from "@/lib/blueprint-summary";
import { ConfirmBlueprintCard, awaitingBlueprintConfirm } from "@/components/client/mission/confirm-blueprint-card";
import { ArchivedRoleCard, DraftRoleCard, LiveRoleRadarHeader } from "@/components/client/mission/role-radar-header";
import { RoleMustHaves } from "@/components/client/mission/role-must-haves";
import { ButtonLink } from "@/components/client/mission/buttons";
import { SetupStepsDisclosure } from "@/components/client/mission/launch-panel";
import { RadarLoading, RoleNotFoundCard } from "@/components/client/mission/radar-loading";
import { DraftBriefKeyDetails, draftBriefKeyDetailsShown } from "@/components/client/mission/role-brief-key-details";
import { getRoleReplayTimes } from "@/lib/client/role-replay.functions";
import { buildReplayTimeline } from "@/lib/client/radar-replay";
import {
  publishedScore,
  withVideoIntroBonus,
  hasVideoIntro,
  scoreVoidedByUnreadableCv,
} from "@/lib/scoring/published-score";
import {
  isArchivedRole,
  isDraftRole,
  isLiveRole,
  isUnderReviewRole,
  launchSetupComplete,
  liveRoleFacts,
  liveRoleRadarHeader,
  liveRolePrimaryAction,
  reviewNextLine,
  withoutRepeatedNextStep,
} from "@/lib/client/role-radar-header";

export const Route = createFileRoute("/_authenticated/client/positions/$id")({
  head: () => ({
    meta: [{ title: "Role · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  // Prefetch the primary payload before first paint. The workspace context is
  // already in cache from the /client layout loader, so this is one request.
  loader: async ({ context, params, location }) => {
    const org = (location.search as { org?: string } | undefined)?.org ?? null;
    const ctx = await context.queryClient.ensureQueryData({
      queryKey: ["client-context", org],
      queryFn: () => getClientContext({ data: org ? { orgId: org } : {} }),
    });
    const orgId = (ctx as { active?: { organization_id?: string } } | null)?.active
      ?.organization_id;
    if (!orgId) return;
    await context.queryClient.ensureQueryData(positionDetailQuery(orgId, params.id));
  },
  // Fast navigations never flash a skeleton; slow ones get the real layout.
  pendingMs: 150,
  pendingComponent: () => <RolePagePending />,
  notFoundComponent: () => <RoleNotFound />,
  errorComponent: makeRouteErrorComponent(
    "client",
    "src/routes/_authenticated/client.positions.$id.tsx",
  ),
  component: PositionDetailPage,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/**
 * Bounded — see route-pending.tsx (audit 1 Sep, F11). Switch on (QA 18 Dec,
 * finding 7): a small radar pulse and one line, not a spinner over a skeleton.
 */
function RolePagePending() {
  const experienceV2 = useClientExperienceV2();
  if (experienceV2) {
    return (
      <SkeletonTimeout bare>
        <RadarLoading line="Opening the role…" />
      </SkeletonTimeout>
    );
  }
  return (
    <SkeletonTimeout>
      <PositionDetailPending />
    </SkeletonTimeout>
  );
}

function RoleNotFound() {
  const experienceV2 = useClientExperienceV2();
  // QA 18 Dec round 2 (item 14): the breadcrumb used to stay on its loading
  // bar ("Roles / ▭") for a deleted role. Say what is true.
  useDetailCrumb(NOT_FOUND_CRUMB);
  if (experienceV2) return <RoleNotFoundCard />;
  return <div className="p-8">Role not found.</div>;
}

function PositionDetailPage() {
  const orgSearch = useClientOrgSearch();
  const experienceV2 = useClientExperienceV2();
  const ctxFn = useServerFn(getClientContext);
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const ctx = ctxQuery.data;
  // A failed workspace lookup must say so rather than skeleton forever.
  if (ctxQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard
          title="We couldn't load this role"
          error={ctxQuery.error}
          onRetry={() => ctxQuery.refetch()}
        />
      </div>
    );
  }
  const orgId = ctx?.active?.organization_id;
  // No resolved workspace means no role to show; the layout already redirects
  // callers with no membership, so this is only the brief pre-resolve window.
  if (!orgId) return experienceV2 ? <RadarLoading line="Opening the role…" /> : <PositionDetailPending />;
  return <PositionDetailView orgId={orgId} ctx={ctx} />;
}

function PositionDetailView({ orgId, ctx }: { orgId: string; ctx: AnyRow }) {
  const { id } = Route.useParams();
  const orgSearchParam = useClientOrgSearch();
  const qc = useQueryClient();
  const support = useSupportView();
  const queryKey = ["client-position", orgId, id];
  // One request for the primary payload: role, pipeline, timeline, lifecycle,
  // closure, recap and open information requests.
  const { data, refetch } = useSuspenseQuery(positionDetailQuery(orgId, id));
  const handoff = data?.handoff ?? null;
  const closure = data?.closure ?? null;
  const recap = data?.recap ?? null;
  const infoRequests = data?.info_requests ?? [];
  useEffect(() => {
    const onRefresh = () => {
      void refetch();
    };
    window.addEventListener("client:refresh", onRefresh);
    return () => window.removeEventListener("client:refresh", onRefresh);
  }, [refetch]);

  // This role is a shared surface. When a candidate on it moves elsewhere, the
  // board refreshes itself and says so instead of reshuffling under the cursor.
  useRouteRealtime({
    scope: "client-position",
    orgId,
    positionId: id,
    invalidateKeys: [queryKey, ["client-overview", orgId], ["client-positions", orgId]],
  });

  const confirmBlueprintFn = useServerFn(confirmRoleBlueprint);
  const confirmBlueprint = useMutation({
    mutationFn: () => confirmBlueprintFn({ data: { orgId: orgId!, positionId: id } }),
    onSuccess: () => {
      toast.success("Thanks — we've noted your sign-off on this brief.");
      void refetch();
    },
    onError: (e: unknown) =>
      toastError(e, { fallback: "We couldn't record that. Please try again." }),
  });

  // The workspace's client experience switch (Phase 3: preparation radar and
  // search channels). Read before any early return so hook order is stable.
  const experienceV2 = useClientExperienceV2();

  // Published before any early return / throw so hook order stays stable.
  useDetailCrumb((data as { position?: { title?: string } } | undefined)?.position?.title);

  // Wave 5 · Radar replay (live role, switch on): the stored timestamps the
  // payload does not carry, read in the background; the control appears once
  // they arrive. Names and scores come from the payload already here.
  const replayLive = experienceV2 && isLiveRole((data as AnyRow)?.position?.status as string | null);
  const replayTimesFn = useServerFn(getRoleReplayTimes);
  const replayTimes = useQuery({
    queryKey: ["client-role-replay", orgId, id],
    queryFn: () => replayTimesFn({ data: { orgId, positionId: id } }),
    enabled: replayLive,
    staleTime: 5 * 60_000,
  });
  const replayEvents = useMemo(() => {
    if (!replayLive || !replayTimes.data || !data?.position) return null;
    // Today's stage per candidate: the lane the server read (hire records
    // decide a hire), else the stage on the page's own row.
    const currentStage = new Map((replayTimes.data.current ?? []).map((c) => [c.matchId, c.stage]));
    return buildReplayTimeline({
      position: data.position as AnyRow,
      channels: ((data as AnyRow).launch?.channels ?? []) as AnyRow[],
      applications: replayTimes.data.applications,
      candidates: (((data as AnyRow).matches ?? []) as AnyRow[]).map((m) => ({
        matchId: String(m.id),
        name: (m.candidate_profiles?.full_name as string | null) ?? null,
        stage: currentStage.get(String(m.id)) ?? ((m.stage as string | null) ?? null),
        // The published number, resolved exactly as the role story does.
        score: scoreVoidedByUnreadableCv(m)
          ? null
          : publishedScore(withVideoIntroBonus(m.score_runs ?? null, hasVideoIntro(m))),
      })),
      scored: replayTimes.data.scored,
      stages: replayTimes.data.stages,
    });
  }, [replayLive, replayTimes.data, data]);

  // Load failures raise to the route errorComponent; a missing role is a 404.
  if (!data) throw notFound();
  if (!data.position) throw notFound();

  const canEdit =
    !support.readOnly &&
    (ctx?.active?.role === "client_admin" ||
      ctx?.active?.role === "client_editor" ||
      ctx?.active?.role === "platform_admin" ||
      ctx?.active?.role === "operations");

  const { position, activity, summary } = data;

  // ── Handoff after a hire ────────────────────────────────────────────────────
  // With a confirmed hire on the role, the search view is replaced by what
  // remains: agreed terms, the derived guarantee window, and the outstanding
  // steps. The role stays reachable — messages and history remain open.
  if (handoff && data.summary.client_status.key === "closed") {
    return (
      <PositionHandoffView
        position={position}
        orgId={orgId}
        positionId={id}
        canEdit={canEdit}
        story={data.story ?? null}
        org={orgSearchParam}
      />
    );
  }

  // The few numbers that matter on a role (D6). Same summary the Roles list
  // and Overview read, so the counts agree everywhere (F1).
  const inProgress =
    summary.delivered + summary.shortlisted + summary.interviewing + summary.offers;
  // Same predicate as Overview and the Roles list: delivered, not yet decided.
  // Switch on: a drafted blueprint waiting for the client's sign-off is the
  // one thing that needs them, and it counts as waiting on them.
  // Switch on (QA review 3, H3 / QA 18 Dec, findings 1–3): what kind of page
  // this is. A draft, an archived role and a role under review each say one
  // thing; a live role leads with the radar's one-line briefing.
  const draftV2 = experienceV2 && isDraftRole(position.status as string | null);
  const archivedV2 = experienceV2 && isArchivedRole(position.status as string | null);
  const reviewV2 = experienceV2 && isUnderReviewRole(position.status as string | null);
  const liveV2 = experienceV2 && isLiveRole(position.status as string | null);
  // A draft's next step is "Finish role" and an archived role's is "Restore":
  // neither is asked to confirm a blueprint (finding 1).
  const blueprintNeedsYou =
    experienceV2 && !draftV2 && !archivedV2 && canEdit && awaitingBlueprintConfirm(position as AnyRow);
  const waitingOnYou =
    Number(
      (data.kpis as { waiting_on_you?: number } | undefined)?.waiting_on_you ??
        data.kpis?.awaiting_decision ??
        summary.delivered,
    ) + (blueprintNeedsYou ? 1 : 0);
  const needsClarification = position.status === "needs_clarification";
  // Switch on and the role still being prepared: the radar owns that space.
  const radarOwnsPreparation = experienceV2 && isPreparingOnRolePage(position);
  // Under review the radar is the one status block, also once the blueprint
  // is ready (finding 3). A draft shows only its own card.
  const radarScanShown = experienceV2 && !draftV2 && (radarOwnsPreparation || reviewV2);
  // Nothing delivered yet: the zero tiles, the empty list and the search
  // lines add nothing to a draft, a role under review or an archived role.
  const noCandidatesYet = inProgress + Number(summary.hires ?? 0) === 0;
  const quietV2 = draftV2 || ((reviewV2 || archivedV2) && noCandidatesYet);
  // Setup, launch and timeline blocks: not for a draft or an archived role;
  // folded into one disclosure for a role under review.
  const setupBlocksV2 = experienceV2 && !draftV2 && !archivedV2 && !reviewV2;
  const offerStep = (data.progress as AnyRow)?.steps?.find?.((st: AnyRow) => st?.key === "offer");
  const liveRadar = liveV2
    ? liveRoleRadarHeader({
        waitingOnYou,
        // Its parts, so 3 to review + 3 feedback never read "6 decisions".
        toReview: (data.kpis as { waiting_to_review?: number } | undefined)?.waiting_to_review ?? null,
        feedbackDue: (data.kpis as { waiting_feedback?: number } | undefined)?.waiting_feedback ?? null,
        offers: summary.offers,
        interviewing: summary.interviewing,
        shortlisted: summary.shortlisted,
        inProgress,
        hires: summary.hires,
        openings: summary.openings,
        offerDays: offerStep?.state === "current" ? (offerStep.daysInStage as number | null) : null,
        pipelineLine: summary.pipeline_line ?? null,
      })
    : null;
  // Live role (QA 18 Dec round 3, items 11/13): the search panel's status
  // heading and second orb card fold into the Radar card. A late first
  // shortlist keeps its own card ("Message us").
  const launchModel =
    experienceV2 && setupBlocksV2 && (data as AnyRow).launch
      ? withoutRepeatedNextStep(
          missionLaunchModel((data as AnyRow).launch, {
            positionStatus: position.status as string | null,
            hasCandidates: inProgress + Number(summary.hires ?? 0) > 0,
          }),
          liveV2,
        )
      : null;
  const launchUnderRadar = !!liveRadar && !!launchModel && !launchModel.delayed;
  const liveFacts = liveRadar
    ? liveRoleFacts({ line: liveRadar.line, inProgress, hires: summary.hires, openings: summary.openings })
    : [];
  const livePrimary = liveV2
    ? liveRolePrimaryAction({
        waitingOnYou,
        actionRequired: summary.action_required ?? null,
        target: (summary.action_target ?? null) as AnyRow,
        positionId: id,
      })
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/client/positions" className="text-sm text-muted-foreground hover:underline">
          ← All roles
        </Link>
      </div>

      {!canEdit && !support.readOnly ? (
        <ViewerReadOnlyNotice area="editing this role and deciding on candidates" />
      ) : null}

      {/* Recorded closure — reason, note, date and who closed it. */}
      {closure && <RoleClosureRecord closure={closure} />}

      {/* One-screen recap of the finished search. */}
      {closure && !closure.paused && recap && <RoleRecapPanel recap={recap} />}

      <PositionHeader
        position={position}
        orgId={orgId}
        canEdit={canEdit}
        supportReadOnly={support.readOnly}
        clientStatus={data?.summary?.client_status}
        candidateCount={summary.delivered}
        hideRestore={archivedV2}
        // One page header (round 3): the eyebrow above the H1, new look only.
        eyebrow={experienceV2 ? <p className="mc-eyebrow mb-1">Deep Search Radar · Role</p> : undefined}
        // Nothing to share on a draft or a role under review with no
        // candidates yet (QA 18 Dec round 3): no "Share shortlist" at all.
        hideShare={
          noCandidatesYet &&
          (isDraftRole(position.status as string | null) ||
            isUnderReviewRole(position.status as string | null) ||
            position.status === "needs_clarification")
        }
      />

      {/* Switch on only: Deep Search Radar preparing the role, shown exactly
          while today's preparation panel is, and for a role under review.
          Decision 10A: that panel moves under the radar with its step list
          hidden, keeping its retry, edit and start/poll behaviour; it renders
          in one place only. */}
      {draftV2 ? <DraftRoleCard positionId={id} canEdit={canEdit} /> : null}

      {archivedV2 ? (
        <ArchivedRoleCard orgId={orgId} positionId={id} title={position.title as string | null} canEdit={canEdit} />
      ) : null}

      {liveRadar ? (
        <LiveRoleRadarHeader
          model={liveRadar}
          facts={liveFacts}
          note={launchUnderRadar ? launchModel?.expectedLine : null}
          replayEvents={replayEvents}
          // QA 18 Dec round 2 (live role overview): the radar card is the one
          // place that says what is waiting, with ONE primary button (it
          // replaces the "Next step" row), and "Where we are" folds into a
          // slim stage bar here.
          stage={
            data.progress
              ? {
                  index: (data.progress as AnyRow).currentIndex ?? 0,
                  count: (data.progress as AnyRow).steps?.length ?? 0,
                  inactive: !!(data.progress as AnyRow).inactive,
                  caption: (data.progress as AnyRow).caption ?? null,
                }
              : null
          }
          action={
            livePrimary ? (
              <ButtonLink
                variant="primary"
                to="/client/candidates"
                search={{ ...livePrimary.search, ...(orgSearchParam ? { org: orgSearchParam } : {}) }}
              >
                {livePrimary.label}
              </ButtonLink>
            ) : null
          }
        />
      ) : null}

      {/* Live role, new look: what candidates are scored against, visible on
          the overview instead of only inside the collapsed Details (round 3). */}
      {liveRadar ? <RoleMustHaves position={position} /> : null}

      {experienceV2 && radarScanShown ? (
          <RadarScan
            model={radarScanModel({
              blueprintStatus: position.blueprint_status as string | null,
              summary: blueprintSummary(position.blueprint_status as string | null, position.blueprint),
              commitment: (data as AnyRow).commitment ?? null,
            })}
            note={reviewV2 ? reviewNextLine(position.blueprint_status === "ready") : null}
          />
      ) : null}

      {experienceV2 && radarOwnsPreparation ? (
        <>
          {blueprintNeedsYou ? (
            <ConfirmBlueprintCard
              onConfirm={() => confirmBlueprint.mutate()}
              confirming={confirmBlueprint.isPending}
              reviewHref="#role-blueprint"
            />
          ) : null}
          <div id="role-blueprint" className="scroll-mt-24">
            <GeneratedBlueprintPanel
              position={position}
              audience="client"
              editTo={{ to: "/client/positions/$id/edit", params: { id } }}
              onConfirm={() => confirmBlueprint.mutate()}
              confirming={confirmBlueprint.isPending}
              hideStageList
              hideClientNotes={draftV2}
              onlyWhenReady={draftV2 || reviewV2}
              readOnly={draftV2}
            />
          </div>
        </>
      ) : null}

      {/* Switch on: the blueprint sign-off leads the page when it is due. */}
      {experienceV2 && !radarOwnsPreparation && blueprintNeedsYou ? (
        <ConfirmBlueprintCard
          onConfirm={() => confirmBlueprint.mutate()}
          confirming={confirmBlueprint.isPending}
          reviewHref="#role-blueprint"
        />
      ) : null}

      {/* Under review (finding 3): the setup checklist folds into one line. */}
      {reviewV2 && (data as AnyRow).launch ? (
        <SetupStepsDisclosure stages={(data as AnyRow).launch?.stages ?? []} />
      ) : null}

      {/* Switch on: Deep Search Radar leads the role page (QA: it sat halfway
          down). Role setup, search channels and the radar's next action,
          every word from computeRoleLaunchState. */}
      {experienceV2 && launchModel ? (
        <MissionLaunchPanel
          model={launchModel}
          roleTitle={String(position.title ?? "")}
          positionId={id}
          underRadar={launchUnderRadar}
          collapseSetup={
            liveV2 ? { complete: launchSetupComplete((data as AnyRow).launch?.stages) } : undefined
          }
        />
      ) : null}

      <RoleNextStep
        label={draftV2 || archivedV2 || liveV2 ? null : (summary.action_required ?? null)}
        target={summary.action_target ?? null}
        positionId={id}
        org={orgSearchParam ?? undefined}
      />

      <div id="information-needed" className="scroll-mt-24">
        <InfoRequestList
          requests={infoRequests}
          heading="Information needed to keep sourcing"
          onAnswered={() => {
            void refetch();
            qc.invalidateQueries({ queryKey: kpiCacheKeys.client.overview(orgId) });
          }}
        />
      </div>

      {needsClarification && (
        <div className="flex items-center gap-2 rounded-xl border taas-bd-warning taas-bg-warning-soft px-4 py-3 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 taas-fg-warning" aria-hidden />
          <span>TaaSFlow needs clarification from your team on this role.</span>
        </div>
      )}

      {draftV2 || archivedV2 || reviewV2 || liveV2 ? null : (
        <RoleStatusSection
          progress={data.progress}
          pipelineLine={
            blueprintNeedsYou
              ? "Your role blueprint is ready. Confirm it so sourcing can start."
              : summary.pipeline_line
          }
        />
      )}

      {/* Live role, switch on: the numbers are one strip in the Radar card. */}
      {quietV2 || liveV2 ? null : (
      <section aria-label="Role numbers" className={`grid gap-3 ${liveV2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {/* Live role, switch on: the radar card already says what waits on you. */}
        {liveV2 ? null : (
          <RoleNumber
            label="Waiting on you"
            value={waitingOnYou}
            tone={waitingOnYou > 0 ? "warning" : "default"}
          />
        )}
        <RoleNumber label="In progress" value={inProgress} />
        <RoleNumber
          label="Hired"
          value={summary.hires}
          suffix={summary.openings > 1 ? `of ${summary.openings}` : undefined}
        />
      </section>
      )}



      {/* Switch on only: the role's search intensity, read-only (decision 10A). */}
      {experienceV2 && orgId && !quietV2 && !archivedV2 ? (
        <SearchIntensityLine orgId={orgId} positionId={id} />
      ) : null}

      {quietV2 || archivedV2 ? null : (
        <PoolMatchesLine orgId={orgId} positionId={id} orgSearch={orgSearchParam ?? undefined} />
      )}

      {quietV2 ? null : (
        <RoleCandidates
          orgId={orgId}
          positionId={id}
          orgSearch={orgSearchParam ?? undefined}
          canEdit={canEdit}
        />
      )}

      {/* Shown only while the generated brief is waiting on the client.
          With the switch on and the radar showing, it sits under the radar. */}
      {radarOwnsPreparation ? null : (
        <div id="role-blueprint" className="scroll-mt-24">
          <GeneratedBlueprintPanel
            position={position}
            audience="client"
            editTo={{ to: "/client/positions/$id/edit", params: { id } }}
            onConfirm={() => confirmBlueprint.mutate()}
            confirming={confirmBlueprint.isPending}
            hideClientNotes={draftV2}
            onlyWhenReady={draftV2 || reviewV2}
            readOnly={draftV2}
          />
        </div>
      )}

      {/* Reference material, one click away: the brief and the score spread. */}
      <details
        id="role-details"
        className="group scroll-mt-24 rounded-xl border bg-card"
        open={needsClarification || undefined}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
          Details
          <ChevronDown
            className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="space-y-4 border-t px-4 py-4">
          <RoleBlueprint
            position={position}
            activity={activity}
            defaultOpen
            // Switch on, a draft: the static tiles become the editor's own
            // in-place "Key details" rows (QA 18 Dec round 3, item 2).
            keyDetails={
              draftBriefKeyDetailsShown({ draftV2, canEdit, position })
                ? <DraftBriefKeyDetails position={position} positionId={id} />
                : null
            }
          />
          {data.story && (
            <RoleStoryPanel story={data.story} positionId={id} org={orgSearchParam} hideCoverage />
          )}
        </div>
      </details>

      <RoleMessagesPanel
        orgId={orgId}
        positionId={position.id}
        positionTitle={position.title as string | undefined}
        canPost={canEdit}
      />
    </div>
  );
}

function RoleNumber({
  label,
  value,
  suffix,
  tone = "default",
}: {
  label: string;
  value: number;
  suffix?: string;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        tone === "warning" ? "taas-bd-warning taas-bg-warning-soft" : "bg-card"
      }`}
    >
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold tabular-nums">
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

/**
 * The role page leads with one next step: the same label and link the Roles
 * list card shows for this role, so the client never has to work out what to
 * do from the numbers below. Nothing renders when nothing is waiting on them.
 */
function RoleNextStep({
  label,
  target,
  positionId,
  org,
}: {
  label: string | null;
  target: PipelineActionTarget | null;
  positionId: string;
  /** Staff support view: keeps the workspace in the link. */
  org?: string;
}) {
  if (!label) return null;
  const link =
    target?.kind === "offer_response"
      ? { search: target.search, text: "Track the offer →" }
      : target?.kind === "review_candidates"
        ? { search: target.search, text: "Review candidates →" }
        : // Feedback only: interviews are tracked on the candidates board.
          {
            search: { position: positionId, stage: "interview_process", view: "board" },
            text: "Give feedback →",
          };
  return (
    <section
      aria-label="Next step"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border taas-bd-warning taas-bg-warning-soft px-4 py-3 text-sm"
    >
      <div className="min-w-0">
        <span className="font-semibold">Next step: </span>
        <span>{label}</span>
      </div>
      <Link
        to="/client/candidates"
        search={{ ...link.search, ...(org ? { org } : {}) } as never}
        className="shrink-0 text-sm font-medium text-primary hover:underline"
      >
        {link.text}
      </Link>
    </section>
  );
}
