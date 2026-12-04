/**
 * RunFlow timeline: one table, 12 seconds.
 *
 * Each cue names an element (`data-rf`), the moment it starts and the kind of
 * entrance it makes. The kinds are CSS keyframes in motion.css (rf-*) with
 * durations from the motion tokens, none above `story` (600ms). The player
 * drives them as CSS animations through the Web Animations API, so pausing,
 * seeking and stepping act on one clock.
 */
import type { CSSProperties } from "react";
import type { RunFlowStageId } from "@/components/marketing/run-flow/run-flow-stages";
import { CHANNEL_FAMILIES } from "@/config/channel-agents";
import { PREVIEW_RUN_FUNNEL, SAMPLE_SHORTLIST } from "@/lib/previews/representative-fixtures";

export const RUN_FLOW_DURATION_MS = 12_000;

export type CueKind = "rise" | "draw" | "light" | "fade" | "stamp" | "grow";
export type Cue = { key: string; at: number; kind: CueKind };

/** Start and end of each stage, in ms. Prev/Next step between these. */
export const STAGE_WINDOWS: Record<RunFlowStageId, readonly [number, number]> = {
  role: [0, 600],
  brief: [600, 2400],
  broadcast: [2400, 5000],
  score: [5000, 7400],
  signoff: [7400, 9400],
  decision: [9400, 10_400],
};
export const LOOP_WINDOW = [10_400, 11_200] as const;
export const FOUNDATION_WINDOW = [11_200, RUN_FLOW_DURATION_MS] as const;

const FAMILY_COUNT = CHANNEL_FAMILIES.length;
const FUNNEL_COUNT = PREVIEW_RUN_FUNNEL.length;
const ROW_COUNT = SAMPLE_SHORTLIST.length;

export const RUN_FLOW_CUES: readonly Cue[] = [
  { key: "card-role", at: 0, kind: "rise" },

  { key: "card-brief", at: 600, kind: "rise" },
  { key: "conn-brief", at: 600, kind: "draw" },
  { key: "brief-chip-0", at: 900, kind: "light" },
  { key: "brief-chip-1", at: 1080, kind: "light" },
  { key: "brief-chip-2", at: 1260, kind: "light" },

  { key: "card-broadcast", at: 2400, kind: "rise" },
  { key: "conn-broadcast", at: 2400, kind: "draw" },
  ...Array.from({ length: FAMILY_COUNT }, (_, i): Cue[] => [
    { key: `beam-${i}`, at: 2600 + i * 450, kind: "draw" },
    { key: `family-${i}`, at: 2600 + i * 450, kind: "light" },
  ]).flat(),
  { key: "named", at: 4600, kind: "fade" },

  { key: "card-score", at: 5000, kind: "rise" },
  { key: "conn-score", at: 5000, kind: "draw" },
  ...Array.from({ length: FUNNEL_COUNT }, (_, i): Cue => ({ key: `funnel-${i}`, at: 5100 + i * 400, kind: "grow" })),
  { key: "score-caption", at: 6800, kind: "fade" },

  { key: "card-signoff", at: 7400, kind: "rise" },
  { key: "conn-signoff", at: 7400, kind: "draw" },
  { key: "seal", at: 7600, kind: "stamp" },
  ...Array.from({ length: ROW_COUNT }, (_, i): Cue => ({ key: `row-${i}`, at: 8000 + i * 120, kind: "rise" })),

  { key: "card-decision", at: 9400, kind: "rise" },
  { key: "conn-decision", at: 9400, kind: "draw" },
  { key: "decision-chips", at: 9500, kind: "light" },

  { key: "loop-0", at: 10_400, kind: "fade" },
  { key: "loop-1", at: 10_600, kind: "fade" },

  { key: "foundation", at: 11_200, kind: "fade" },
  { key: "dot-0", at: 11_500, kind: "light" },
  { key: "dot-1", at: 11_700, kind: "light" },
];

const CUE_BY_KEY = new Map(RUN_FLOW_CUES.map((c) => [c.key, c]));

/** Attributes for an animated element: `data-rf`, its kind, and its start as a custom property. */
export function cue(key: string): { "data-rf": CueKind; "data-rf-key": string; style: CSSProperties } {
  const c = CUE_BY_KEY.get(key);
  if (!c) throw new Error(`RunFlow: no cue named ${key}`);
  return { "data-rf": c.kind, "data-rf-key": key, style: { ["--rf-at" as string]: `${c.at}ms` } as CSSProperties };
}

export const STAGE_ORDER: readonly RunFlowStageId[] = ["role", "brief", "broadcast", "score", "signoff", "decision"];

/** The stage playing at time t, or null once the run has finished. */
export function stageAt(t: number): RunFlowStageId | null {
  if (t >= STAGE_WINDOWS.decision[1]) return null;
  let current: RunFlowStageId = "role";
  for (const id of STAGE_ORDER) if (t >= STAGE_WINDOWS[id][0]) current = id;
  return current;
}
