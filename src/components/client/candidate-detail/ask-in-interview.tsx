import { memo } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";

/**
 * The first questions of this candidate's interview guide, near the top of the
 * profile (dashboard v2). The full guide, with the reason behind each question
 * and the follow-ups, stays on the Interview tab.
 */
export const AskInInterview = memo(function AskInInterview({
  candidate,
  onOpenGuide,
  limit = 3,
}: {
  candidate: ClientCandidateDTO;
  onOpenGuide: () => void;
  limit?: number;
}) {
  const guide = candidate.interview_guide ?? [];
  if (guide.length === 0) return null;
  const shown = guide.slice(0, limit);
  return (
    <section aria-labelledby="ask-heading" className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ask-heading" className="flex items-center gap-2 text-sm font-semibold">
          <MessageSquare className="h-4 w-4 text-muted-foreground" aria-hidden />
          Ask in interview
        </h2>
        <Button variant="ghost" size="sm" className="h-8" onClick={onOpenGuide}>
          {guide.length > shown.length ? `All ${guide.length} questions` : "Open guide"}
        </Button>
      </div>
      <ol className="mt-2 space-y-2 text-sm">
        {shown.map((q, i) => (
          <li key={q.id} className="flex gap-2" title={q.why ? `Why: ${q.why}` : undefined}>
            <span className="text-muted-foreground tabular-nums">{i + 1}.</span>
            <span className="min-w-0">{q.question}</span>
          </li>
        ))}
      </ol>
    </section>
  );
});
