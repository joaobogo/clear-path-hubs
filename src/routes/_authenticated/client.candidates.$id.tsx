import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { UndoWindow } from "@/components/client/undo-window";
import { IntroVideoPanel } from "@/components/client/intro-video-panel";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { clientStatusLabel } from "@/lib/vocabulary";
import { ViewerReadOnlyNotice } from "@/components/client/states";

import { useEffect, useMemo, useRef, useState } from "react";
import { INTERVIEW_TAB_HASH } from "@/components/client/candidate-primary-action";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { clientAction, undoClientDecision } from "@/lib/client-decisions.functions";
import { ACTION_TO_STAGE as RESULT_STAGE } from "@/lib/client-shared.server";
import { getClientCandidate } from "@/lib/client-candidates.functions";
import { getClientContext } from "@/lib/client-context.functions";
import { prefetchClientScreen } from "@/lib/client/route-prefetch";
import type { MatchStage } from "@/lib/client-kpi.server";
import { OpenThreadButton } from "@/components/comms/open-thread-button";
import { NextStepNote } from "@/components/client/next-step-note";
import { CompensationPanel } from "@/components/client/compensation-panel";
import { getCompensationSignal } from "@/lib/compensation.functions";
import { confirmationLine } from "@/lib/client-next-step";
import { isNotRecommendedFit } from "@/lib/client-fit-presentation";
import { useSupportView } from "@/lib/support-view";
import { DecisionDialog, type DecisionPayload } from "@/components/client/decision-dialog";
import { QueryErrorCard } from "@/components/client/query-error";
import { makeWorkspacePending } from "@/components/workspace/pending-states";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { useRouteRealtime } from "@/hooks/use-route-realtime";
import { readStaleStateError } from "@/lib/decision-concurrency";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { NOT_FOUND_CRUMB, useDetailCrumb } from "@/lib/workspace/crumb-label";
import {
  ACTION_TIMEOUT_MESSAGE,
  isActionTimeout,
  withActionTimeout,
} from "@/lib/client/action-timeout";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";

import {
  BackLink,
  CandidateHeader,
  CollapsibleSection,
  ContactBlock,
} from "@/components/client/candidate-detail/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarLoading } from "@/components/client/mission/radar-loading";
import {
  FIRST_PANEL,
  SectionPanel,
  SectionTabs,
  SectionsRoot,
  tabFromHash,
} from "@/components/client/mission/candidate-sections";
import { InterviewPlan } from "@/components/client/mission/interview-plan";
import { CandidatePrevNext } from "@/components/client/mission/candidate-prev-next";
import { HowScoreIsMade, MissionScoreHero } from "@/components/client/mission/score-hero";
import { EvidenceCard } from "@/components/client/mission/evidence-card";
import { mustHaveEvidence } from "@/components/client/mission/evidence-card-model";
import { reviewKeyAction, reviewKeyHint } from "@/components/client/mission/review-keys";

import { ScoreFreshnessNote } from "@/components/client/score-freshness-note";
import { ScoreBreakdown } from "@/components/client/candidate-detail/score-breakdown";
import { TopSignals } from "@/components/client/candidate-detail/top-signals";
import { AskInInterview } from "@/components/client/candidate-detail/ask-in-interview";
import {
  FitHero,
  WhyThisCandidate,
  WhatNeedsValidation,
} from "@/components/client/candidate-detail/evidence";
import {
  AvailabilityPanel,
  ExperienceTimeline,
  InterviewGuide,
  SkillsAndEducation,
} from "@/components/client/candidate-detail/profile";

import { TalentMemoryAction } from "@/components/client/candidate-detail/activity";
import {
  ACTIONS_BY_STAGE,
  ActionArea,
  MobileActionBar,
  type ActionKey,
} from "@/components/client/candidate-detail/actions";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

const RoutePending = makeWorkspacePending({ shape: "detail", kpis: false, width: "6xl" });

