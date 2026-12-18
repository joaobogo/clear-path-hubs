-- Speed up client reads (Overview, Roles, candidate profile) and role/candidate deletes.
-- Every statement is idempotent so it can safely run more than once.
CREATE INDEX IF NOT EXISTS audit_events_org_action_created_idx ON public.audit_events (organization_id, action, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS score_runs_superseded_by_run_id_idx ON public.score_runs (superseded_by_run_id) WHERE superseded_by_run_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS candidate_matches_approved_score_run_id_idx ON public.candidate_matches (approved_score_run_id) WHERE approved_score_run_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS candidate_matches_current_score_run_id_idx ON public.candidate_matches (current_score_run_id) WHERE current_score_run_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS score_runs_candidate_profile_id_idx ON public.score_runs (candidate_profile_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS candidate_evidence_candidate_profile_id_idx ON public.candidate_evidence (candidate_profile_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS notification_events_candidate_match_id_idx ON public.notification_events (candidate_match_id) WHERE candidate_match_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS notification_events_application_id_idx ON public.notification_events (application_id) WHERE application_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS talent_graph_edges_candidate_match_id_idx ON public.talent_graph_edges (candidate_match_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS evidence_overrides_candidate_match_id_idx ON public.evidence_overrides (candidate_match_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS interview_scorecards_position_id_idx ON public.interview_scorecards (position_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS lead_notifications_position_id_idx ON public.lead_notifications (position_id);
