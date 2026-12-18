// Job-quality indicator: names the missing decision-critical information
// instead of showing an arbitrary completeness percentage.
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getRequisitionQuality } from "@/lib/requisition.functions";
import {
  BRIEF_COMPLETE_SUMMARY,
  READY_TO_SUBMIT_SUMMARY,
  assessJobQuality,
  isDraftLikeStatus,
} from "@/lib/requisition-schema";
import type { QualityGap, QualityInput } from "@/lib/requisition-schema";
import { fixActionLabel } from "@/lib/positions/fix-label";
import { ReadinessChecklist } from "@/components/client/mission/readiness-checklist";

const TONE: Record<string, string> = {
  not_scoreable: "border-destructive/40 bg-destructive/5",
  scoreable_with_gaps: "border-amber-500/40 bg-amber-500/5",
  decision_ready: "border-emerald-500/40 bg-emerald-500/5",
};

type EditTarget = { to: string; positionId: string };

function GapList({
  title,
  gaps,
  onJumpToStep,
  editTo,
}: {
  title: string;
  gaps: QualityGap[];
  onJumpToStep?: (step: number) => void;
  editTo?: EditTarget;
}) {
  if (gaps.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="space-y-1.5">
        {gaps.map((g) => (
          <li key={g.id} className="flex flex-wrap items-start justify-between gap-2 text-sm">
            <span className="min-w-0">
              <span className="font-medium">{g.label}</span>
              <span className="block text-xs text-muted-foreground">{g.why}</span>
            </span>
            {g.step && onJumpToStep ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => onJumpToStep(g.step!)}>
                {fixActionLabel(g.label)}
              </Button>
            ) : g.step && editTo ? (
              <Button asChild size="sm" variant="ghost">
                <Link
                  to={editTo.to}
                  params={{ id: editTo.positionId }}
                  search={{ step: g.step } as never}
                >
                  Fix this
                </Link>
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The one-line summary when the editor's validate() lists a different number
 * of blockers than the assessment (it adds "Pick one" choices and the notices).
 */
export function blockingSummary(n: number, draftLike: boolean): string {
  if (n === 0) return draftLike ? READY_TO_SUBMIT_SUMMARY : BRIEF_COMPLETE_SUMMARY;
  if (draftLike)
    return `${n} required answer${n === 1 ? "" : "s"} still missing — you can keep editing, but you can't submit this role yet.`;
  return `${n} answer${n === 1 ? "" : "s"} sourcing needs ${n === 1 ? "is" : "are"} still missing — add ${n === 1 ? "it" : "them"} to keep the brief complete.`;
}

export function JobQualityPanel({
  positionId,
  onJumpToStep,
  compact,
  editTo,
  draft,
  onReadiness,
  quiet,
  variant = "panel",
  onFixGap,
  items,
}: {
  positionId: string;
  onJumpToStep?: (step: number) => void;
  compact?: boolean;
  editTo?: EditTarget;
  /**
   * Unsaved draft values from an open editor. When present, the checklist is
   * recomputed from the same pure assessment against the draft, so a field the
   * user just set clears its entry without waiting for a save.
   */
  draft?: Partial<QualityInput>;
  /**
   * Reported from the same assessment the checklist renders, so a submit
   * control can be gated on exactly the items marked "Required to submit".
   */
  onReadiness?: (v: { blocking: QualityGap[]; summary: string }) => void;
  /**
   * A role being created right now: nothing is "missing" before the client
   * has had a chance to answer. Neutral colours and a plain heading until
   * they press Continue or Deploy (QA 17 Dec: red box on an untouched step 1).
   */
  quiet?: boolean;
  /**
   * "checklist": the calm readiness list (one line per missing item, a "Fix"
   * link each) the client experience switch shows instead of the tinted
   * panel (test report 18 Dec, item 4). Same assessment, same gating.
   */
  variant?: "panel" | "checklist";
  /** Checklist "Fix": the item whose field to open. Falls back to onJumpToStep. */
  onFixGap?: (gap: QualityGap) => void;
  /**
   * The role editor's one validate() (QA round 3, spec 3): when given, the
   * list shown is exactly what gates Deploy, so the checklist never says
   * "Ready to deploy" while Deploy is blocked (a one-choice "Pick one").
   */
  items?: readonly QualityGap[];
}) {
  const load = useServerFn(getRequisitionQuality);
  const { data, isLoading } = useQuery({
    queryKey: ["requisition-quality", positionId],
    queryFn: () => load({ data: { id: positionId } }),
  });

  const view = useMemo(() => {
    if (!data) return null;
    const merged = { ...data.input, ...draft } as QualityInput;
    
    // Ensure open_worldwide from the position object is considered if not in draft
    if (draft?.open_worldwide === undefined && (data.input as any).open_worldwide !== undefined) {
      merged.open_worldwide = (data.input as any).open_worldwide;
    }

    return { ...assessJobQuality(merged), input: merged };
  }, [data, draft]);

  useEffect(() => {
    if (!view || !onReadiness) return;
    onReadiness({ blocking: view.blocking, summary: view.summary });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  if (isLoading || !view) {
    return <p className="text-sm text-muted-foreground">Checking job quality…</p>;
  }

  const blocking = items ?? view.blocking;
  const notReady = blocking.length > 0;
  const summary =
    items && items.length !== view.blocking.length
      ? blockingSummary(items.length, isDraftLikeStatus(view.input.status))
      : view.summary;

  if (variant === "checklist") {
    return (
      <ReadinessChecklist
        blocking={blocking}
        summary={summary}
        quiet={quiet && notReady}
        live={!isDraftLikeStatus(view.input.status)}
        onFix={
          onFixGap ?? (onJumpToStep ? (g) => (g.step ? onJumpToStep(g.step) : undefined) : undefined)
        }
      />
    );
  }

  return (
    <div
      className={`rounded-md border p-3 ${
        quiet && notReady
          ? "border-border bg-muted/40"
          : TONE[notReady ? "not_scoreable" : view.readiness]
      }`}
    >
      <p className="text-sm font-medium">{quiet && notReady ? "Before you deploy" : summary}</p>
      {!compact && (
        <div className="mt-3 space-y-3">
          {/* Blocking only. The panel used to list all three groups, so a role
              with ONE required answer outstanding showed eight items with
              "Fix ..." beside each — seven of which nothing depends on. A
              checklist that mixes what you must do with what you could do
              stops reading as a checklist, and the one thing actually holding
              up the role gets lost among the suggestions. */}
          <GapList
            title={isDraftLikeStatus(view.input.status) ? "Required to submit" : "Needed to keep sourcing"}
            gaps={[...blocking]}
            onJumpToStep={onJumpToStep}
            editTo={editTo}
          />
        </div>
      )}
    </div>
  );
}

