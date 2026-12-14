import { Link } from "@tanstack/react-router";
import { KanbanSquare, Loader2, MessageSquare, MoreHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { MatchStage } from "@/lib/client-kpi.server";

// ─── Stage → primary + secondary actions ─────────────────────────────────────

/**
 * What a client can do with a candidate inside TaaSFlow. Interviews, offers
 * and hires are not actions here: they happen directly between the client
 * and the candidate, and the stage is tracked on the candidates board.
 */
export type ActionKey =
  | "shortlist"
  | "request_more_information"
  | "hold"
  | "request_contact_release"
  | "submit_feedback"
  | "not_moving_forward";

export type ActionDef = { key: ActionKey; label: string };

export const COMMON_MORE: ActionDef[] = [
  { key: "request_more_information", label: "Request more information" },
  { key: "hold", label: "Put on hold" },
  { key: "request_contact_release", label: "Request contact details" },
];

/** Shown as its own button beside the stage actions, not in the menu. */
const FEEDBACK_ACTION: ActionDef = { key: "submit_feedback", label: "Give feedback" };

export const ACTIONS_BY_STAGE: Record<
  MatchStage,
  { primary: ActionDef | null; more: ActionDef[] }
> = {
  delivered: {
    primary: { key: "shortlist", label: "Shortlist" },
    more: [...COMMON_MORE, { key: "not_moving_forward", label: "Decline for this role" }],
  },
  shortlisted: {
    primary: null,
    more: [...COMMON_MORE, { key: "not_moving_forward", label: "Decline for this role" }],
  },
  interview_process: {
    primary: null,
    more: [...COMMON_MORE, { key: "not_moving_forward", label: "Decline for this role" }],
  },
  offer: {
    primary: null,
    more: [{ key: "not_moving_forward", label: "Decline for this role" }],
  },
  hired: { primary: null, more: [] },
  not_moving_forward: {
    primary: { key: "shortlist", label: "Re-open — shortlist" },
    more: [],
  },
};

export function ActionArea({
  actions,
  readOnly,
  pending,
  onAct,
  stage,
  matchId,
  pendingKey,
  subject,
  notRecommended = false,
}: {
  actions: { primary: ActionDef | null; more: ActionDef[] };
  readOnly: boolean;
  pending: boolean;
  onAct: (k: ActionKey) => void;
  stage: MatchStage;
  matchId: string;
  pendingKey?: ActionKey | null;
  /** Who/what the actions apply to, e.g. "Maria Santos for Front Desk Lead". */
  subject?: string;
  /** True when the fit band is "Not recommended": evidence leads, not advancing. */
  notRecommended?: boolean;
}) {
  const forSubject = subject ? ` for ${subject}` : "";
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm ring-1 ring-primary/5">
      <div className="mb-3 flex items-center justify-between gap-2">
        {/* The stage is named once, as the chip beside the candidate's name. */}
        <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-foreground/90">
          Stage actions
        </h2>
      </div>
      {stage === "hired" && (
        <p className="mb-3 text-sm text-muted-foreground">Candidate marked as hired. 🎉</p>
      )}
      <div className="flex items-center gap-2">
        {actions.primary && notRecommended ? (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Button asChild className="min-h-11 flex-1">
              <a href="#sec-evidence">Review evidence</a>
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={readOnly || pending}
              onClick={() => onAct(actions.primary!.key)}
            >
              {pendingKey === actions.primary.key ? "Saving…" : actions.primary.label}
            </Button>
            <span className="w-full text-xs text-muted-foreground">
              Not recommended — requirements are not evidenced.
            </span>
          </div>
        ) : actions.primary ? (
          <Button
            className="flex-1 min-h-11"
            disabled={readOnly || pending}
            onClick={() => onAct(actions.primary!.key)}
          >
            {pendingKey === actions.primary.key ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              actions.primary.label
            )}
          </Button>
        ) : null}
        {/* D8: feedback goes to our team, tied to this candidate. It sits beside
            the stage actions on every stage; it never re-scores anyone. */}
        <Button
          variant="outline"
          className="min-h-11"
          disabled={readOnly || pending}
          onClick={() => onAct("submit_feedback")}
        >
          {pendingKey === "submit_feedback" ? "Saving…" : FEEDBACK_ACTION.label}
        </Button>
        {actions.more.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={`More actions${forSubject}`}
                disabled={readOnly}
                className="min-h-11 min-w-11"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {actions.more.map((a, i) => (
                <div key={a.key}>
                  {i > 0 && a.key === "not_moving_forward" && <DropdownMenuSeparator />}
                  <DropdownMenuItem
                    onSelect={() => onAct(a.key)}
                    disabled={pending}
                    className={cn(
                      a.key === "not_moving_forward" && "text-destructive focus:text-destructive",
                    )}
                  >
                    {a.label}
                  </DropdownMenuItem>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {readOnly && (
        <p className="mt-3 text-xs text-muted-foreground">
          Actions unavailable in read-only preview.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
        <Link
          to="/client/candidates"
          search={{ compare: matchId } as never}
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Add to comparison
        </Link>
        <Link
          to="/client/conversations"
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Message team
        </Link>
        {stage !== "hired" && stage !== "not_moving_forward" && (
          <Link
            to="/client/candidates"
            search={{ view: "board" } as never}
            className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            <KanbanSquare className="h-3.5 w-3.5" />
            Track on the board
          </Link>
        )}
      </div>
    </div>
  );
}

// ─── Mobile action bar ───────────────────────────────────────────────────────

export function MobileActionBar({
  actions,
  pending,
  onAct,
  pendingKey,
  subject,
}: {
  actions: { primary: ActionDef | null; more: ActionDef[] };
  pending: boolean;
  onAct: (k: ActionKey) => void;
  pendingKey?: ActionKey | null;
  subject?: string;
}) {
  const forSubject = subject ? ` for ${subject}` : "";
  // Declining is a decision, not an overflow item: it stays on screen at 375px.
  const decline = actions.more.find((a) => a.key === "not_moving_forward") ?? null;
  const rest = actions.more.filter((a) => a.key !== "not_moving_forward");
  if (!actions.primary && !decline) return null;
  return (
    <div
      role="toolbar"
      aria-label={`Candidate actions${forSubject}`}
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 py-3 shadow-[0_-4px_16px_-8px_rgba(0,0,0,0.15)] backdrop-blur lg:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.75rem)" }}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-2">
        {actions.primary && (
          <Button
            className="min-h-11 flex-1"
            disabled={pending}
            onClick={() => onAct(actions.primary!.key)}
          >
            {pendingKey === actions.primary.key ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              actions.primary.label
            )}
          </Button>
        )}
        {decline && (
          <Button
            variant="outline"
            className={cn(
              "min-h-11 text-destructive hover:text-destructive",
              actions.primary ? "shrink-0" : "flex-1",
            )}
            disabled={pending}
            onClick={() => onAct(decline.key)}
          >
            Not a fit
          </Button>
        )}
        {rest.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={`More actions${forSubject}`}
                className="min-h-11 min-w-11 shrink-0"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-56">
              {rest.map((a, i) => (
                <div key={a.key}>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuItem onSelect={() => onAct(a.key)} disabled={pending}>
                    {a.label}
                  </DropdownMenuItem>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
