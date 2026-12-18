import { Link } from "@tanstack/react-router";
import { candidateLineFor } from "@/lib/client-fit-presentation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { plural } from "@/lib/format/plural";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { DealbreakerWarnings } from "@/components/client/dealbreaker-warning";
import { UnicornMarker } from "@/components/unicorn-marker";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { isUnicornMatch } from "@/lib/scoring/bands";
import {
  publishedScore,
  publishedScoreDisplay,
  scoreVoidedByUnreadableCv,
} from "@/lib/scoring/published-score";
import { type MatchStage } from "@/lib/client-match-stage";
import { KANBAN_COLUMNS, STAGE_GRAPH, STAGE_LABELS } from "./constants";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

function cardHeadline(m: AnyRow): string {
  // One resolver, shared with the candidate card and the compact list. This
  // copy read `headline` straight off the profile row rather than the resolved
  // DTO field, so the board and the list could describe one person differently
  // — and a stored headline of the literal word "Candidate" survived both the
  // ?? and the truthiness test beneath it (audit 1 Sep, F38).
  return candidateLineFor({
    headline: m.candidate_profiles?.headline ?? null,
    current_role: m.candidate_profiles?.current_role ?? null,
    current_company: m.candidate_profiles?.current_company ?? null,
    years_experience: m.candidate_profiles?.years_experience ?? null,
    location: m.candidate_profiles?.location ?? null,
  });
}

/** True while a scroll row has content past its right edge (2px slack for rounding). Pure, for tests. */
export function hasMoreToRight(el: { scrollLeft: number; scrollWidth: number; clientWidth: number }): boolean {
  return el.scrollWidth - el.clientWidth - el.scrollLeft > 2;
}

