import { memo, useId, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, CornerLeftUp, Pause, Play, RotateCcw } from "lucide-react";
import { offer } from "@/config/offer";
import { cn } from "@/lib/utils";
import {
  BRIEF_CHIPS,
  DECISION_CHIPS,
  EXAMPLE_LABEL,
  FAMILIES,
  FOUNDATION_DOTS,
  FOUNDATION_LINE,
  FUNNEL,
  LOOP_LINE,
  NAMED_CHANNELS,
  RUN_FLOW_STAGES,
  SCORE_CAPTION,
  SIGNED_AT,
  SIGNED_ROWS,
  SIGNED_WHAT,
  UNNAMED_CHANNEL_COUNT,
  type RunFlowStage,
  type RunFlowStageId,
} from "@/components/marketing/run-flow/run-flow-stages";
import { RUN_FLOW_DURATION_MS, cue } from "@/components/marketing/run-flow/run-flow-timeline";
import { useRunFlowPlayer } from "@/components/marketing/run-flow/use-run-flow-player";

/**
 * RunFlow: one role from brief to decision, as a single diagram.
 *
 * Six stage cards (A to F), the feedback loop from your decision back into
 * Broadcast, and the talent foundation underneath. Horizontal from 1024px,
 * vertical below. The drawing is one `role="img"` with a written title; the
 * same content is a screen-reader list beside it, and the controls sit
 * outside the image so they stay reachable.
 *
 * Server render, no-JS, print and reduced motion all show the final frame.
 * Everything it says comes from config and the representative fixtures.
 */
export type RunFlowProps = {
  /** full: every signed row. compact: three rows and "and N more". */
  variant?: "full" | "compact";
  /** autoplay plays once when scrolled into view; static never animates. */
  mode?: "autoplay" | "static";
  /** Unique per page, for ids. */
  idPrefix: string;
  className?: string;
};

const COMPACT_ROWS = 3;
const MAX_FUNNEL = Math.max(...FUNNEL.map((f) => f.count));
const nf = new Intl.NumberFormat("en-US");

function funnelWidth(count: number): string {
  // Log scale: thousands and tens both stay readable on one card.
  const w = Math.log10(Math.max(1, count)) / Math.log10(MAX_FUNNEL);
  return `${Math.max(8, Math.round(w * 100))}%`;
}

