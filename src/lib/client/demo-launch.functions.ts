// Demo mode for sales calls (build spec section 9C). Every function here works
// only in a workspace with organizations.is_demo = true; anywhere else it
// reads as "not a demo" or refuses. Starting a demo launch is staff-only.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveContext, writeAudit } from "@/lib/client-shared.server";
import { DEMO_SAMPLE_ROLE, isDemoWorkspace } from "@/lib/client/demo-launch";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

async function readDemoFlag(orgId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as Any)
    .from("organizations")
    .select("id, is_demo")
    .eq("id", orgId)
    .maybeSingle();
  return isDemoWorkspace(data);
}

async function isStaff(supabase: Any, userId: string): Promise<boolean> {
  const { data } = await supabase.rpc("is_platform_staff", { _user: userId });
  return data === true;
}

/**
 * Is this workspace the demo workspace, and is the caller TaaSFlow staff?
 * A caller who cannot open the workspace learns nothing (both false).
 */
export const getWorkspaceDemoStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) => z.object({ orgId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    try {
      const { active } = await resolveContext(context.supabase, context.userId, data.orgId);
      if (!active || (active as Any).organization_id !== data.orgId) return { isDemo: false, isStaff: false };
      const demo = await readDemoFlag(data.orgId);
      if (!demo) return { isDemo: false, isStaff: false };
      return { isDemo: true, isStaff: await isStaff(context.supabase, context.userId) };
    } catch {
      return { isDemo: false, isStaff: false };
    }
  });

/**
 * "Run demo launch": creates a real role in the demo workspace from a sample
 * job description, queued for analysis, so the launch sequence runs on the
 * real backend steps while the prospect watches. Staff only, demo only.
 */
export const runDemoLaunch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) => z.object({ orgId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isStaff(context.supabase, context.userId))) throw new Error("forbidden");
    if (!(await readDemoFlag(data.orgId))) throw new Error("Demo launches run only in the demo workspace.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as Any;
    const { data: created, error } = await admin
      .from("positions")
      .insert({
        organization_id: data.orgId,
        title: DEMO_SAMPLE_ROLE.title,
        description: DEMO_SAMPLE_ROLE.description,
        location: DEMO_SAMPLE_ROLE.location,
        work_model: DEMO_SAMPLE_ROLE.work_model,
        status: "submitted",
        visibility: "private",
        jd_source: "pasted",
        // Queued, not analysing: the launch page starts the run (ensureRoleAnalysis).
        blueprint_status: "queued",
        created_by: context.userId,
      })
      .select("id, title, status")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!created) throw new Error("Could not create the demo role");
    await writeAudit(context.supabase, {
      actor: context.userId,
      action: "demo.launch.start",
      entity_type: "positions",
      entity_id: created.id as string,
      organization_id: data.orgId,
      after: created,
      trace_id: crypto.randomUUID(),
    });
    return { ok: true as const, id: created.id as string };
  });

/**
 * "Replay a finished launch": the most recent demo role whose blueprint is
 * ready, other than the one on screen. The page loads it through the normal
 * role endpoint and plays its stored timestamps back at 10× speed.
 */
export const getDemoReplayRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; excludeId?: string }) =>
    z.object({ orgId: z.string().uuid(), excludeId: z.string().uuid().optional() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { active } = await resolveContext(context.supabase, context.userId, data.orgId);
    if (!active || (active as Any).organization_id !== data.orgId) return { id: null };
    if (!(await readDemoFlag(data.orgId))) return { id: null };
    let q = context.supabase
      .from("positions")
      .select("id")
      .eq("organization_id", data.orgId)
      .eq("blueprint_status", "ready")
      .order("created_at", { ascending: false })
      .limit(1);
    if (data.excludeId) q = q.neq("id", data.excludeId);
    const { data: rows } = await q;
    return { id: ((rows as Any[] | null)?.[0]?.id as string | undefined) ?? null };
  });