/**
 * QA 18 Dec round 2 (item 14): opening a candidate showed the grey detail
 * skeleton, not the radar. The page's own RadarLoading only renders once the
 * route's code has loaded; until then the ROUTE's pendingComponent is what
 * shows, and it was always the skeleton. Switch on: the same radar pulse and
 * line as the role page, bounded by SkeletonTimeout.
 */
function CandidatePagePending() {
  const experienceV2 = useClientExperienceV2();
  if (experienceV2) {
    return (
      <SkeletonTimeout bare>
        <RadarLoading line="Opening the candidate…" />
      </SkeletonTimeout>
    );
  }
  return <RoutePending />;
}

export const Route = createFileRoute("/_authenticated/client/candidates/$id")({
  pendingMs: 150,
  pendingComponent: CandidatePagePending,
  // Round 3 speed pass: hovering a candidate row (its link preloads on
  // intent) starts this candidate's read under the page's own key, so the
  // profile is usually in by the time the click lands. Not awaited. Staff
  // (who may be in support preview, a different key) are left to the page.
  loader: ({ context, params, location }) => {
    const org = (location.search as { org?: string } | undefined)?.org ?? null;
    const ctx = context.queryClient.getQueryData<{ isStaff?: boolean }>(["client-context", org]);
    if (ctx?.isStaff) return;
    void prefetchClientScreen(context.queryClient, org, (orgId) => [
      {
        queryKey: ["client-candidate", orgId, params.id, "live"],
        queryFn: () => getClientCandidate({ data: { orgId, matchId: params.id } }),
      },
    ]);
  },
  head: () => ({
    meta: [{ title: "Candidate · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <div className="p-8 text-sm text-muted-foreground">Candidate not found.</div>
  ),
  errorComponent: makeRouteErrorComponent(
    "client",
    "src/routes/_authenticated/client.candidates.$id.tsx",
  ),
  component: CandidateDetailPage,
});

function CandidateDetailPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const ctxFn = useServerFn(getClientContext);
  const detailFn = useServerFn(getClientCandidate);
  const actionFn = useServerFn(clientAction);
  const orgSearch = useClientOrgSearch();
  const support = useSupportView();

  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const ctx = ctxQuery.data;
  const orgId = ctx?.active?.organization_id;

  const detailQuery = useQuery({
    // Staff preview reads the same sanitized payload, but may open a candidate
    // that is not published to this client yet.
    queryKey: ["client-candidate", orgId, id, support.active ? "preview" : "live"],
    queryFn: () =>
      detailFn({
        data: { orgId: orgId!, matchId: id, ...(support.active ? { preview: true } : {}) },
      }),
    enabled: !!orgId,
  });

  const data = detailQuery.data;
  const detailPending = detailQuery.isPending;
  const detailFetching = detailQuery.isFetching;
  const detailError = detailQuery.error;

  // Compensation decision support — figures on record only, never estimates.
  const compFn = useServerFn(getCompensationSignal);
  const compQuery = useQuery({
    queryKey: ["client-candidate-comp", orgId, id],
    queryFn: () => compFn({ data: { orgId: orgId!, matchId: id } }),
    enabled: !!orgId,
  });
  const compSignal = compQuery.data;

  // Deep decision surface: a teammate or our team may move this candidate
  // while the page is open. Refresh in place and say so, rather than swapping
  // the panel silently.
  useRouteRealtime({
    scope: "client-candidate",
    orgId: orgId ?? null,
    invalidateKeys: [
      ["client-candidate", orgId, id],
      ["client-candidate-comp", orgId, id],
    ],
  });
  const compPending = compQuery.isPending;

  const [dialogAction, setDialogAction] = useState<ActionKey | null>(null);
  // Which action is in flight, so only the pressed button shows a spinner.
  const [pendingKey, setPendingKey] = useState<ActionKey | null>(null);
  // Stage captured at mutate time so the toast's Undo knows where to return to.
  const stageBeforeRef = useRef<MatchStage | null>(null);
  // Consequence line for the stage the decision moves the candidate into.
  const nextStepAfterRef = useRef<string | null>(null);
  const [activeTab, setActiveTab] = useState("summary");
  // Client experience switch (Phase 4, Screen 9): tabs become sections.
  const experienceV2 = useClientExperienceV2();
  // "Give feedback" on the candidate list links here with #interview: open
  // the Interview tab and bring it into view (dashboard v2, F4).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== `#${INTERVIEW_TAB_HASH}`) return;
    setActiveTab("interview");
    window.requestAnimationFrame(() =>
      document.getElementById("sec-profile")?.scrollIntoView({ block: "start" }),
    );
  }, [id]);
  // In-page links such as "Review evidence" (#sec-evidence) open their tab.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const TAB_FOR_HASH: Record<string, string> = {
      "#sec-facts": "facts",
      "#sec-score": "score",
      "#sec-evidence": "evidence",
      "#sec-confirm": "confirm",
    };
    const onHash = () => {
      // Switch on: "#tab-interview" etc. open that tab (shareable, survives reload).
      const v2Tab = tabFromHash(window.location.hash);
      const tab = TAB_FOR_HASH[window.location.hash] ?? (v2Tab ? FIRST_PANEL[v2Tab] : undefined);
      if (!tab) return;
      setActiveTab(tab);
      window.requestAnimationFrame(() =>
        document.getElementById("sec-profile")?.scrollIntoView({ block: "start" }),
      );
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [id]);
  const openInterviewGuide = () => {
    setActiveTab("interview");
    window.requestAnimationFrame(() =>
      document.getElementById("sec-profile")?.scrollIntoView({ block: "start" }),
    );
  };
  const undoFn = useServerFn(undoClientDecision);

  // Exact cache key of the detail query. Optimistic writes and rollbacks must
  // use it verbatim — a shorter key writes a phantom entry nothing reads.
  const detailKey = ["client-candidate", orgId, id, support.active ? "preview" : "live"] as const;
  const act = useMutation({
    mutationFn: (p: DecisionPayload) =>
      withActionTimeout(() =>
        actionFn({
          data: {
            orgId: orgId!,
            matchId: id,
            action: p.action,
            expectedStage: stageBeforeRef.current ?? undefined,
            feedback: p.feedback,
            reasonCode: p.reasonCode,
            signals: p.signals,
          },
        }),
      ),
    onMutate: async (p: DecisionPayload) => {
      await qc.cancelQueries({ queryKey: detailKey });
      const previous = qc.getQueryData<AnyRow>(detailKey);
      const to = RESULT_STAGE[p.action as ActionKey];
      if (previous?.candidate && to) {
        qc.setQueryData(detailKey, {
          ...previous,
          candidate: { ...previous.candidate, stage: to },
        });
      }
      return { previous };
    },
    onSuccess: (res, p) => {
      const back = stageBeforeRef.current;
      toast.success("Recorded — the TaaSFlow team has been notified.", {
        description: nextStepAfterRef.current ?? undefined,
        duration: 12_000,
        action: back
          ? {
              label: "Undo",
              onClick: (e) => {
                const btn = e.currentTarget as HTMLButtonElement;
                const originalText = btn.textContent;
                btn.disabled = true;
                btn.textContent = "Undoing…";
                void (async () => {
                  try {
                    await undoFn({ data: { orgId: orgId!, matchId: id, toStage: back } });
                    toast.success("Decision undone.");
                    await qc.invalidateQueries();
                  } catch (e) {
                    const msg = e instanceof Error ? e.message.replace(/^Error:\s*/, "") : "";
                    toast.error("That decision can no longer be undone", {
                      description: msg || "Your recruiter can reverse it for you.",
                    });
                    btn.disabled = false;
                    btn.textContent = originalText;
                  }
                })();
              },
            }
          : undefined,
      });
      setDialogAction(null);
      qc.invalidateQueries({ queryKey: kpiCacheKeys.client.candidate(orgId, id) });
      qc.invalidateQueries({ queryKey: kpiCacheKeys.client.overview(orgId) });
      qc.invalidateQueries({ queryKey: kpiCacheKeys.client.positions(orgId) });
      qc.invalidateQueries({ queryKey: kpiCacheKeys.client.candidates(orgId) });
    },
    onSettled: () => setPendingKey(null),
    onError: (e: Error, p, context) => {
      // Visible revert: the panel returns to the stage it was in.
      if (context?.previous) qc.setQueryData(detailKey, context.previous);
      const stale = readStaleStateError(e);
      if (stale) {
        setDialogAction(null);
        qc.invalidateQueries({ queryKey: kpiCacheKeys.client.candidate(orgId, id) });
        toast.error("This candidate already moved", {
          description: stale.message,
          duration: 12_000,
        });
        return;
      }
      const msg = e.message.replace(/^Error: /, "");
      if (/reason/i.test(msg)) {
        toast.error("Pick a reason so we can act on it.");
        return;
      }
      toast.error(isActionTimeout(e) ? ACTION_TIMEOUT_MESSAGE : "That did not save", {
        description: isActionTimeout(e) ? undefined : msg || undefined,
        duration: 12_000,
        action: {
          label: "Retry",
          onClick: () => {
            setPendingKey(p.action as ActionKey);
            act.mutate(p);
          },
        },
      });
    },
  });

  // Advance-type moves go through in one click; anything needing a "why"
  // opens the structured reason picker.
  const NO_REASON_NEEDED = new Set<ActionKey>(["shortlist"]);
  const RESULT_STAGE: Partial<Record<ActionKey, MatchStage>> = {
    shortlist: "shortlisted",
    not_moving_forward: "not_moving_forward",
  };
  const handleAct = (k: ActionKey, fromStage: MatchStage) => {
    if (act.isPending) return;
    stageBeforeRef.current = fromStage;
    const to = RESULT_STAGE[k];
    nextStepAfterRef.current = to ? confirmationLine(to) : null;
    if (NO_REASON_NEEDED.has(k)) {
      setPendingKey(k);
      act.mutate({ action: k });
    } else {
      setDialogAction(k);
    }
  };

  // Round 3 (report 18 Dec, item 5), switch on: S shortlists, N opens "not a
  // fit", → opens the next candidate for the role. Before any early return so
  // the hook order stays stable; it reads the latest candidate through a ref.
  const keyStateRef = useRef<{ stage: MatchStage | null; canShortlist: boolean; canDecline: boolean }>({
    stage: null,
    canShortlist: false,
    canDecline: false,
  });
  const handleActRef = useRef(handleAct);
  handleActRef.current = handleAct;
  const dialogOpenRef = useRef(false);
  dialogOpenRef.current = !!dialogAction;
  const actPendingRef = useRef(false);
  actPendingRef.current = act.isPending;
  useEffect(() => {
    if (!experienceV2) return;
    const onKey = (e: KeyboardEvent) => {
      const st = keyStateRef.current;
      const nextLink =
        typeof document !== "undefined"
          ? document.querySelector<HTMLAnchorElement>('nav[aria-label="Other candidates for this role"] a[rel="next"]')
          : null;
      const k = reviewKeyAction(e, {
        shortlist: st.canShortlist,
        notAFit: st.canDecline,
        next: !!nextLink,
        blocked: !st.stage || dialogOpenRef.current || actPendingRef.current,
      });
      if (!k) return;
      e.preventDefault();
      if (k === "next") nextLink?.click();
      else handleActRef.current(k === "shortlist" ? "shortlist" : "not_moving_forward", st.stage!);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experienceV2]);

  // Breadcrumb label must be published before any early return so the hook
  // order stays stable across loading, error and loaded renders.
  // A candidate that is not shared (or no longer exists) says so in the
  // breadcrumb instead of keeping its loading bar (QA 18 Dec round 2, item 14).
  useDetailCrumb(
    data === null || (data !== undefined && !(data as { candidate?: unknown }).candidate)
      ? NOT_FOUND_CRUMB
      : (data as { candidate?: { candidate?: { display_name?: string } } } | null | undefined)
          ?.candidate?.candidate?.display_name,
  );

  // Error first, always: a failed load must never read as a missing candidate.
  if (ctxQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-10">
        <BackLink />
        <QueryErrorCard
          className="mt-4"
          title="We couldn't load your workspace"
          error={ctxQuery.error}
          onRetry={() => void ctxQuery.refetch()}
          retrying={ctxQuery.isFetching}
        />
      </div>
    );
  }
  if (detailError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-10">
        <BackLink />
        <QueryErrorCard
          className="mt-4"
          title="We couldn't load this candidate"
          error={detailError}
          onRetry={() => void detailQuery.refetch()}
          retrying={detailQuery.isFetching}
        />
      </div>
    );
  }
  if (!orgId || detailPending || (data === undefined && detailFetching)) {
    // Switch on (QA 18 Dec, finding 7): a radar pulse and one line.
    if (experienceV2) return <RadarLoading line="Opening the candidate…" />;
    return <div className="p-8 text-sm text-muted-foreground">Loading candidate…</div>;
  }
  if (data === null || !data?.candidate) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <BackLink />
        <div className="mt-4 rounded-lg border bg-card p-8 text-center">
          <h1 className="text-lg font-semibold">Candidate not shared with you yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This profile isn't in your workspace. Either TaaSFlow hasn't approved them for one of
            your roles yet, they were withdrawn, or you're signed in to a different client account.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Button asChild size="sm">
              <Link to="/client/candidates">See your candidates</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/client/conversations">Ask your recruiter</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { candidate, decisions } = data as {
    candidate: import("@/lib/client-kpi.server").ClientCandidateDTO;
    decisions: AnyRow[];
  };
  const isViewer = ctx?.active?.role === "client_viewer";
  const readOnly = support.readOnly || isViewer;
  const actions = ACTIONS_BY_STAGE[candidate.stage] ?? { primary: null, more: [] };
  const keyCan = {
    shortlist: !readOnly && actions.primary?.key === "shortlist",
    notAFit: !readOnly && actions.more.some((a) => a.key === "not_moving_forward"),
  };
  keyStateRef.current = {
    stage: readOnly ? null : candidate.stage,
    canShortlist: keyCan.shortlist,
    canDecline: keyCan.notAFit,
  };
  const keyHint = experienceV2
    ? reviewKeyHint({ ...keyCan, next: !!candidate.position?.id })
    : null;
  // Icon-only controls name their subject so assistive tech (and the Playwright
  // suite) knows which candidate and role a decision applies to.
  const actionSubject = [candidate.candidate.display_name, candidate.position?.title]
    .filter(Boolean)
    .join(" for ");

  const verdictTrusted = true;
  // An unpublished candidate has no assessment to show. Staff org-preview can
  // reach one by URL, and the page rendered the intro video plus a stale
  // "Earlier assessment" block ("2 of 8 evidenced", English not evidenced)
  // that contradicted the current run — beside a notice saying the assessment
  // was still in review (audit #4, H6).
  const assessmentVisible = (candidate as AnyRow).published !== false;
  // Wave 5: the evidence card renders when there is a requirement to show.
  const hasEvidenceCard = experienceV2 && candidate.fit.assessed && mustHaveEvidence(candidate).length > 0;

  // Switch off: today's Tabs. Switch on: the same content as sections.
  const Root = experienceV2 ? SectionsRoot : Tabs;
  const Panel = experienceV2 ? SectionPanel : TabsContent;
  const sectionValues = [
    "summary",
    "facts",
    ...(assessmentVisible ? ["score", "evidence"] : []),
    ...(assessmentVisible && candidate.stage !== "hired" ? ["confirm"] : []),
    "profile",
    "interview",
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-8 lg:pt-8">
      <div className="flex items-center justify-between gap-3">
        <BackLink />
        {/* Switch on: previous and next candidate for this role (spec 9E). */}
        {experienceV2 && orgId && candidate.position?.id ? (
          <CandidatePrevNext
            orgId={orgId}
            positionId={candidate.position.id}
            matchId={candidate.match_id}
            org={orgSearch ?? undefined}
          />
        ) : null}
      </div>

      {/* 1 — IDENTITY */}
      <CandidateHeader candidate={candidate} readOnly={readOnly} />

      {isViewer && !support.readOnly && (
        <ViewerReadOnlyNotice className="mt-4" area="deciding on this candidate" />
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          {/* Real tabs, Summary first (fix brief B5): the profile ran about
              10,500px on a phone when every section was stacked. */}
          <Root
            id="sec-profile"
            value={activeTab}
            onValueChange={setActiveTab}
            className="scroll-mt-24"
          >
            {experienceV2 ? (
              <SectionTabs values={sectionValues} active={activeTab} onSelect={setActiveTab} />
            ) : (
            <div className="relative">
              <TabsList className="flex w-full justify-start overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <TabsTrigger value="summary">Summary</TabsTrigger>
                <TabsTrigger value="facts">Pay &amp; availability</TabsTrigger>
                {assessmentVisible && <TabsTrigger value="score">Score</TabsTrigger>}
                {assessmentVisible && <TabsTrigger value="evidence">Evidence</TabsTrigger>}
                {assessmentVisible && candidate.stage !== "hired" && (
                  <TabsTrigger value="confirm">Confirm in interview</TabsTrigger>
                )}
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="interview">Interview</TabsTrigger>
              </TabsList>
              {/* Fade edge: more tabs to scroll to on a phone. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent sm:hidden"
              />
            </div>
            )}

            <Panel
              value="summary"
              className="mt-4 space-y-4"
              {...(experienceV2 ? { title: candidate.intro_video ? "Video and why" : "Why" } : {})}
            >
              {/* A short recruiter introduction, when one is attached. Nothing
                  about an unpublished candidate reaches the client. */}
              {/* With the new look, the video sits under the score hero, so
                  the verdict is the first thing seen (review 18 Dec, round 3:
                  a 330px video pushed the score below the fold). */}
              {assessmentVisible && !experienceV2 && (
                <IntroVideoPanel
                  matchId={candidate.match_id}
                  video={candidate.intro_video}
                  candidateName={candidate.candidate.display_name}
                />
              )}
              {!assessmentVisible ? (
                <div className="rounded-xl border bg-muted/30 p-5">
                  <h2 className="text-lg font-semibold">Assessment in review</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    We're finishing this candidate's assessment. The fit verdict, the evidence
                    behind it and their introduction appear here once our team approves and
                    publishes them.
                  </p>
                </div>
              ) : (
                <div id="sec-fit" className="scroll-mt-24 space-y-3">
                  {experienceV2 ? (
                    // Round 3 hero, then the evidence card.
                    <>
                      <MissionScoreHero
                        candidate={candidate}
                        keyHint={keyHint}
                        evidenceBelow={hasEvidenceCard}
                      />
                      {/* Wave 5: each must-have, its status and the quote. */}
                      <EvidenceCard candidate={candidate} orgId={orgId} canCreateLink={!readOnly} />
                    </>
                  ) : (
                    <>
                      <FitHero candidate={candidate} />
                      {/* Why they fit, in three evidence-backed lines. */}
                      <TopSignals candidate={candidate} showChecks={false} />
                    </>
                  )}
                  {candidate.stage !== "hired" &&
                    candidate.stage !== "not_moving_forward" &&
                    (experienceV2 ? (
                      // Switch on: the gaps are listed once, on the Interview tab.
                      <Button variant="outline" size="sm" onClick={openInterviewGuide}>
                        Open interview guide →
                      </Button>
                    ) : (
                      <AskInInterview candidate={candidate} onOpenGuide={openInterviewGuide} />
                    ))}
                </div>
              )}
              {assessmentVisible && experienceV2 && (
                <IntroVideoPanel
                  matchId={candidate.match_id}
                  video={candidate.intro_video}
                  candidateName={candidate.candidate.display_name}
                />
              )}
              {/* Contact: in the summary below 1200px; the right card has it above. */}
              <ContactBlock
                candidate={candidate}
                instanceId="contact-mobile"
                className="xl:hidden"
              />
            </Panel>

            <Panel value="facts" className="mt-4">
              {/* Availability renders nothing without a date or a time zone; the
                  pay panel then takes the full width. */}
              <div
                id="sec-facts"
                className={cn(
                  "grid grid-cols-1 gap-4",
                  (candidate.candidate.availability || candidate.candidate.timezone) &&
                    "lg:grid-cols-2",
                )}
              >
                {compQuery.isError ? (
                  <QueryErrorCard
                    compact
                    title="We couldn't load compensation figures"
                    error={compQuery.error}
                    onRetry={() => void compQuery.refetch()}
                    retrying={compQuery.isFetching}
                  />
                ) : (
                  <CompensationPanel signal={compSignal} loading={compPending} />
                )}
                <AvailabilityPanel candidate={candidate} />
              </div>
            </Panel>

            {assessmentVisible && (
              <Panel value="score" className="mt-4" id="sec-score">
                {experienceV2 ? (
                  // Round 3: the full table is folded behind one line.
                  <HowScoreIsMade>
                    <ScoreBreakdown candidate={candidate} hideRequirementRows hideWatch />
                  </HowScoreIsMade>
                ) : (
                  <ScoreBreakdown candidate={candidate} hideRequirementRows hideWatch={experienceV2} />
                )}
              </Panel>
            )}

            {assessmentVisible && (
              <Panel value="evidence" className="mt-4 space-y-4" id="sec-evidence">
                <WhyThisCandidate candidate={candidate} withCoverage />
              </Panel>
            )}

            {/* Switch on: "To check" is folded into the Interview tab's plan. */}
            {assessmentVisible && candidate.stage !== "hired" && !experienceV2 && (
              <Panel value="confirm" className="mt-4" id="sec-confirm">
                <WhatNeedsValidation
                  candidate={candidate}
                  title="To confirm in the interview"
                  preferredLimit={2}
                  onInterviewGuideClick={() => setActiveTab("interview")}
                />
              </Panel>
            )}

            <Panel value="profile" className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <ExperienceTimeline candidate={candidate} />
                </div>
                <div className="lg:col-span-2">
                  <SkillsAndEducation candidate={candidate} />
                </div>
              </div>
              {candidate.screening_answers.some((a) => (a.answer ?? "").trim().length > 0) && (
                <CollapsibleSection title="Screening answers">
                  <dl className="space-y-3 text-sm">
                    {candidate.screening_answers.map((a, i) => (
                      <div key={i}>
                        <dt className="text-xs font-medium text-muted-foreground">{a.question}</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap">{a.answer || "Not provided"}</dd>
                        {a.source_label && (
                          <dd className="mt-0.5 text-xs text-muted-foreground">{a.source_label}</dd>
                        )}
                      </div>
                    ))}
                  </dl>
                </CollapsibleSection>
              )}
            </Panel>

            <Panel value="interview" className="mt-4 space-y-4">
              {experienceV2 ? (
                <InterviewPlan candidate={assessmentVisible ? candidate : { ...candidate, requirement_rows: [], concerns: [] }} />
              ) : (
                <InterviewGuide candidate={candidate} />
              )}
              <div className="rounded-xl border bg-card p-4">
                <h2 className="text-sm font-semibold">After the interview</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Interviews are arranged directly between you and the candidate, outside TaaSFlow.
                  Use <strong>Give feedback</strong> in the stage actions to record what you
                  learned, and move the card on the candidates board to track where things stand.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link to="/client/candidates" search={{ view: "board" } as never}>
                    Open the board →
                  </Link>
                </Button>
              </div>
            </Panel>
          </Root>
        </div>

        {/* RIGHT RAIL — stage actions, contact and next step stay in view */}
        <aside className="space-y-4 xl:col-span-4 xl:sticky xl:top-20 xl:self-start">
          {/* Score and stage beside the primary action from 1200px (fix brief B5). */}
          {assessmentVisible && (
            <div className="hidden items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 xl:flex">
              <CandidateScoreBadge
                score={candidate.score}
                fitLabel={candidate.fit_label}
                cvOnly={candidate.cv_only}
                hideEvidenceChip
              />
              <span className="truncate text-sm text-muted-foreground">
                {clientStatusLabel(candidate.stage)}
              </span>
            </div>
          )}
          <ActionArea
            actions={actions}
            readOnly={readOnly}
            pending={act.isPending}
            pendingKey={pendingKey}
            onAct={(k) => handleAct(k, candidate.stage)}
            stage={candidate.stage}
            matchId={candidate.match_id}
            subject={actionSubject}
            notRecommended={isNotRecommendedFit(candidate.fit_label, candidate.score)}
          />

          {/* The server lets a client take a decision back for five minutes
            (UNDO_WINDOW_MS). The only affordance for it was a twelve-second
            toast, and UndoWindow — written so the Undo "survives a page
            refresh instead of living only inside a toast" — was never mounted
            anywhere. Four of those five minutes existed on the server and had
            no route to the screen. */}
          <UndoWindow
            orgId={orgId ?? null}
            matchId={candidate.match_id}
            candidateName={candidate.candidate.display_name}
          />

          {/* Contact and the CV controls sit right under the stage actions so
            they are visible without scrolling on desktop. */}
          <ContactBlock
            candidate={candidate}
            instanceId="contact-desktop"
            className="hidden xl:block"
          />

          <NextStepNote stage={candidate.stage} stageEnteredAt={candidate.stage_entered_at} />
          {orgId && (
            <OpenThreadButton
              orgId={orgId}
              scope="candidate"
              candidateMatchId={id}
              subject={candidate.candidate.display_name}
              label="Conversation about this candidate"
            />
          )}
          <TalentMemoryAction
            orgId={orgId}
            matchId={candidate.match_id}
            candidateName={candidate.candidate.display_name}
            roleTitle={candidate.position?.title ?? null}
            readOnly={readOnly}
          />
        </aside>
      </div>

      {/* MOBILE ACTION BAR — visible only on small screens */}
      {!readOnly && actions.primary && candidate.stage !== "hired" && (
        <MobileActionBar
          actions={actions}
          pending={act.isPending}
          pendingKey={pendingKey}
          onAct={(k) => handleAct(k, candidate.stage)}
          subject={actionSubject}
        />
      )}

      {/* Every consequential decision is confirmed, reasoned, and logged. */}
      {
        <DecisionDialog
          action={dialogAction as never}
          open={!!dialogAction}
          pending={act.isPending}
          onOpenChange={(v) => !v && setDialogAction(null)}
          onConfirm={(payload) => {
            if (act.isPending) return;
            setPendingKey(payload.action as ActionKey);
            stageBeforeRef.current = candidate.stage;
            nextStepAfterRef.current =
              payload.action === "hold"
                ? "We'll pause outreach and keep them warm until you tell us to move."
                : RESULT_STAGE[payload.action as ActionKey]
                  ? confirmationLine(RESULT_STAGE[payload.action as ActionKey]!)
                  : null;
            act.mutate(payload as DecisionPayload);
          }}
        />
      }
    </div>
  );
}
