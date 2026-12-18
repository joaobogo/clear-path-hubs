import { type MatchStage } from "@/lib/client-match-stage";
import { PIPELINE_STAGE_DISPLAY } from "@/lib/client/stage-display";

/**
 * `label` is the full stage name (accessible names, menus). `short`, when set,
 * is the column header on the board, so all six headers stay on one line at
 * 1440px (QA 18 Dec round 2, item 11: "Awaiting your review" wrapped).
 */
export const KANBAN_COLUMNS: { key: MatchStage; label: string; short?: string }[] = [
  { key: "delivered", label: PIPELINE_STAGE_DISPLAY.delivered, short: "To review" },
  { key: "shortlisted", label: PIPELINE_STAGE_DISPLAY.shortlisted },
  { key: "interview_process", label: PIPELINE_STAGE_DISPLAY.interview_process },
  { key: "offer", label: PIPELINE_STAGE_DISPLAY.offer },
  { key: "hired", label: PIPELINE_STAGE_DISPLAY.hired },
  { key: "not_moving_forward", label: PIPELINE_STAGE_DISPLAY.not_moving_forward },
];

// Canonical transition matrix (mirrors server STAGE_GRAPH in client-shared.server.ts).
export const STAGE_GRAPH: Record<MatchStage, MatchStage[]> = {
  delivered: ["shortlisted", "interview_process", "not_moving_forward"],
  shortlisted: ["interview_process", "not_moving_forward"],
  interview_process: ["offer", "shortlisted", "not_moving_forward"],
  offer: ["hired", "not_moving_forward"],
  hired: [],
  not_moving_forward: ["shortlisted"],
};

/**
 * Drop-target labels on the board. The board records what happened between
 * the client and the candidate outside TaaSFlow; it never makes the offer or
 * the hire, so the labels name the stage reached, not an action.
 */
export const STAGE_LABELS: Record<MatchStage, string> = {
  delivered: "Candidates",
  shortlisted: "Shortlist",
  interview_process: PIPELINE_STAGE_DISPLAY.interview_process,
  offer: "Offer made",
  hired: "Hired",
  not_moving_forward: "Not moving forward",
};
