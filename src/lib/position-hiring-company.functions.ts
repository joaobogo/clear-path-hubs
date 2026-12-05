import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { writeAudit } from "@/lib/admin.functions";

/**
 * The confidential hiring company behind a role, for clients that recruit on
 * someone else's behalf (CLCS People hiring for Next Pathway). Staff only.
 *
 * It is read by the candidate briefing so the briefing names the real employer
 * and treats the client as the recruiting firm. It never reaches the job board
 * or a candidate. Saving it does not request a re-score: the scorer never
 * reads it, and the briefing picks it up the next time it is generated.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

async function admin(): Promise<Any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function requireStaff(userId: string) {
  const s = await admin();
  const { data } = await s.rpc("is_platform_staff", { _user: userId });
  if (data !== true) throw new Error("forbidden");
}

export type PositionHiringCompany = {
  hiring_company_name: string;
  context_note: string | null;
  updated_at: string;
} | null;

export const getPositionHiringCompany = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ position_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<PositionHiringCompany> => {
    await requireStaff(context.userId);
    const s = await admin();
    const { data: row, error } = await s
      .from("position_hiring_company")
      .select("hiring_company_name,context_note,updated_at")
      .eq("position_id", data.position_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row ?? null;
  });

const setInput = z.object({
  position_id: z.string().uuid(),
  /** Empty clears the field: the briefing then names the client as the employer. */
  hiring_company_name: z.string().trim().max(200),
  context_note: z.string().trim().max(500).optional().default(""),
});

export const setPositionHiringCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => setInput.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const s = await admin();
    const { data: pos } = await s
      .from("positions")
      .select("id,organization_id")
      .eq("id", data.position_id)
      .maybeSingle();
    if (!pos) throw new Error("position_not_found");

    const { data: before } = await s
      .from("position_hiring_company")
      .select("hiring_company_name,context_note")
      .eq("position_id", data.position_id)
      .maybeSingle();

    let after: { hiring_company_name: string; context_note: string | null } | null = null;
    if (data.hiring_company_name) {
      after = {
        hiring_company_name: data.hiring_company_name,
        context_note: data.context_note || null,
      };
      const { error } = await s.from("position_hiring_company").upsert({
        position_id: data.position_id,
        ...after,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await s
        .from("position_hiring_company")
        .delete()
        .eq("position_id", data.position_id);
      if (error) throw new Error(error.message);
    }

    await writeAudit({
      actor: context.userId,
      action: "position.hiring_company",
      entity_type: "position",
      entity_id: data.position_id,
      organization_id: pos.organization_id,
      before: before ?? null,
      after,
    });
    return { ok: true as const, hiring_company: after };
  });