function RunFlowImpl({ variant = "full", mode = "autoplay", idPrefix, className }: RunFlowProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const player = useRunFlowPlayer(rootRef, mode === "autoplay");
  const [selected, setSelected] = useState<RunFlowStageId | null>(null);
  const uid = useId();
  const titleId = `${idPrefix}-title-${uid}`;
  const detailId = `${idPrefix}-detail-${uid}`;

  const active = player.stage ?? selected;
  const selectedStage = RUN_FLOW_STAGES.find((s) => s.id === selected) ?? null;
  const motion = player.status !== "static";
  const playing = player.status === "playing";

  const rows = variant === "compact" ? SIGNED_ROWS.slice(0, COMPACT_ROWS) : SIGNED_ROWS;
  const moreRows = SIGNED_ROWS.length - rows.length;

  return (
    <figure
      ref={rootRef}
      data-rf-root=""
      data-testid="run-flow"
      data-status={player.status}
      className={cn("run-flow relative", className)}
      aria-labelledby={titleId}
    >
      {/* The one clock every cue is measured against. */}
      <span
        data-rf-clock=""
        aria-hidden
        className="rf-clock"
        style={{ animationDuration: `${RUN_FLOW_DURATION_MS}ms` }}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center rounded-full border border-[color:var(--rule-2)] px-2.5 py-0.5 text-xs font-medium text-[color:var(--slate)]">
          {EXAMPLE_LABEL}
        </span>
        <div className="flex min-h-11 items-center gap-1" data-print-hide="">
          {motion ? (
            <>
              <ControlButton label="Previous stage" onClick={() => player.step(-1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </ControlButton>
              {player.status === "done" ? (
                <ControlButton label="Replay" onClick={player.replay} wide>
                  <RotateCcw className="h-4 w-4" aria-hidden />
                  <span>Replay</span>
                </ControlButton>
              ) : (
                <ControlButton
                  label={playing ? "Pause" : "Play"}
                  onClick={playing ? player.pause : player.play}
                  wide
                >
                  {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                  <span>{playing ? "Pause" : "Play"}</span>
                </ControlButton>
              )}
              <ControlButton label="Next stage" onClick={() => player.step(1)}>
                <ChevronRight className="h-4 w-4" aria-hidden />
              </ControlButton>
            </>
          ) : null}
        </div>
      </div>

      <div role="img" aria-labelledby={titleId} className="rf-image">
        <p id={titleId} className="sr-only">
          How one role runs: {RUN_FLOW_STAGES.map((s) => `${s.letter}, ${s.title}`).join("; ")}. {LOOP_LINE}{" "}
          {FOUNDATION_LINE}
        </p>

        <ol className="rf-track grid gap-3 lg:grid-cols-6 lg:gap-0" aria-hidden>
          {RUN_FLOW_STAGES.map((stage, i) => (
            <li key={stage.id} className="rf-cell relative flex flex-col lg:pr-3 lg:last:pr-0">
              {i > 0 ? <Connector id={stage.id} /> : null}
              <StageCard stage={stage} active={active === stage.id}>
                <StageBody id={stage.id} rows={rows} moreRows={moreRows} />
              </StageCard>
            </li>
          ))}
        </ol>

        {/* Your decision feeds the next batch: F back to C. */}
        <div className="rf-loop mt-3 hidden lg:grid lg:grid-cols-6" aria-hidden>
          <div
            {...cue("loop-0")}
            className="rf-loop-arc col-start-3 col-end-7 mx-[8%] h-6 rounded-b-[var(--r-3)] border-x-2 border-b-2 border-dashed border-[color:var(--blue-600)]"
          />
          <p {...cue("loop-1")} className="col-start-3 col-end-7 mt-2 text-center text-sm font-medium text-[color:var(--blue-700)]">
            {LOOP_LINE}
          </p>
        </div>
        <p
          {...cue("loop-1")}
          className="mt-3 flex items-center gap-2 text-sm font-medium text-[color:var(--blue-700)] lg:hidden"
          aria-hidden
        >
          <CornerLeftUp className="h-4 w-4 shrink-0" aria-hidden />
          {LOOP_LINE}
        </p>

        <div
          {...cue("foundation")}
          className="mt-4 flex flex-col gap-3 rounded-[var(--r-3)] bg-[color:var(--blue-50)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          aria-hidden
        >
          <p className="text-sm text-[color:var(--ink)]">{FOUNDATION_LINE}</p>
          <div className="flex shrink-0 gap-2">
            {FOUNDATION_DOTS.map((d, i) => (
              <span
                key={d}
                {...cue(`dot-${i}`)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--white)] px-2.5 py-1 text-xs font-medium text-[color:var(--blue-700)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--blue-600)]" />
                {d}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ol className="sr-only">
        {RUN_FLOW_STAGES.map((s) => (
          <li key={s.id}>
            {s.letter}. {s.title}
            {s.clock ? `, ${s.clock}` : ""}. {s.who}. {s.summary}
          </li>
        ))}
      </ol>

      <div className="mt-5" data-print-hide="">
        <p className="text-sm font-medium text-[color:var(--slate)]" id={`${detailId}-label`}>
          Open a stage
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={`${detailId}-label`}>
          {RUN_FLOW_STAGES.map((s) => {
            const on = selected === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-expanded={on}
                aria-controls={detailId}
                onClick={() => setSelected(on ? null : s.id)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-[var(--r-2)] border px-3 text-sm font-medium transition-colors duration-[var(--taas-motion-instant)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue-600)]",
                  on
                    ? "border-[color:var(--blue-600)] bg-[color:var(--blue-50)] text-[color:var(--blue-800)]"
                    : "border-[color:var(--rule-2)] bg-[color:var(--white)] text-[color:var(--ink)] hover:border-[color:var(--blue-600)]",
                )}
              >
                <span className="num text-[color:var(--faint)]">{s.letter}</span>
                {s.short}
              </button>
            );
          })}
        </div>
        <div id={detailId} aria-live="polite">
          {selectedStage ? (
            <div className="mt-3 rounded-[var(--r-3)] border border-[color:var(--rule)] bg-[color:var(--white)] p-4 sm:p-5">
              <p className="text-xs font-medium text-[color:var(--faint)]">
                {selectedStage.letter} · {selectedStage.who}
                {selectedStage.clock ? <span className="num"> · {selectedStage.clock}</span> : null}
              </p>
              <p className="mt-1 text-base font-semibold text-[color:var(--ink)]">{selectedStage.title}</p>
              <p className="mt-1 max-w-[68ch] text-[15px] leading-relaxed text-[color:var(--slate)]">{selectedStage.detail}</p>
            </div>
          ) : null}
        </div>
      </div>
    </figure>
  );
}

export const RunFlow = memo(RunFlowImpl);

function ControlButton({
  label,
  onClick,
  wide,
  children,
}: {
  label: string;
  onClick: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={wide ? undefined : label}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-1.5 rounded-[var(--r-2)] border border-[color:var(--rule-2)] bg-[color:var(--white)] text-sm font-medium text-[color:var(--ink)] transition-colors duration-[var(--taas-motion-instant)] hover:border-[color:var(--blue-600)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue-600)]",
        wide ? "min-w-[96px] px-3" : "w-11",
      )}
    >
      {children}
    </button>
  );
}

