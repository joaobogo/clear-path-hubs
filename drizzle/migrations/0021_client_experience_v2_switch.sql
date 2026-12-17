-- Client experience v2 ("mission control"), build spec v2, 17 Dec 2026, section 3.1.
-- One switch per workspace. Off by default, so no client sees anything new until
-- staff turn it on for them. Additive and safe to leave in place on rollback.
--
-- No grant change: signed-in users may only UPDATE the organizations columns
-- listed in the self_write_column_privileges migration (F46), so neither a
-- client admin nor any other user token can write this column. Staff change it
-- through setClientExperienceFlag, which checks platform staff and writes with
-- the server client, like every other staff-only organization field.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS client_experience_v2 boolean NOT NULL DEFAULT false;
