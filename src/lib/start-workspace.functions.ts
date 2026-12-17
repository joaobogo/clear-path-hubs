import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { corporateDomainOf, websiteFromEmail } from "@/lib/start/start-flow";

/**
 * The account step of the first-time flow (/start, First-Time Flow report A4).
 *
 * The browser has already created the account (/api/public/intake-account,
 * email confirmed so verification never blocks) or signed in with Google, and
 * holds a session. This creates the workspace for that person: organization
 * (on the new client experience from the first load, decision 5), profile and
 * client_admin membership, and records the one-pilot-per-company claim.
 *
 * Same rules as the intake (express-intake.ts):
 *  - Someone who already belongs to a client workspace gets that workspace
 *    back; no second organization is ever created for them.
 *  - An existing company (same email domain or same name) is never joined by
 *    signing up: they are told to sign in or ask their admin for an invite.
 *  - The pilot claim never blocks onboarding.
 */
const input = z.object({
  companyName: z.string().trim().min(2, "Add your company name").max(160),
  firstName: z.string().trim().max(80).optional().default(""),
  lastName: z.string().trim().max(80).optional().default(""),
});

const normalizeCompany = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,]/g, "");

export type StartWorkspaceResult =
  | { ok: true; organizationId: string; created: boolean }
  | { ok: false; error: "organization_exists" | "create_failed"; message: string };

export async function startWorkspaceHandler({
  data,
  context,
}: {
  data: z.infer<typeof input>;
  context: { userId: string };
}): Promise<StartWorkspaceResult> {
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

  // 1. Already in a client workspace: carry on there.
  const { data: rows } = await admin
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", context.userId)
    .eq("status", "active")
    .limit(10);
  const existing = (rows ?? []).find((r) => String(r.role ?? "").startsWith("client_"));
  if (existing) {
    return { ok: true, organizationId: existing.organization_id as string, created: false };
  }

  const { data: authUser } = await admin.auth.admin.getUserById(context.userId);
  const email = (authUser?.user?.email ?? "").toLowerCase();
  const meta = (authUser?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    `${data.firstName} ${data.lastName}`.trim() ||
    (typeof meta.full_name === "string" ? meta.full_name : "") ||
    (typeof meta.name === "string" ? meta.name : "");
  const domain = corporateDomainOf(email);

  // 2. The company already has a workspace: never joined by signing up.
  {
    let match: string | null = null;
    if (domain) {
      const { data: byDomain } = await admin.from("organizations").select("id").eq("domain", domain).maybeSingle();
      if (byDomain) match = byDomain.id as string;
    }
    if (!match) {
      const { data: byName } = await admin
        .from("organizations")
        .select("id")
        .eq("name_normalized", normalizeCompany(data.companyName))
        .maybeSingle();
      if (byName) match = byName.id as string;
    }
    if (match) {
      return {
        ok: false,
        error: "organization_exists",
        message:
          "Your company already has a TaaSFlow workspace. Ask a workspace admin to invite you, or sign in with the account that belongs to it.",
      };
    }
  }

  // 3. Create the workspace, on the new client experience from day one.
  const { data: org, error: orgErr } = await admin
    .from("organizations")
    .insert({
      name: data.companyName.trim(),
      website: websiteFromEmail(email),
      domain,
      status: "prospect",
      primary_contact_name: fullName || null,
      primary_contact_email: email || null,
      client_experience_v2: true,
    } as never)
    .select("id")
    .single();
  if (orgErr || !org) {
    return { ok: false, error: "create_failed", message: "We couldn't create your workspace. Please try again." };
  }
  const organizationId = (org as { id: string }).id;

  const { data: prof } = await admin.from("profiles").select("id").eq("auth_user_id", context.userId).maybeSingle();
  if (!prof) {
    await admin.from("profiles").insert({
      auth_user_id: context.userId,
      email,
      full_name: fullName || null,
      status: "active",
    } as never);
  }

  const { error: memErr } = await admin.from("memberships").upsert(
    { user_id: context.userId, organization_id: organizationId, role: "client_admin", status: "active" } as never,
    { onConflict: "user_id,organization_id,role", ignoreDuplicates: true },
  );
  if (memErr && !/duplicate|conflict/i.test(memErr.message)) {
    return { ok: false, error: "create_failed", message: "We couldn't finish setting up your workspace. Please try again." };
  }

  // 4. One introductory pilot per company. Recorded now; never blocks.
  try {
    const { claimPilot } = await import("@/lib/pilot-eligibility.server");
    await claimPilot(admin as never, {
      companyName: data.companyName,
      companyWebsite: websiteFromEmail(email),
      workEmail: email,
      organizationId,
      positionId: null,
    });
  } catch {
    /* a failed claim is reviewed by staff, never a blocked signup */
  }

  return { ok: true, organizationId, created: true };
}

export const startWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: z.input<typeof input>) => input.parse(raw))
  .handler(({ data, context }) => startWorkspaceHandler({ data, context: { userId: context.userId as string } }));
