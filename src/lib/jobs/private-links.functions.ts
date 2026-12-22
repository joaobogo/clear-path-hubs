import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { throttlePublicFn } from "@/lib/public-api/server-fn-guard";

// POST keeps the capability out of RPC URLs and HTTP caches.
export const getPrivatePosition = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().max(256) }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    setResponseHeader("Referrer-Policy", "no-referrer");
    try {
      throttlePublicFn("apply_lookup");
      const { resolvePrivatePositionId } = await import("./private-link.server");
      const id = await resolvePrivatePositionId(data.token);
      if (!id) return null;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { buildCandidatePosition, CANDIDATE_POSITION_COLUMNS } = await import("./position-builder.server");
      const { data: pos, error } = await supabaseAdmin.from("positions")
        .select(CANDIDATE_POSITION_COLUMNS).eq("id", id).eq("status", "active").eq("visibility", "private").maybeSingle();
      if (error || !pos) return null;
      return await buildCandidatePosition(supabaseAdmin, pos, true);
    } catch {
      return null;
    }
  });

export const getPositionPrivateLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ position_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { data: staff, error: staffError } = await context.supabase.rpc("is_platform_staff", { _user: context.userId });
    if (staffError || staff !== true) throw new Error("Not permitted");
    const { data: link, error } = await context.supabase.from("position_private_links")
      .select("enabled,token,rotated_at").eq("position_id", data.position_id).maybeSingle();
    if (error) throw new Error("Could not load the private application link.");
    return link;
  });

export const managePositionPrivateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ position_id: z.string().uuid(), action: z.enum(["create", "disable", "replace"]) }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = context.supabase;
    const { data: staff, error: staffError } = await s.rpc("is_platform_staff", { _user: context.userId });
    if (staffError || staff !== true) throw new Error("Not permitted");
    const { data: position, error: posError } = await s.from("positions")
      .select("visibility,organization_id").eq("id", data.position_id).maybeSingle();
    if (posError || position?.visibility !== "private") throw new Error("Private links are available only for private roles.");
    const { generatePrivateLinkToken } = await import("./private-link.server");
    const now = new Date().toISOString();
    const operation = data.action === "create"
      ? s.from("position_private_links").insert({ position_id: data.position_id, token: generatePrivateLinkToken(), created_by: context.userId })
      : s.from("position_private_links").update(data.action === "disable"
          ? { enabled: false }
          : { token: generatePrivateLinkToken(), enabled: true, rotated_at: now }).eq("position_id", data.position_id);
    const { data: link, error } = await operation.select("enabled,token,rotated_at").single();
    if (error) throw new Error("Could not update the private application link. Refresh and try again.");
    const { writeAudit } = await import("@/lib/admin.functions");
    await writeAudit({ actor: context.userId, entity_type: "position", entity_id: data.position_id,
      organization_id: position.organization_id, action: `private_link_${data.action}`,
      after: { enabled: link.enabled, ...(data.action === "replace" ? { rotated_at: now } : {}) } });
    return link;
  });
