CREATE OR REPLACE FUNCTION public.is_position_applicant(_user uuid, _position uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.candidate_profiles cp ON cp.id = a.candidate_profile_id
    WHERE a.position_id = _position
      AND cp.user_id = _user
  );
$$;

REVOKE ALL ON FUNCTION public.is_position_applicant(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_position_applicant(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS positions_read ON public.positions;
CREATE POLICY positions_read ON public.positions
  FOR SELECT TO authenticated
  USING (
    (public.is_active_user(auth.uid())
      AND (public.is_platform_staff(auth.uid())
           OR public.is_org_viewer(auth.uid(), organization_id)))
    OR public.is_position_applicant(auth.uid(), id)
  );