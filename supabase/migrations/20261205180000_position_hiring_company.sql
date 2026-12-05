-- The company a role actually hires for, when the client is a recruiting firm.
--
-- A client such as CLCS People recruits on behalf of another company (for the
-- Netherlands and UK & Ireland roles, Next Pathway). The platform only knew the
-- client's own name, so the AI briefing called the recruiting firm the
-- employer. The hiring company is confidential: it must never reach the public
-- job board, a candidate, or anyone outside platform staff.
--
-- It lives in a table of its own rather than on positions, because signed-in
-- candidates can read public positions row by row. Only platform staff can read
-- this table, and no role but the service role can write it (staff edit it
-- through a server function that checks staff and writes the audit log).
-- Additive only: nothing existing is changed, and no score or match moves.

CREATE TABLE IF NOT EXISTS public.position_hiring_company (
  position_id uuid PRIMARY KEY REFERENCES public.positions(id) ON DELETE CASCADE,
  hiring_company_name text NOT NULL CHECK (length(btrim(hiring_company_name)) BETWEEN 1 AND 200),
  context_note text CHECK (context_note IS NULL OR length(context_note) <= 500),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.position_hiring_company IS
  'Confidential: the company a role hires for when the client is a recruiting firm. Staff only; never shown to candidates or on the job board. Read by the candidate briefing so it names the real employer.';

ALTER TABLE public.position_hiring_company ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.position_hiring_company FROM anon;
REVOKE ALL ON public.position_hiring_company FROM authenticated;
GRANT SELECT ON public.position_hiring_company TO authenticated;

DROP POLICY IF EXISTS "staff read hiring company" ON public.position_hiring_company;
CREATE POLICY "staff read hiring company" ON public.position_hiring_company
  FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
