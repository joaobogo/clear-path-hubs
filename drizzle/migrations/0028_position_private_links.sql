CREATE TABLE public.position_private_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position_id uuid NOT NULL UNIQUE REFERENCES public.positions(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz
);
REVOKE ALL ON public.position_private_links FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.position_private_links TO authenticated;
GRANT ALL ON public.position_private_links TO service_role;
ALTER TABLE public.position_private_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY position_private_links_select ON public.position_private_links FOR SELECT TO authenticated USING ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY position_private_links_insert ON public.position_private_links FOR INSERT TO authenticated WITH CHECK ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY position_private_links_update ON public.position_private_links FOR UPDATE TO authenticated USING ((select public.is_platform_staff((select auth.uid())))) WITH CHECK ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY position_private_links_delete ON public.position_private_links FOR DELETE TO authenticated USING ((select public.is_platform_staff((select auth.uid()))));
CREATE INDEX position_private_links_created_by_idx ON public.position_private_links(created_by);
COMMENT ON TABLE public.position_private_links IS 'Staff-managed application capabilities. Rollback: stop using the private-link routes and retain this table without creating links; no existing role data is changed.';