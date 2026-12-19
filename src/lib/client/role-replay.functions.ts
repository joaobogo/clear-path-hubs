import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertWorkspaceAccess } from "@/lib/authz/workspace-access";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/** Applications read for the replay: plenty for a story, bounded for a big role. */
const APPLICATION_LIMIT = 2000;

/**
 * Radar replay (wave 5): the stored timestamps the role page does not already
 * load. Read-only and RLS-scoped (the same client reads the role page makes),
 * after the workspace check. Only candidates the client can see contribute;
 * test records are left out. Names and scores come from the role payload the
 * page already holds, so nothing here duplicates them.
 */
export const getRoleReplayTimes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; positionId: string }) =>
    z.object({ orgId: z.string().uuid(), positionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertWorkspaceAccess(context.supabase, context.userId, data.orgId);

    const [apps, matches, history] = await Promise.all([
      context.supabase
        .from("applications")
        .select("created_at, is_test_record")
        .eq("position_id", data.positionId)
        .order("created_at", { ascending: true })
        .limit(APPLICATION_LIMIT),
      context.supabase
        .from("candidate_matches")
        .select("id, score_runs:approved_score_run_id (completed_at)")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .eq("client_visibility", "visible"),
      context.supabase
        .from("candidate_stage_history")
        .select("candidate_match_id, to_stage, created_at")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .in("to_stage", ["shortlisted", "interview_process", "offer", "hired"]),
    ]);

    const visibleIds = new Set(((matches.data as AnyRow[]) ?? []).map((m) => String(m.id)));

    return {
      applications: ((apps.data as AnyRow[]) ?? [])
        .filter((a) => !a.is_test_record)
        .map((a) => (a.created_at as string | null) ?? null)
        .filter((v): v is string => Boolean(v)),
      scored: ((matches.data as AnyRow[]) ?? [])
        .map((m) => ({
          matchId: String(m.id),
          at: ((m.score_runs as AnyRow)?.completed_at as string | null) ?? null,
        }))
        .filter((s) => Boolean(s.at)),
      stages: ((history.data as AnyRow[]) ?? [])
        .filter((h) => visibleIds.has(String(h.candidate_match_id)))
        .map((h) => ({
          matchId: String(h.candidate_match_id),
          toStage: String(h.to_stage),
          at: (h.created_at as string | null) ?? null,
        })),
    };
  });
