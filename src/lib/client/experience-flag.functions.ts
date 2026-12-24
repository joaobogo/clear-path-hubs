// Client experience v2 switch: the workspace read and the staff-only toggle.
// Build spec v2, section 3.1. Pure logic lives in ./experience-flag.ts.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveContext } from "@/lib/client-shared.server";
import { isMissingColumnError, readClientExperienceFlag } from "@/lib/client/experience-flag";

export const getClientExperienceFlag = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) =>
    z.object({ orgId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    // A GET reply with no cache rule can be reused by the browser, which kept
    // an early "off" after the switch was turned on. Never store it.
    try {
      setResponseHeader("Cache-Control", "no-store");
    } catch {
      /* no response to annotate (e.g. called in a test) */
    }
    return readClientExperienceFlag({
      supabase: context.supabase,
      userId: context.userId,
      orgId: data.orgId,
      resolve: resolveContext,
    });
  });

/**
 * Speed (wave 5, cold load): the same answer as getClientExperienceFlag, for
 * the caller's active workspace, without knowing its id first. On a device
 * with nothing remembered the client layout used to wait for the workspace
 * context, then ask for the switch, then paint: two round trips in a row
 * behind the loading frame. This one runs beside the context read. The
 * workspace is chosen exactly as getClientContext chooses it (resolveContext),
 * and the answer names the workspace it is for, so the layout only uses it
 * for that workspace.
 */
export const getClientExperienceBoot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { orgId?: string }) =>
    z.object({ orgId: z.string().uuid().optional() }).parse(input ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ orgId: string | null; v2: boolean }> => {
    try {
      setResponseHeader("Cache-Control", "no-store");
    } catch {
      /* no response to annotate (e.g. called in a test) */
    }
    try {
      const { active } = await resolveContext(context.supabase, context.userId, data.orgId);
      const orgId = (active as { organization_id?: string } | undefined)?.organization_id ?? null;
      if (!orgId) return { orgId: null, v2: false };
      const res = await readClientExperienceFlag({
        supabase: context.supabase,
        userId: context.userId,
        orgId,
        // Already resolved above with the caller's own access.
        resolve: async () => ({ active: { organization_id: orgId } }),
      });
      return { orgId, v2: res.v2 };
    } catch {
      return { orgId: null, v2: false };
    }
  });

/**
 * Staff-only. organizations has column-level UPDATE grants for signed-in users
 * (F46, self_write_column_privileges) and this column is deliberately not one
 * of them, so a client admin cannot turn the switch on for themselves and a
 * staff member's own token cannot write it either. The handler checks platform
 * staff first, then writes with the server client, the same way updateOrganization
 * writes the other staff-only organization fields, and records an audit event
 * with the before and after value.
 */
export const setClientExperienceFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string; enabled: boolean }) =>
    z.object({ orgId: z.string().uuid(), enabled: z.boolean() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: staff } = await context.supabase.rpc("is_platform_staff", {
      _user: context.userId,
    });
    if (staff !== true) throw new Error("forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = supabaseAdmin as any;
    const { data: before, error: readError } = await s
      .from("organizations")
      .select("id, archived_at, client_experience_v2")
      .eq("id", data.orgId)
      .maybeSingle();
    if (readError) {
      if (isMissingColumnError(readError)) {
        throw new Error(
          "The switch is not available yet: apply the client experience migration (0021) first.",
        );
      }
      throw new Error(readError.message);
    }
    if (!before) throw new Error("organization_not_found");
    if (before.archived_at) throw new Error("organization_archived");

    const { data: after, error } = await s
      .from("organizations")
      .update({ client_experience_v2: data.enabled, updated_at: new Date().toISOString() })
      .eq("id", data.orgId)
      .select("id, client_experience_v2")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!after) throw new Error("update_not_applied");

    const { writeAudit } = await import("@/lib/admin.functions");
    await writeAudit({
      actor: context.userId,
      action: "organization.client_experience_v2",
      entity_type: "organizations",
      entity_id: data.orgId,
      organization_id: data.orgId,
      before: { client_experience_v2: before.client_experience_v2 === true },
      after: { client_experience_v2: after.client_experience_v2 === true },
    });
    return { ok: true as const, v2: after.client_experience_v2 === true };
  });