function Connector({ id }: { id: RunFlowStageId }) {
  return (
    <span
      {...cue(`conn-${id}`)}
      className="rf-conn pointer-events-none absolute bg-[color:var(--blue-600)]"
      aria-hidden
    />
  );
}

function StageCard({ stage, active, children }: { stage: RunFlowStage; active: boolean; children: ReactNode }) {
  return (
    <div
      {...cue(`card-${stage.id}`)}
      data-active={active ? "true" : undefined}
      className={cn(
        "rf-card flex h-full flex-col rounded-[var(--r-3)] border bg-[color:var(--white)] p-3.5 transition-[border-color,box-shadow] duration-[var(--taas-motion-base)]",
        active ? "border-[color:var(--blue-600)] shadow-[0_0_0_1px_var(--blue-600)]" : "border-[color:var(--rule)]",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="num text-xs font-semibold text-[color:var(--blue-700)]">{stage.letter}</span>
        {stage.clock ? <span className="num text-xs text-[color:var(--faint)]">{stage.clock}</span> : null}
      </div>
      <p className="mt-1 text-[15px] font-semibold leading-tight text-[color:var(--ink)]">{stage.title}</p>
      <p className="mt-0.5 text-xs text-[color:var(--slate)]">{stage.who}</p>
      <div className="mt-3 flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function Chip({ k, children, strong }: { k?: string; children: ReactNode; strong?: boolean }) {
  return (
    <span
      {...(k ? cue(k) : {})}
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        strong
          ? "border-[color:var(--blue-600)] bg-[color:var(--blue-50)] text-[color:var(--blue-800)]"
          : "border-[color:var(--rule-2)] text-[color:var(--ink)]",
      )}
    >
      {children}
    </span>
  );
}

function StageBody({
  id,
  rows,
  moreRows,
}: {
  id: RunFlowStageId;
  rows: typeof SIGNED_ROWS;
  moreRows: number;
}) {
  switch (id) {
    case "role":
      return (
        <div className="flex flex-col gap-1.5" aria-hidden>
          <span className="h-1.5 w-4/5 rounded-full bg-[color:var(--rule-2)]" />
          <span className="h-1.5 w-3/5 rounded-full bg-[color:var(--rule)]" />
          <span className="h-1.5 w-2/3 rounded-full bg-[color:var(--rule)]" />
        </div>
      );
    case "brief":
      return (
        <div className="flex flex-wrap gap-1.5">
          {BRIEF_CHIPS.map((c, i) => (
            <Chip key={c} k={`brief-chip-${i}`} strong={i === BRIEF_CHIPS.length - 1}>
              {c}
            </Chip>
          ))}
        </div>
      );
    case "broadcast":
      return (
        <div className="flex flex-col gap-1.5">
          <p className="num text-xs text-[color:var(--slate)]">
            {offer.agents} agents · {offer.channels} channels
          </p>
          <ul className="flex flex-col gap-1">
            {FAMILIES.map((f, i) => (
              <li key={f.name} className="flex items-center gap-2">
                <span {...cue(`beam-${i}`)} className="rf-beam h-0.5 w-4 shrink-0 rounded-full bg-[color:var(--blue-600)]" />
                <span {...cue(`family-${i}`)} className="text-xs leading-snug text-[color:var(--ink)]">
                  {f.name}
                </span>
              </li>
            ))}
          </ul>
          <p {...cue("named")} className="mt-auto pt-1 text-xs leading-snug text-[color:var(--slate)]">
            {NAMED_CHANNELS.join(", ")}
            {UNNAMED_CHANNEL_COUNT > 0 ? ` and ${UNNAMED_CHANNEL_COUNT} more` : ""}
          </p>
        </div>
      );
    case "score":
      return (
        <div className="flex flex-col gap-1.5">
          {FUNNEL.map((f, i) => (
            <div key={f.key}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[color:var(--slate)]">{f.label}</span>
                <span className="num font-medium text-[color:var(--ink)]">{nf.format(f.count)}</span>
              </div>
              <span className="mt-0.5 block h-1.5" style={{ width: funnelWidth(f.count) }}>
                <span {...cue(`funnel-${i}`)} className="rf-grow block h-full rounded-full bg-[color:var(--blue-600)]" />
              </span>
            </div>
          ))}
          <p {...cue("score-caption")} className="mt-auto pt-1 text-xs leading-snug text-[color:var(--slate)]">
            {SCORE_CAPTION}
          </p>
        </div>
      );
    case "signoff":
      return (
        <div className="flex flex-col gap-2">
          <div {...cue("seal")} className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--ink)]" aria-hidden>
              <svg width="14" height="14" viewBox="0 0 26 26" fill="none" className="text-white">
                <path d="M5 13.5l5 5L21 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="flex flex-col">
              <span className="text-xs font-semibold text-[color:var(--ink)]">{SIGNED_WHAT}</span>
              <span className="num text-xs text-[color:var(--slate)]">{SIGNED_AT}</span>
            </span>
          </div>
          <ol className="flex flex-col">
            {rows.map((r, i) => (
              <li
                key={r.ref}
                {...cue(`row-${i}`)}
                className="flex items-baseline justify-between gap-2 border-t border-[color:var(--rule)] py-0.5 text-xs"
              >
                <span className="truncate text-[color:var(--ink)]">
                  <span className="num text-[color:var(--faint)]">{r.rank}.</span> {r.ref}
                </span>
                <span className="num font-medium text-[color:var(--ink)]">{r.score}</span>
              </li>
            ))}
          </ol>
          {moreRows > 0 ? <p className="text-xs text-[color:var(--slate)]">and {moreRows} more</p> : null}
        </div>
      );
    case "decision":
      return (
        <div className="flex flex-col gap-2">
          <div {...cue("decision-chips")} className="flex flex-wrap gap-1.5">
            {DECISION_CHIPS.map((c, i) => (
              <Chip key={c} strong={i === 0}>
                {c}
              </Chip>
            ))}
          </div>
        </div>
      );
  }
}
