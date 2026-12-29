// Client-safe constants shared by the bulk-action UI and server logic.
import type { Database } from "@/integrations/supabase/types";

/** The stages candidate_matches.stage accepts; any other value is refused. */
export type MatchStage = Database["public"]["Enums"]["match_stage"];

export const BULK_STAGES = [
  "reviewing",
  "shortlisted",
  "interview_process",
  "offer",
  "not_moving_forward",
] as const satisfies readonly MatchStage[];
export type BulkStage = (typeof BULK_STAGES)[number];

/** Where someone staff assign to a role starts, like any other applicant. */
export const ASSIGN_STAGE = "new" satisfies MatchStage;
