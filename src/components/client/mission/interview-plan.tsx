import { memo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ClipboardCopy, Info, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import type { InterviewQuestion } from "@/lib/client-fit-presentation";
import { buildValidationList, type ValidationItem } from "@/lib/client/validation-list";
import { SectionCard } from "@/components/client/candidate-detail/shared";

/**
 * The Interview tab with the client experience switch on: ONE list.
 *
 * Today the same gap was read three times — "What holds it back" on the score,
 * "To check", and the interview guide (QA 17 Dec). Here each gap appears once,
 * with the question that tests it underneath; questions for requirements that
 * are not a gap follow under "Also worth asking". The copy button copies the
 * whole plan in the same order.
 */

export type PlanEntry = {
  item: ValidationItem | null;
  questions: InterviewQuestion[];
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Pure: gaps first, each with its questions; then the remaining questions. */
export function buildInterviewPlan(
  items: ValidationItem[],
  guide: InterviewQuestion[],
): { gaps: PlanEntry[]; more: InterviewQuestion[] } {
  const used = new Set<string>();
  const gaps: PlanEntry[] = items.map((item) => {
    const qs = item.label
      ? guide.filter((q) => !used.has(q.id) && norm(q.requirement_label) === norm(item.label!))
      : [];
    for (const q of qs) used.add(q.id);
    return { item, questions: qs };
  });
  return { gaps, more: guide.filter((q) => !used.has(q.id)) };
}

export function planToText(plan: { gaps: PlanEntry[]; more: InterviewQuestion[] }): string {
  const q = (x: InterviewQuestion) =>
    `  • ${x.question}` + (x.followUp ? `\n    Follow-up: ${x.followUp}` : "");
  const parts: string[] = [];
  if (plan.gaps.length) {
    parts.push("To confirm");
    for (const g of plan.gaps) {
      const head = g.item?.label ? `${g.item.label} — ${g.item.sentence}` : (g.item?.sentence ?? "");
      parts.push(`- ${head}` + (g.questions.length ? `\n${g.questions.map(q).join("\n")}` : ""));
    }
  }
  if (plan.more.length) {
    parts.push("", "Also worth asking");
    for (const x of plan.more) parts.push(`${q(x)}\n    Why: ${x.why}`);
  }
  return parts.join("\n");
}

export const InterviewPlan = memo(function InterviewPlan({ candidate }: { candidate: ClientCandidateDTO }) {
  const [copied, setCopied] = useState(false);
  const items =
    candidate.stage === "hired" ? [] : buildValidationList(candidate.requirement_rows, candidate.concerns);
  const plan = buildInterviewPlan(items, candidate.interview_guide);
  if (plan.gaps.length === 0 && plan.more.length === 0) return null;

  const copy = () => {
    navigator.clipboard.writeText(planToText(plan)).then(() => {
      setCopied(true);
      toast.success("Interview plan copied");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <SectionCard
      title="Interview plan"
      icon={<MessageSquare className="h-4 w-4" />}
      description="What to confirm before a hiring decision, and the question that tests each point."
      action={
        <Button variant="ghost" size="sm" onClick={copy} aria-label="Copy interview plan">
          {copied ? (
            <>
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Copied
            </>
          ) : (
            <>
              <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Copy guide
            </>
          )}
        </Button>
      }
    >
      {plan.gaps.length > 0 && (
        <div data-plan="confirm">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">To confirm</h3>
          <ol className="space-y-3">
            {plan.gaps.map((g, i) => (
              <li
                key={g.item?.id ?? i}
                className={cn(
                  "rounded-md border p-3 text-sm",
                  g.item?.tone === "warning" ? "taas-bd-warning taas-bg-warning-soft" : "bg-muted/30",
                )}
              >
                <p className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    {g.item?.label ? (
                      <>
                        <strong className="font-medium">{g.item.label}</strong> — {g.item.sentence}
                      </>
                    ) : (
                      g.item?.sentence
                    )}
                  </span>
                </p>
                {g.questions.map((q) => (
                  <div key={q.id} className="mt-2 border-l-2 border-primary/40 pl-3">
                    <p className="font-medium">Ask: {q.question}</p>
                    {q.followUp && <p className="mt-1 text-xs text-muted-foreground">Follow-up: {q.followUp}</p>}
                  </div>
                ))}
              </li>
            ))}
          </ol>
        </div>
      )}
      {plan.more.length > 0 && (
        <div className={plan.gaps.length > 0 ? "mt-5" : undefined} data-plan="more">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Also worth asking
          </h3>
          <ol className="space-y-3">
            {plan.more.map((q, i) => (
              <li key={q.id} className="rounded-md border bg-background/40 p-3">
                <p className="text-sm font-medium">
                  <span className="mr-2 text-muted-foreground">{i + 1}.</span> {q.question}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground/70">Why: </span>
                  {q.why}
                </p>
                {q.followUp && <p className="mt-2 text-xs text-muted-foreground">Follow-up: {q.followUp}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </SectionCard>
  );
});
