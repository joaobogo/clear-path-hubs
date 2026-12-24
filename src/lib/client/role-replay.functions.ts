import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertWorkspaceAccess } from "@/lib/authz/workspace-access";
import { indexConfirmedHires, loadConfirmedHires } from "@/lib/hires/confirmed.server";
import { laneFor } from "@/lib/client-pipeline-lane";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/** Applications read for the replay: plenty for a story, bounded for a big role. */
const APPLICATION_LIMIT = 2000;

/**
 * Radar replay (wave 5): the stored timestamps the role page does not already
 * load. Read-only, after the workspace check. Only candidates the client can
 * see contribute; test records are left out. Names and scores come from the
 * role payload the page already holds, so nothing here duplicates them.
 *
 * Applications: row-level security lets only the candidate and staff read an
 * application, so a client's own read always came back empty and the
 * "Applicants" step never lit for a client. Once the role is confirmed to be
 * in the caller's workspace, the creation times alone (no candidate, no
 * content) are read with the server client, the same way hire records are.
 *
 * `current`: the stage each visible candidate holds today, through the one
 * lane rule (a `hired` stage without a confirmed hire record is an open
 * offer), so the replay never plays a move that was later reversed.
 */
export const getRoleReplayTimes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; positionId: string }) =>
    z.object({ orgId: z.string().uuid(), positionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertWorkspaceAccess(context.supabase, context.userId, data.orgId);

    // The role must be one of this workspace's, read as the caller.
    const { data: role } = await context.supabase
      .from("positions")
      .select("id")
      .eq("id", data.positionId)
      .eq("organization_id", data.orgId)
      .maybeSingle();
    if (!role) return { applications: [], scored: [], stages: [], current: [] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [apps, matches, history, confirmedHireRows] = await Promise.all([
      (supabaseAdmin as AnyRow)
        .from("applications")
        .select("created_at, is_test_record")
        .eq("position_id", data.positionId)
        .order("created_at", { ascending: true })
        .limit(APPLICATION_LIMIT),
      context.supabase
        .from("candidate_matches")
        .select("id, stage, candidate_profile_id, score_runs:approved_score_run_id (completed_at)")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .eq("client_visibility", "visible"),
      context.supabase
        .from("candidate_stage_history")
        .select("candidate_match_id, to_stage, created_at")
        .eq("organization_id", data.orgId)
        .eq("position_id", data.positionId)
        .in("to_stage", ["shortlisted", "interview_process", "offer", "hired"]),
      loadConfirmedHires(context.supabase, data.orgId).catch(() => null),
    ]);

    const matchRows = ((matches.data as AnyRow[]) ?? []) as AnyRow[];
    const visibleIds = new Set(matchRows.map((m) => String(m.id)));
    const hires = confirmedHireRows ? indexConfirmedHires(confirmedHireRows) : null;

    return {
      applications: (((apps as AnyRow).data as AnyRow[]) ?? [])
        .filter((a) => !a.is_test_record)
        .map((a) => (a.created_at as string | null) ?? null)
        .filter((v): v is string => Boolean(v)),
      scored: matchRows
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
      current: matchRows.map((m) => {
        const stage = String(m.stage ?? "");
        // An unreadable hire record (null) must not silently un-hire anyone.
        const hireConfirmed = hires
          ? hires.matchIds.has(String(m.id)) || hires.pairs.has(`${data.positionId}:${m.candidate_profile_id}`)
          : null;
        return { matchId: String(m.id), stage: laneFor({ stage, hire_confirmed: hireConfirmed }) ?? stage };
      }),
    };
  });
