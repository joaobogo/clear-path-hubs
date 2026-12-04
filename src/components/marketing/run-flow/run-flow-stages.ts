/**
 * RunFlow stages: what the diagram says at each stage, all read from config.
 *
 * Stage names B to E are offer.steps (Brief, Broadcast, Score, Sign-off);
 * A and F are the bookends either side of them. Clocks come from
 * RUN_CHAPTERS / PREVIEW_RUN_SIGNED_AT, counts from offer and the channel
 * config, the funnel and the signed rows from the representative fixtures.
 * No number, time or channel name is typed in this folder.
 */
import { CHANNEL_FAMILIES, CHANNELS_NAMED_IN_PUBLIC } from "@/config/channel-agents";
import { offer } from "@/config/offer";
import { PROCESS_STEPS, SHORTLIST_SIZE } from "@/config/offer-facts";
import { RUN_CHAPTERS, clockLabel } from "@/config/run-chapters";
import { SCORING_POINTS, STEP_DETAIL } from "@/content/how-it-works";
import {
  PREVIEW_ROLE,
  PREVIEW_RUN_FUNNEL,
  PREVIEW_RUN_SIGNED_AT,
  REPRESENTATIVE_LABEL,
  SAMPLE_SHORTLIST,
} from "@/lib/previews/representative-fixtures";

export type RunFlowStageId = "role" | "brief" | "broadcast" | "score" | "signoff" | "decision";

export type RunFlowStage = {
  id: RunFlowStageId;
  letter: string;
  title: string;
  /** Short label for the stage buttons. */
  short: string;
  clock: string | null;
  /** Who does the work at this stage. */
  who: "You" | "Agents" | "A senior recruiter";
  /** The click-through card. */
  detail: string;
  /** One sentence for the screen-reader list. */
  summary: string;
};

const [BRIEF, BROADCAST, SCORE, SIGN_OFF] = offer.steps;
const nf = new Intl.NumberFormat("en-US");

export const FUNNEL = PREVIEW_RUN_FUNNEL;
export const FAMILIES = CHANNEL_FAMILIES;
export const NAMED_CHANNELS = CHANNELS_NAMED_IN_PUBLIC;
export const UNNAMED_CHANNEL_COUNT = Math.max(0, offer.channels - CHANNELS_NAMED_IN_PUBLIC.length);
export const SIGNED_AT = PREVIEW_RUN_SIGNED_AT;
export const EXAMPLE_LABEL = REPRESENTATIVE_LABEL;
export const BRIEF_CHIPS = ["Job description", "Blueprint", PREVIEW_ROLE.rubric] as const;
export const DECISION_CHIPS = ["Accept", "Decline"] as const;
export const SCORE_CAPTION = "Every score points at a sentence.";
export const LOOP_LINE = "Your reasons shape the next batch.";
export const FOUNDATION_LINE = "Strong runners-up from one role are brought back in for the next.";
export const FOUNDATION_DOTS = ["Past finalists", "Brought back in"] as const;
export const SIGNED_WHAT = `Top ${SHORTLIST_SIZE} signed off`;

/** "Candidate A1" for "Example candidate A1": the card is already labelled as example data. */
export const SIGNED_ROWS = SAMPLE_SHORTLIST.map((c) => ({
  rank: c.rank,
  ref: c.ref.replace(/^Example candidate/i, "Candidate"),
  score: c.score,
}));

const funnelSentence = FUNNEL.map((f) => `${f.label.toLowerCase()} ${nf.format(f.count)}`).join(", ");

export const RUN_FLOW_STAGES: readonly RunFlowStage[] = [
  {
    id: "role",
    letter: "A",
    title: "A new role comes in",
    short: "New role",
    clock: null,
    who: "You",
    detail: STEP_DETAIL[0]!.you,
    summary: PROCESS_STEPS[0].body,
  },
  {
    id: "brief",
    letter: "B",
    title: BRIEF,
    short: BRIEF,
    clock: clockLabel(RUN_CHAPTERS[0]!.clock),
    who: "You",
    detail: STEP_DETAIL[1]!.you,
    summary: `The job description becomes an approved blueprint: ${PREVIEW_ROLE.rubric.toLowerCase()}.`,
  },
  {
    id: "broadcast",
    letter: "C",
    title: BROADCAST,
    short: BROADCAST,
    clock: clockLabel(RUN_CHAPTERS[1]!.clock),
    who: "Agents",
    detail: STEP_DETAIL[2]!.we,
    summary: `${offer.agents} agents across ${offer.channels} channels in ${CHANNEL_FAMILIES.length} families.`,
  },
  {
    id: "score",
    letter: "D",
    title: SCORE,
    short: SCORE,
    clock: clockLabel(RUN_CHAPTERS[2]!.clock),
    who: "Agents",
    detail: SCORING_POINTS[0]!,
    summary: `Example run: ${funnelSentence}. ${SCORE_CAPTION}`,
  },
  {
    id: "signoff",
    letter: "E",
    title: SIGN_OFF,
    short: SIGN_OFF,
    clock: PREVIEW_RUN_SIGNED_AT,
    who: "A senior recruiter",
    detail: STEP_DETAIL[3]!.we,
    summary: `${SIGNED_WHAT} by a senior recruiter.`,
  },
  {
    id: "decision",
    letter: "F",
    title: "Your decision",
    short: "Decision",
    clock: null,
    who: "You",
    detail: STEP_DETAIL[3]!.you,
    summary: `You accept or decline each candidate. ${LOOP_LINE}`,
  },
];