export function PipelineBoard({
  matches,
  byStage,
  canEdit,
  dragOver,
  setDragOver,
  movePending,
  pendingMatchId = null,
  attemptMove,
  showRole,
  emptyHint,
}: {
  matches: AnyRow[];
  byStage: Record<string, AnyRow[]>;
  canEdit: boolean;
  dragOver: MatchStage | null;
  setDragOver: (updater: MatchStage | null | ((c: MatchStage | null) => MatchStage | null)) => void;
  movePending: boolean;
  /**
   * The one card currently being saved. Only its own control is disabled —
   * `movePending` is board-wide, so using it here greyed out every "Change
   * stage" button on every card for the length of one request and made a board
   * that had already updated optimistically look frozen.
   */
  pendingMatchId?: string | null;
  attemptMove: (matchId: string, from: MatchStage, to: MatchStage) => void;
  showRole?: boolean;
  emptyHint?: string;
}) {
  const experienceV2 = useClientExperienceV2();
  // Sideways scroll cue (switch on): shown only while columns sit past the
  // right edge, so a board that fits carries no fade.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [moreToRight, setMoreToRight] = useState(false);
  const updateScrollCue = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setMoreToRight(hasMoreToRight(el));
  }, []);
  useEffect(() => {
    updateScrollCue();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateScrollCue);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollCue, matches.length]);
  return (
    // contain: inline-size — the board never widens the page column it sits
    // in, so the row scrolls sideways instead of the last column being
    // clipped by the page (round 3: Hired clipped at 1150).
    <section aria-label="Candidates by stage" className="w-full min-w-0 max-w-full [contain:inline-size]">
      {/* Switch on (QA 18 Dec round 3, board): the page already has its
          "Candidates" heading and total, and every column header carries its
          own count, so this second heading is for screen readers only. */}
      {experienceV2 ? (
        <h2 className="sr-only">Candidates by stage, {plural(matches.length, "candidate")}</h2>
      ) : (
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold">Candidates by stage</h2>
        <div className="text-xs text-muted-foreground">
          <Users className="inline h-3.5 w-3.5 mr-1" />
          {plural(matches.length, "candidate")}
        </div>
      </div>
      )}
      {/* Six columns side by side only with room for each (QA M4: at 1150px
          beside the sidebar they clipped "SHORTLISTE" and "Exceptiona"). From
          lg the columns keep a minimum width and the row scrolls sideways.
          QA 18 Dec (finding 4): a fade on the right edge says there is more,
          shown only while it truly overflows. Round 2 (item 11): at 1440px the
          content column is ~1,073px and 6 × 11rem + gaps needed 1,116px, so
          the minimum is 10rem (6 × 160 + 5 × 12 = 1,020px) and the headers
          and fit pills use short words. */}
      <div className="relative">
      <div
        ref={scrollRef}
        onScroll={updateScrollCue}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-[minmax(10rem,1fr)] lg:overflow-x-auto lg:overscroll-x-contain lg:pb-2"
        // Switch on: columns snap as the row scrolls, and column headers
        // stay put while a long column scrolls (mission-control.css).
        data-mc-board={experienceV2 ? "true" : undefined}
        role="list"
        aria-label="Candidates by stage"
      >
        {KANBAN_COLUMNS.map((col) => {
          const isDropTarget = dragOver === col.key;
          return (
            <div
              key={col.key}
              role="listitem"
              data-testid="pipeline-column"
              data-stage={col.key}
              aria-label={`${col.label} column, ${byStage[col.key].length} candidates`}
              className={`rounded-lg p-2 transition-colors sm:min-h-[280px] ${
                isDropTarget ? "bg-primary/10 ring-2 ring-primary" : "bg-muted/40"
              }`}
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                setDragOver(col.key);
              }}
              onDragLeave={() => setDragOver((c) => (c === col.key ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                if (!canEdit) return;
                const matchId = e.dataTransfer.getData("text/match-id");
                const from = e.dataTransfer.getData("text/from-stage") as MatchStage;
                if (matchId && from) attemptMove(matchId, from, col.key);
              }}
            >
              <div
                className="flex items-start justify-between gap-2 px-1 mb-2 select-none pointer-events-none"
                data-mc-board-head="true"
              >
                <div
                  className="min-w-0 text-xs font-medium uppercase tracking-wide [overflow-wrap:normal] [word-break:keep-all]"
                  title={col.short ? col.label : undefined}
                >
                  {col.short ?? col.label}
                </div>
                <div className="shrink-0 rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                  {byStage[col.key].length}
                </div>
              </div>
              <div className="space-y-2">
                {byStage[col.key].map((m) => {
                  const from = col.key;
                  const allowed = STAGE_GRAPH[from] ?? [];
                  return (
                    <div
                      key={m.id}
                      data-testid="pipeline-card"
                      data-match-id={m.id}
                      data-stage={from}
                      draggable={canEdit && pendingMatchId !== m.id}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/match-id", m.id);
                        e.dataTransfer.setData("text/from-stage", from);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      className={`rounded border bg-card p-3 ${
                        canEdit ? "cursor-grab active:cursor-grabbing" : ""
                      }`}
                    >
                      {/* The card itself is draggable; keep the name link out of the
                          drag/selection layer so a plain click still navigates. */}
                      <Link
                        to="/client/candidates/$id"
                        params={{ id: m.id }}
                        draggable={false}
                        onDragStart={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        className="relative z-10 block text-sm font-medium hover:underline"
                      >
                        {m.candidate_profiles?.full_name ?? "Candidate"}
                        {/* The standout marker beside the name, as on the
                            Candidates list and the candidate page. Same rule
                            and same voiding as the badge below: published
                            score of 95 or more, never from an unreadable CV. */}
                        <UnicornMarker
                          unicorn={isUnicornMatch({
                            score: scoreVoidedByUnreadableCv(m)
                              ? null
                              : publishedScore(m.score_runs),
                            hired: m.stage === "hired",
                          })}
                        />
                      </Link>
                      <div className="text-xs text-muted-foreground truncate">
                        {cardHeadline(m)}
                      </div>
                      {showRole && (
                        <div className="text-xs font-medium text-primary truncate mt-1">
                          {m.position?.title ?? m.positions?.title ?? "Role"}
                        </div>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {/* This passes the RUN, which carries no
                            processing_state, so the resolver cannot void it
                            for us — the match does. A client must not be shown
                            a number, or a unicorn, derived from a CV that
                            produced no readable text (audit #8, TF8-01). */}
                        <CandidateScoreBadge
                          score={
                            scoreVoidedByUnreadableCv(m)
                              ? null
                              : publishedScoreDisplay(m.score_runs)
                          }
                          fitLabel={
                            scoreVoidedByUnreadableCv(m) ? null : (m.score_runs?.fit_label ?? null)
                          }
                          unicorn={isUnicornMatch({
                            // The published number, so a human-adjusted score
                            // reads the same here as on the candidate page.
                            score: scoreVoidedByUnreadableCv(m)
                              ? null
                              : publishedScore(m.score_runs),
                            hired: m.stage === "hired",
                          })}
                          hideEvidenceChip
                          compact={experienceV2}
                        />
                        {/* Switch on (Screen 8): the intro video chip. */}
                        {experienceV2 && m.has_intro_video ? (
                          <span className="mc-mini-chip">Intro video</span>
                        ) : null}
                      </div>

                      <DealbreakerWarnings
                        warnings={m.dealbreaker_warnings}
                        score={publishedScoreDisplay(m.score_runs)}
                      />
                      {canEdit && allowed.length > 0 && (
                        // A small menu, so the card is not mostly button (fix brief B3).
                        <div className="mt-1 flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground"
                                disabled={pendingMatchId === m.id}
                                aria-label={`Change stage for ${m.candidate_profiles?.full_name ?? "candidate"}`}
                                title="Change stage"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel className="text-xs text-muted-foreground">
                                Move to
                              </DropdownMenuLabel>
                              {allowed.map((to) => (
                                <DropdownMenuItem
                                  key={to}
                                  onSelect={() => attemptMove(m.id, from, to)}
                                >
                                  {STAGE_LABELS[to]}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                  );
                })}
                {byStage[col.key].length === 0 && (
                  <div className="text-xs text-muted-foreground px-1 py-4 text-center">
                    {emptyHint ?? "Empty"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {experienceV2 && moreToRight ? (
        <div
          aria-hidden="true"
          data-testid="board-scroll-cue"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-12 bg-gradient-to-l from-background to-transparent lg:block"
        />
      ) : null}
      </div>
    </section>
  );
}
