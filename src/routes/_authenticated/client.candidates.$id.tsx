import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { UndoWindow } from "@/components/client/undo-window";
import { IntroVideoPanel } from "@/components/client/intro-video-panel";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
import { useRouteRealtime } from "@/hooks/use-route-realtime";
import { LiveUpdatedChip } from "@/components/client/live-updated-chip";
import { readStaleStateError } from "@/lib/decision-concurrency";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { useDetailCrumb } from "@/lib/workspace/crumb-label";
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
  JumpNav,
} from "@/components/client/candidate-detail/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
export const Route = createFileRoute("/_authenticated/client/candidates/$id")({
  pendingMs: 150,
  pendingComponent: RoutePending,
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
  const live = useRouteRealtime({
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

  // Breadcrumb label must be published before any early return so the hook
  // order stays stable across loading, error and loaded renders.
  useDetailCrumb(
    (data as { candidate?: { candidate?: { display_name?: string } } } | null | undefined)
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

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-8 lg:pt-8">
      <div className="flex items-center justify-between gap-3">
        <BackLink />
        <LiveUpdatedChip updatedAt={live.updatedAt} />
      </div>

      {/* 1 — IDENTITY */}
      <CandidateHeader candidate={candidate} readOnly={readOnly} />

      {isViewer && !support.readOnly && (
        <ViewerReadOnlyNotice className="mt-4" area="deciding on this candidate" />
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* A short recruiter introduction, when one is attached. Nothing about an
     unpublished candidate reaches the client — including their video. */}
          {assessmentVisible && (
            <IntroVideoPanel
              matchId={candidate.match_id}
              video={candidate.intro_video}
              candidateName={candidate.candidate.display_name}
            />
          )}
          {/* 2 — THE VERDICT */}
          {!assessmentVisible ? (
            <div className="rounded-xl border bg-muted/30 p-5">
              <h2 className="text-lg font-semibold">Assessment in review</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We're finishing this candidate's assessment. The fit verdict, the evidence behind it
                and their introduction appear here once our team approves and publishes them.
              </p>
            </div>
          ) : verdictTrusted ? (
            <div id="sec-fit" className="scroll-mt-24 space-y-3">
              <FitHero candidate={candidate} />
              {/* Why they fit, in three evidence-backed lines (v2 profile order). */}
              <TopSignals candidate={candidate} showChecks={false} />
              {candidate.stage !== "hired" && candidate.stage !== "not_moving_forward" && (
                <AskInInterview candidate={candidate} onOpenGuide={openInterviewGuide} />
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
              We are still reconciling the evidence for this candidate. The fit assessment below is
              based on the initial screening.
            </div>
          )}

          {assessmentVisible && (
            <JumpNav
              items={[
                { id: "sec-facts", label: "Pay & availability" },
                { id: "sec-score", label: "Score" },
                { id: "sec-evidence", label: "Evidence" },
                ...(candidate.stage !== "hired"
                  ? [{ id: "sec-confirm", label: "Confirm in interview" }]
                  : []),
                { id: "sec-profile", label: "Profile" },
              ]}
            />
          )}

          {/* 4 — THE DEAL-BREAKER FACTS: pay and availability decide as many rejections
      as the evidence does, so they are answered before the long read rather
      than being buried inside a tab further down. */}
          {/* Availability renders nothing without a date or a time zone; the pay panel
      then takes the full width instead of sitting beside an empty cell. */}
          <div
            id="sec-facts"
            className={cn(
              "scroll-mt-24 grid grid-cols-1 gap-4",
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

          {/* 5 — THE NUMBER EXPLAINED, then the evidence behind it. v2 puts the
      pay and availability facts first; the breakdown opens the evidence. */}
          {assessmentVisible && (
            <div id="sec-score" className="scroll-mt-24">
              <ScoreBreakdown candidate={candidate} hideRequirementRows />
            </div>
          )}

          {/* 5 — THE EVIDENCE: requirements listed once, with coverage folded in */}
          {assessmentVisible && (
            <div id="sec-evidence" className="scroll-mt-24 space-y-4">
              <WhyThisCandidate candidate={candidate} withCoverage />
            </div>
          )}

          {/* 6 — WHAT TO CONFIRM: hidden once the hiring decision is made */}
          {assessmentVisible && candidate.stage !== "hired" && (
            <div id="sec-confirm" className="scroll-mt-24">
              <WhatNeedsValidation
                candidate={candidate}
                title="To confirm in the interview"
                preferredLimit={2}
                onInterviewGuideClick={() => setActiveTab("interview")}
              />
            </div>
          )}

          {/* CONTACT (mobile keeps it in the main flow, after the evidence) */}
          <ContactBlock candidate={candidate} instanceId="contact-mobile" className="lg:hidden" />
        </div>

        {/* RIGHT RAIL — stage actions, contact and next step stay in view */}
        <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-20 lg:self-start">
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
            className="hidden lg:block"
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

      {/* BELOW THE FOLD — two tabs, everything else lives inside them. */}
      <Tabs
        id="sec-profile"
        value={activeTab}
        onValueChange={setActiveTab}
        className="mt-8 scroll-mt-24"
      >
        <TabsList className="flex w-full flex-wrap justify-start">
          <TabsTrigger value="summary">Summary &amp; evidence</TabsTrigger>
          <TabsTrigger value="interview">Interview</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4 space-y-4">
          {/* Compensation and availability used to open this tab; they now sit above it
    in "sec-facts", answered before the reader commits to the long read. */}

          {/* Row 1 — Career experience (wider) beside Skills, education and languages */}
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
          {/* Links live in the Contact card only. */}
        </TabsContent>

        <TabsContent value="interview" className="mt-4 space-y-4">
          <InterviewGuide candidate={candidate} />
          <div className="rounded-xl border bg-card p-4">
            <h2 className="text-sm font-semibold">After the interview</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Interviews are arranged directly between you and the candidate, outside TaaSFlow. Use{" "}
              <strong>Add feedback</strong> in the stage actions to record what you learned, and
              move the card on the candidates board to track where things stand.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link to="/client/candidates" search={{ view: "board" } as never}>
                Open the board →
              </Link>
            </Button>
          </div>
        </TabsContent>
      </Tabs>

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
