import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ensureRoleAnalysis, retryBlueprintAnalysis } from "@/lib/blueprint.functions";
import { analysisDecision, isPositionAnalysable } from "@/lib/blueprint-trigger";
import { toast } from "sonner";
import { trackEvent } from "@/lib/tracking/pixels";
import {
  BLUEPRINT_STAGES,
  blueprintProgress,
  blueprintStageIndex,
} from "@/lib/express-intake-schema";
import {
  CheckCircle2,
  CircleDashed,
  FileText,
  Globe,
  Loader2,
  Sparkles,
  TriangleAlert,
  Wand2,
} from "lucide-react";
import { APP_LOCALE, WORKSPACE_TIMEZONE, formatDateTime } from "@/lib/format/datetime";
import { roleValueLabel, salaryRangeLabel, seniorityLabel } from "@/lib/positions/role-value-labels";
import { answerTypeLabel } from "@/lib/positions/answer-type-label";
import { briefCriteria } from "@/lib/positions/brief-criteria";
import { INLINE_STEP } from "@/lib/positions/role-inline-edit";
import { BriefQuickEdit } from "@/components/client/mission/brief-quick-edit";
import { entryOrigin } from "@/lib/positions/screening-merge";
import {
  BLUEPRINT_SECTION_STEP,
  blueprintHasContent,
  hasJobDescription,
} from "@/lib/positions/blueprint-review";

/**
 * GeneratedBlueprintPanel — surfaces the express-onboarding blueprint on both
 * the client and admin position pages.
 *
 * It is deliberately honest about provenance: every generated answer is
 * labelled with where it came from (job description, company website, or an
 * inference), and low-confidence fields plus open questions are shown rather
 * than hidden. Nothing here is presented as a confirmed fact until a human
 * confirms it.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

export interface GeneratedBlueprintPanelProps {
  position: AnyRow;
  audience: "client" | "admin";
  /** Deep link to the requisition editor so every answer stays editable. */
  editTo?: { to: string; params: Record<string, string> };
  onConfirm?: () => void;
  confirming?: boolean;
  /**
   * Presentational only (decision 10A): with the client experience switch on,
   * Deep Search Radar above already shows the steps, so the step bar and list
   * here are hidden. Starting, polling and retrying are unchanged.
   */
  hideStageList?: boolean;
  /**
   * Presentational only: hides the "we will email you / first activity"
   * notes. Used for a draft with the client experience switch on, where the
   * page says one thing: nothing is running until the role is sent (QA H3).
   */
  hideClientNotes?: boolean;
  /**
   * Presentational only (QA 18 Dec, findings 1 and 3): show the panel only
   * once the brief is ready. While it is prepared the radar above says so;
   * starting and polling still run exactly as without it.
   */
  onlyWhenReady?: boolean;
  /**
   * Presentational only: the brief without its confirm button. A draft's next
   * step is "Finish role", never "Looks right, start sourcing" (QA 18 Dec, finding 1).
   */
  readOnly?: boolean;
}

const SOURCE_LABEL: Record<string, string> = {
  job_description: "From job description",
  company_website: "From company website",
  inferred: "Inferred — please confirm",
};

function sourceTone(source?: string) {
  if (source === "job_description") return "border-emerald-500/40 text-emerald-700 dark:text-emerald-400";
  if (source === "company_website") return "border-sky-500/40 text-sky-700 dark:text-sky-400";
  return "border-amber-500/40 text-amber-700 dark:text-amber-500";
}

function list(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
}

