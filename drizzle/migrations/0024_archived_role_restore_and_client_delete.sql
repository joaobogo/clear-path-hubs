CREATE OR REPLACE FUNCTION public.tg_positions_lifecycle_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  allowed boolean := false;
  o text := OLD.status::text;
  n text := NEW.status::text;
BEGIN
  IF o = n THEN
    RETURN NEW;
  END IF;

  -- Allowed transitions (state machine)
  allowed := CASE
    WHEN o = 'draft'                AND n IN ('submitted','archived') THEN true
    WHEN o = 'submitted'            AND n IN ('under_review','needs_clarification','approved','archived') THEN true
    WHEN o = 'under_review'         AND n IN ('approved','needs_clarification','archived') THEN true
    WHEN o = 'needs_clarification'  AND n IN ('submitted','under_review','approved','archived') THEN true
    WHEN o = 'approved'             AND n IN ('active','archived') THEN true
    WHEN o = 'active'               AND n IN ('paused','filled','closed','archived') THEN true
    WHEN o = 'paused'               AND n IN ('active','closed','archived') THEN true
    WHEN o = 'filled'               AND n IN ('active','closed','archived') THEN true
    WHEN o = 'closed'               AND n IN ('active','archived') THEN true
    WHEN o = 'archived' AND n = 'draft'
         AND OLD.submitted_at IS NULL AND OLD.approved_at IS NULL THEN true
    WHEN o = 'archived' AND n IN ('submitted','under_review','needs_clarification')
         AND OLD.submitted_at IS NOT NULL AND OLD.approved_at IS NULL THEN true
    WHEN o = 'archived' AND n IN ('active','paused','filled','closed')
         AND OLD.approved_at IS NOT NULL THEN true
    WHEN o = 'archived' THEN false
    ELSE false
  END;

  IF NOT allowed THEN
    RAISE EXCEPTION 'invalid_position_transition: % -> %', o, n
      USING ERRCODE = 'check_violation';
  END IF;

  -- Approval completeness gate
  IF n = 'approved' THEN
    IF COALESCE(char_length(NEW.description), 0) < 40 THEN
      RAISE EXCEPTION 'approval_blocked: description must be at least 40 characters'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.requirements IS NULL
       OR jsonb_typeof(NEW.requirements) <> 'array'
       OR jsonb_array_length(NEW.requirements) = 0 THEN
      RAISE EXCEPTION 'approval_blocked: at least one requirement is required'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.hard_delete_position(_position_id uuid, _actor_user_id uuid, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pos record;
  v_match_ids uuid[] := ARRAY[]::uuid[];
  v_application_ids uuid[] := ARRAY[]::uuid[];
  v_score_run_ids uuid[] := ARRAY[]::uuid[];
  v_match_id uuid;
  v_deleted jsonb := '{}'::jsonb;
BEGIN
  SELECT id, organization_id, title, status, approved_at INTO v_pos
    FROM public.positions WHERE id = _position_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'position_not_found' USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.is_platform_staff(_actor_user_id) THEN
    -- A workspace editor, on their own organisation's role.
    IF NOT public.has_client_permission(
      _actor_user_id, v_pos.organization_id, 'manage_jobs'::client_permission
    ) THEN
      RAISE EXCEPTION 'forbidden' USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Drafts only. Anything submitted has been seen by the team, and is
    -- archived rather than deleted.
    IF NOT (v_pos.status = 'draft' OR (v_pos.status = 'archived' AND v_pos.approved_at IS NULL)) THEN
      RAISE EXCEPTION 'position_not_draft' USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- And nothing attached. A role with candidates holds other people's
    -- records; removing it is a staff decision.
    IF EXISTS (SELECT 1 FROM public.candidate_matches WHERE position_id = _position_id) THEN
      RAISE EXCEPTION 'position_has_candidates' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;

  -- Collect the match ids up front: holding a cursor open on candidate_matches
  -- while the per-match delete needs to touch that same table aborts the run.
  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[]) INTO v_match_ids
    FROM public.candidate_matches WHERE position_id = _position_id;

  FOREACH v_match_id IN ARRAY v_match_ids LOOP
    PERFORM public.hard_delete_candidate_match(v_match_id, _actor_user_id, _reason);
  END LOOP;

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[]) INTO v_application_ids
    FROM public.applications WHERE position_id = _position_id;

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[]) INTO v_score_run_ids
    FROM public.score_runs WHERE position_id = _position_id;

  ALTER TABLE public.score_runs DISABLE TRIGGER USER;
  ALTER TABLE public.position_versions DISABLE TRIGGER USER;
  ALTER TABLE public.candidate_stage_history DISABLE TRIGGER USER;
  ALTER TABLE public.rubric_versions DISABLE TRIGGER USER;

  DELETE FROM public.scoring_orphans WHERE score_run_id = ANY(v_score_run_ids);
  DELETE FROM public.scoring_debug_events WHERE score_run_id = ANY(v_score_run_ids);
  DELETE FROM public.score_decisions WHERE score_run_id = ANY(v_score_run_ids);
  DELETE FROM public.score_runs WHERE position_id = _position_id;

  DELETE FROM public.candidate_stage_history WHERE position_id = _position_id;
  DELETE FROM public.eligibility_checks WHERE position_id = _position_id;
  DELETE FROM public.hire_records WHERE position_id = _position_id;
  DELETE FROM public.interviews WHERE position_id = _position_id;
  DELETE FROM public.notification_events WHERE position_id = _position_id;
  DELETE FROM public.outreach_touches
    WHERE campaign_id IN (SELECT id FROM public.outreach_campaigns WHERE position_id = _position_id);
  DELETE FROM public.outreach_campaigns WHERE position_id = _position_id;
  DELETE FROM public.role_memory WHERE position_id = _position_id;
  DELETE FROM public.rubric_versions WHERE position_id = _position_id;
  DELETE FROM public.screening_questions WHERE position_id = _position_id;
  DELETE FROM public.shortlist_share_comments
    WHERE share_id IN (SELECT id FROM public.shortlist_shares WHERE position_id = _position_id);
  DELETE FROM public.shortlist_shares WHERE position_id = _position_id;
  DELETE FROM public.talent_memory_events WHERE position_id = _position_id;
  UPDATE public.talent_memory SET source_position_id = NULL WHERE source_position_id = _position_id;
  DELETE FROM public.tasks WHERE position_id = _position_id;
  DELETE FROM public.position_versions WHERE position_id = _position_id;
  DELETE FROM public.intake_submissions WHERE position_id = _position_id;
  DELETE FROM public.application_answers WHERE application_id = ANY(v_application_ids);
  DELETE FROM public.applications WHERE position_id = _position_id;

  DELETE FROM public.processing_jobs WHERE entity_id = _position_id;

  DELETE FROM public.audit_events
    WHERE entity_id = _position_id
       OR entity_id = ANY(v_application_ids)
       OR entity_id = ANY(v_score_run_ids)
       OR before_state @> jsonb_build_object('position_id', _position_id::text)
       OR after_state @> jsonb_build_object('position_id', _position_id::text);

  DELETE FROM public.positions WHERE id = _position_id;

  DELETE FROM public.audit_events
    WHERE entity_id = _position_id
       OR before_state @> jsonb_build_object('position_id', _position_id::text)
       OR after_state @> jsonb_build_object('position_id', _position_id::text);

  ALTER TABLE public.rubric_versions ENABLE TRIGGER USER;
  ALTER TABLE public.candidate_stage_history ENABLE TRIGGER USER;
  ALTER TABLE public.position_versions ENABLE TRIGGER USER;
  ALTER TABLE public.score_runs ENABLE TRIGGER USER;

  v_deleted := jsonb_build_object(
    'position_id', _position_id,
    'organization_id', v_pos.organization_id,
    'title', v_pos.title,
    'match_count', COALESCE(array_length(v_match_ids, 1), 0),
    'application_count', COALESCE(array_length(v_application_ids, 1), 0),
    'score_run_count', COALESCE(array_length(v_score_run_ids, 1), 0),
    'reason', _reason
  );
  RETURN jsonb_build_object('ok', true, 'deleted', v_deleted);
EXCEPTION WHEN OTHERS THEN
  BEGIN
    ALTER TABLE public.rubric_versions ENABLE TRIGGER USER;
    ALTER TABLE public.candidate_stage_history ENABLE TRIGGER USER;
    ALTER TABLE public.position_versions ENABLE TRIGGER USER;
    ALTER TABLE public.score_runs ENABLE TRIGGER USER;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RAISE;
END;
$function$;