function Field({
  label,
  value,
  source,
}: {
  label: string;
  value?: string | number | null;
  source?: string;
}) {
  if (value === null || value === undefined || value === "" ) return null;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
        {source && (
          <Badge variant="outline" className={`text-[10px] ${sourceTone(source)}`}>
            {SOURCE_LABEL[source] ?? source}
          </Badge>
        )}
      </div>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

function Chips({ label, items, note }: { label: string; items: string[]; note?: string }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant="secondary" className="font-normal">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function SectionEdit({
  label,
  step,
  editTo,
}: {
  label: string;
  step: number;
  editTo?: { to: string; params: Record<string, string> };
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b pb-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {editTo && (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        <Link to={editTo.to as any} params={editTo.params as any} search={{ step } as any} className="text-xs font-medium text-primary hover:underline" data-section-edit="">
          Edit
        </Link>
      )}
    </div>
  );
}

export function GeneratedBlueprintPanel({
  position,
  audience,
  editTo,
  onConfirm,
  confirming,
  hideStageList = false,
  hideClientNotes = false,
  onlyWhenReady = false,
  readOnly = false,
}: GeneratedBlueprintPanelProps) {
  const router = useRouter();
  const retry = useServerFn(retryBlueprintAnalysis);
  const [retrying, setRetrying] = useState(false);
  const ensure = useServerFn(ensureRoleAnalysis);
  const status: string = position?.blueprint_status ?? "none";
  const positionStatus = position?.status ?? "draft";
  const isDecisionReady = positionStatus === "active" || positionStatus === "closed" || positionStatus === "archived";
  const ready = status === "ready";
  // The lifecycle status is part of the decision: a live, paused or closed
  // role is never analysed on a page view, whatever its analysis status says
  // (the server refuses it too — ensureRoleAnalysis).
  const decision = analysisDecision({ ...(position ?? {}), status: positionStatus });
  const stalled = decision.state === "stalled" || decision.state === "exhausted";
  // The widget is only rendered for a role whose analysis is pending, running
  // or failed. Nothing below may start or poll when it is not on screen.
  // A draft with no job description has nothing to analyse (QA F-27): it gets
  // one next step instead of a stuck or failed analysis.
  const noJobDescription = !ready && !hasJobDescription(position);
  // One line: isPreparingOnRolePage (radar-scan.ts) mirrors it and a test reads it.
  const rendered =
    positionStatus !== "closed" && !ready && status !== "none" && !!status && !isDecisionReady && !noJobDescription;

  // Start the analysis without anyone pressing anything. Idempotent on the
  // server (a conditional claim), so several tabs start at most one run.
  // The run is carried by this request; the page does not wait for it.
  const ensuredFor = useRef<string | null>(null);
  const positionId = position?.id as string | undefined;
  const shouldStart = rendered && decision.shouldStart && isPositionAnalysable(positionStatus);
  useEffect(() => {
    if (!positionId || !shouldStart) return;
    const key = `${positionId}:${status}:${position?.blueprint_attempts ?? 0}`;
    if (ensuredFor.current === key) return;
    ensuredFor.current = key;
    void ensure({ data: { positionId } })
      .catch(() => undefined)
      .finally(() => refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionId, shouldStart, status]);

  // While it runs, keep the page current so each stage ticks over and the
  // brief appears the moment it is ready. Only while something can still
  // change: an exhausted or failed analysis, or a role this widget is not
  // shown for, must not reload every loader every five seconds forever.
  const polling =
    rendered && (decision.state === "waiting" || decision.state === "running" || decision.state === "stalled");
  useEffect(() => {
    if (!polling) return;
    const t = window.setInterval(refresh, 5000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polling]);

  function refresh() {
    if (typeof window !== "undefined") window.dispatchEvent(new Event("client:refresh"));
    void router.invalidate();
  }

  // If the search is closed, we don't show the builder widget.
  if (positionStatus === "closed") return null;
  // Effects above keep running; only the "being built" view is skipped.
  if (onlyWhenReady && !ready) return null;

  // A drafted blueprint the client has not confirmed yet is SHOWN, read-only,
  // with the confirm button under it (QA F-35: the panel used to hide itself
  // exactly when the client was asked to confirm it).
  const confirmedAtTop = position?.blueprint_confirmed_at as string | null;
  const awaitingReview =
    ready &&
    !confirmedAtTop &&
    !isDecisionReady &&
    audience === "client" &&
    blueprintHasContent(position?.blueprint);

  if (noJobDescription && audience === "client" && !isDecisionReady) {
    return (
      <section className="rounded-xl border bg-card p-4" data-testid="role-analysis" data-state="no-jd">
        <h2 className="text-base font-semibold">Add a job description</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Deep Search Radar builds the role blueprint from the job description. Paste it or upload the file in
          the role editor and the analysis starts on its own.
        </p>
        {editTo && (
          <Button asChild size="sm" className="mt-3">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            <Link to={editTo.to as any} params={editTo.params as any} search={{ step: 1 } as any}>
              Add a job description
            </Link>
          </Button>
        )}
      </section>
    );
  }

  // Otherwise: once the blueprint is prepared and confirmed, or the role is
  // decision-ready (active/archived), the "being built" widget is not shown.
  if (!awaitingReview && (ready || status === "none" || !status || isDecisionReady)) return null;
  const failedOrStalled = status === "failed" || stalled;

  async function handleRetry() {
    if (retrying) return;
    setRetrying(true);
    trackEvent("blueprint_reanalysis_requested", { position_id: position?.id });
    try {
      const res = await retry({ data: { positionId: position.id as string } });
      if (res.ok) toast.success("Analysis finished. Your role brief is ready.");
      else if (res.reason === "already_running") toast.info("Analysis is already running.");
      else toast.error("TaaSFlow could not finish the analysis. Try again or paste the job description.");
      await router.invalidate();
    } catch {
      toast.error("Something went wrong starting the analysis.");
    } finally {
      setRetrying(false);
    }
  }

  const bp = position?.blueprint as AnyRow | null;
  const failed = status === "failed";
  const stageIndex = blueprintStageIndex(status, position);
  const sources: Record<string, string> = (bp?.field_sources ?? {}) as Record<string, string>;
  const confirmedAt = position?.blueprint_confirmed_at as string | null;
  // One source of truth (test report 18 Dec): the must-haves and
  // nice-to-haves candidates are scored on, as the role editor shows them.
  const criteria = briefCriteria(position);
  const isDraft = positionStatus === "draft" || positionStatus === "needs_clarification";

  return (
    <BriefQuickEdit
      position={position}
      enabled={audience === "client" && ready && !!editTo}
      onAdvanced={(k) => {
        if (!editTo) return;
        void router.navigate({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          to: editTo.to as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          params: editTo.params as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          search: { step: INLINE_STEP[k] } as any,
        });
      }}
      render={(quick) => (
    <section className="rounded-xl border bg-card" data-testid="role-analysis" data-state={ready ? "ready" : failed ? "failed" : stalled ? "stalled" : "analysing"}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-lg border bg-muted/40 p-2">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold">
              {ready || failed ? "Role brief" : stalled ? "Restarting the analysis" : "Analysing your role…"}
            </h2>
            <p className="text-sm text-muted-foreground">
            {ready
                ? "Prepared from your job description and public company information. Every answer is editable."
                : failed
                  ? position?.blueprint_error === "job_description_unreadable" 
                    ? "TaaSFlow could not read the job description document. Please upload a clear PDF/DOCX or paste the text instead."
                    : "Your role was saved, but TaaSFlow could not finish analysing the document. Try the analysis again or paste the job description."
                  : "TaaSFlow is analysing the job description, completing the role brief, calibrating the screening criteria, and preparing the sourcing plan. You can review or edit every detail as soon as the brief is ready."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ready && (
            <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400">
              {/* A draft is the client's to check and send, not ours to review. */}
              {isDraft && audience === "client" ? "Draft · check and deploy" : "Ready for review"}
            </Badge>
          )}
          {confirmedAt && <Badge variant="secondary">Confirmed</Badge>}
          {editTo && (
            <Button asChild size="sm" variant="outline">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <Link to={editTo.to as any} params={editTo.params as any}>
                <Wand2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                {quick ? "Advanced settings" : "Edit answers"}
              </Link>
            </Button>
          )}
          {failedOrStalled && (
            <Button size="sm" onClick={handleRetry} disabled={retrying} data-testid="retry-analysis">
              {retrying ? "Analysing…" : "Try analysis again"}
            </Button>
          )}

        </div>
      </header>

      {!ready && (
        <div className="space-y-3 p-4">
          {hideStageList ? null : (
          <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {failed
                ? "Stopped before completion"
                : stageIndex >= BLUEPRINT_STAGES.length
                  ? "Final stage"
                  : stageIndex > -1
                    ? `Stage ${stageIndex + 1} of ${BLUEPRINT_STAGES.length}`
                    : "Queued"}
            </span>
            <span>No countdown — this updates as each stage completes.</span>
          </div>
          <ol className="flex gap-1.5" aria-hidden>
            {BLUEPRINT_STAGES.map((stage, i) => (
              <li
                key={`bar-${stage.key}`}
                className={
                  "h-1.5 flex-1 rounded-full " +
                  (stageIndex > -1 && i < stageIndex
                    ? "bg-primary"
                    : !failed && i === stageIndex
                      ? "bg-primary/50"
                      : "bg-muted")
                }
              />
            ))}
          </ol>
          <ol className="grid gap-2 sm:grid-cols-2">
            {BLUEPRINT_STAGES.map((stage, i) => {
              const complete = stageIndex > -1 && i < stageIndex;
              const active = !failed && i === stageIndex;
              return (
                <li key={stage.key} className="flex items-start gap-2 text-sm">
                  {complete ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                  ) : active ? (
                    <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden />
                  ) : failed ? (
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                  ) : (
                    <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <span className={complete || active ? "" : "text-muted-foreground"}>{stage.label}</span>
                </li>
              );
            })}
          </ol>
          </>
          )}
          {!failed && audience === "client" && !hideClientNotes && (
            <div className="space-y-1 rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
              <p>You do not need to keep this page open. TaaSFlow will email you when the role brief is ready.</p>
              {/* The pilot sentence used to print "runs in days" with no number
                  (QA H3): this panel does not know the role's pilot, so it says
                  nothing about one. */}
              <p>First candidate activity usually begins within 3–5 days after the search goes live.</p>
            </div>
          )}
          {failed && audience === "admin" && position?.blueprint_error && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 font-mono text-xs">
              {String(position.blueprint_error).slice(0, 300)}
            </p>
          )}
        </div>
      )}

      {ready && bp && (
        <div className="space-y-6 p-4">
          {bp.role?.summary && <p className="text-sm leading-relaxed">{bp.role.summary}</p>}

          {quick ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 border-b pb-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Key details · click any value to change it
                </p>
              </div>
              {quick}
            </div>
          ) : null}

          <SectionEdit label="The role and practicalities" step={BLUEPRINT_SECTION_STEP.role} editTo={editTo} />
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Stored values in words: never "senior", "full_time" or "remote".
                With the key details editable above, they are not repeated. */}
            {quick ? null : (
              <Field label="Seniority" value={seniorityLabel(bp.role?.seniority)} source={sources.seniority} />
            )}
            <Field label="Department" value={bp.role?.department} source={sources.department} />
            {quick ? null : (
              <>
                <Field label="Work model" value={roleValueLabel(bp.role?.work_model)} source={sources.work_model} />
                <Field
                  label="Employment type"
                  value={roleValueLabel(bp.role?.employment_type)}
                  source={sources.employment_type}
                />
                <Field label="Location" value={bp.role?.location} source={sources.location} />
              </>
            )}
            <Field label="Openings" value={bp.role?.headcount} source={sources.headcount} />
            <Field label="Experience" value={bp.candidate_profile?.experience} source={sources.experience} />
            <Field label="Education" value={bp.candidate_profile?.education} source={sources.education} />
            <Field label="Languages" value={bp.candidate_profile?.languages} source={sources.languages} />
            <Field
              label="Work authorisation"
              value={bp.candidate_profile?.work_authorization}
              source={sources.work_authorization}
            />
            <Field label="Timezone" value={bp.geography?.timezone_requirements} source={sources.timezone} />
            <Field label="Travel" value={bp.geography?.travel_expectation} source={sources.travel} />
            <Field label="Urgency" value={bp.timeline?.hiring_urgency} source={sources.hiring_urgency} />
            <Field label="Target start" value={bp.timeline?.target_start_date} source={sources.start_date} />
            {quick ? null : (
              <Field
                label="Compensation"
                value={
                  (bp.compensation?.min || bp.compensation?.max
                    ? salaryRangeLabel(bp.compensation?.currency, bp.compensation?.min, bp.compensation?.max)
                    : "") || bp.compensation?.note
                }
                source={sources.compensation}
              />
            )}
          </dl>

          <SectionEdit label="Who you need" step={BLUEPRINT_SECTION_STEP.candidate} editTo={editTo} />
          <div className="grid gap-5 md:grid-cols-2">
            {quick ? null : (
              <>
                <Chips
                  label="Must-have skills"
                  items={criteria.mustHaves}
                  note={audience === "client" ? "Candidates are scored against these." : undefined}
                />
                <Chips label="Nice to have" items={criteria.niceToHaves} />
              </>
            )}
            <Chips label="Tools & platforms" items={list(bp.tools_platforms)} />
            <Chips label="Certifications" items={list(bp.certifications)} />
            <Chips label="Dealbreakers" items={list(bp.dealbreakers)} />
            <Chips label="Target countries" items={list(bp.geography?.target_countries)} />
          </div>

          {list(bp.responsibilities).length > 0 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Responsibilities</p>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {list(bp.responsibilities).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(bp.screening_questions) && bp.screening_questions.length > 0 && (
            <div className="space-y-2">
              <SectionEdit
                label={`Screening questions (${bp.screening_questions.length})`}
                step={BLUEPRINT_SECTION_STEP.screening}
                editTo={editTo}
              />
              <ul className="space-y-2 text-sm">
                {bp.screening_questions.map((q: AnyRow, i: number) => (
                  <li
                    key={`${i}-${q?.question}`}
                    className="rounded-md border p-3"
                    data-origin={entryOrigin(q)}
                  >
                    <p>{q?.question}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {/* QA 18 Dec round 3, #3: the client's own questions are
                          kept by the blueprint and say so. */}
                      {entryOrigin(q) === "client" && (
                        <Badge variant="outline" data-pill="yours">
                          Yours
                        </Badge>
                      )}
                      {q?.required && <Badge variant="secondary">Required</Badge>}
                      {/* Red is for destructive actions only: neutral with the
                          new look (mission-control.css, data-pill). */}
                      {q?.dealbreaker && (
                        <Badge variant="destructive" data-pill="dealbreaker">
                          Dealbreaker
                        </Badge>
                      )}
                      <Badge variant="outline">{answerTypeLabel(q?.answer_type)}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {bp.sourcing_plan && (
            <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <p className="text-sm font-medium">Sourcing plan</p>
              <Chips label="Target titles" items={list(bp.sourcing_plan.target_titles)} />
              <Chips label="Target company types" items={list(bp.sourcing_plan.target_company_types)} />
              <Chips label="Channels" items={list(bp.sourcing_plan.channels)} />
              {bp.sourcing_plan.outreach_angle && (
                <p className="text-sm text-muted-foreground">{bp.sourcing_plan.outreach_angle}</p>
              )}
            </div>
          )}

          {(list(bp.open_questions).length > 0 || list(bp.assumptions).length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {list(bp.open_questions).length > 0 && (
                <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4">
                  <p className="text-sm font-medium">Worth confirming</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {list(bp.open_questions).map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              {list(bp.assumptions).length > 0 && (
                <div className="space-y-2 rounded-lg border p-4">
                  <p className="text-sm font-medium">Assumptions we made</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {list(bp.assumptions).map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <footer className="flex flex-wrap items-center gap-3 border-t pt-3 text-xs text-muted-foreground">
            {position?.jd_file_name && (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" aria-hidden />
                {position.jd_file_name}
              </span>
            )}
            {position?.company_research?.ok && (
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" aria-hidden />
                Company website reviewed
              </span>
            )}
            {typeof bp.confidence?.overall === "number" && (
              <span>Confidence {Math.round(bp.confidence.overall * 100)}%</span>
            )}
            {position?.blueprint_generated_at && (
              <span>Prepared {formatDateTime(position.blueprint_generated_at)}</span>
            )}
          </footer>

          {/* The one confirmation, directly under what it confirms (QA F-35). */}
          {awaitingReview && onConfirm && !readOnly && (
            <div
              className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
              data-testid="blueprint-confirm-row"
            >
              <p className="text-sm">
                Everything above right? Confirm and sourcing can start. You can still edit any answer later.
              </p>
              <Button onClick={onConfirm} disabled={confirming} data-testid="confirm-blueprint">
                {confirming ? "Confirming…" : "Looks right, start sourcing"}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
      )}
    />
  );
}
