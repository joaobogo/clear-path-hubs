import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { throttlePublicFn } from "@/lib/public-api/server-fn-guard";
import { eventKey } from "@/lib/events";
import { domainToCheck, joinRequestNotification, joinRequestScope } from "./join-request";

/**
 * /start: "your company already has a workspace" → Request access
 * (QA review 18 Dec, item 8).
 *
 * Both functions are public (the visitor has no account yet) and throttled per
 * connection. Neither ever names a company or says how many admins it has:
 *  - the check answers one boolean for the domain of the email typed, which is
 *    exactly what /start (and /api/public/intake) already told anyone who
 *    submitted that email;
 *  - the request always answers `{ ok: true }`, whether or not a workspace or
 *    an admin was found.
 *
 * The request reuses what the bell already reads, with no new table: one
 * idempotent `notification_events` row (event `approval_needed`, key
 * `approval_needed:join_request:<org>:<email>`, payload = who asked) and one
 * in-app `notifications` row per active client admin, pointing at Team (or,
 * for a workspace with no active admin, per TaaSFlow staff member). It
 * never sends email: rows are written directly, not through the emitter's
 * email dispatch. A repeat request by the same address is a no-op.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

const checkInput = z.object({ email: z.string().trim().toLowerCase().max(255) });
const requestInput = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  firstName: z.string().trim().max(80).optional().default(""),
  lastName: z.string().trim().max(80).optional().default(""),
});

/** The workspace for a company domain: the same match startWorkspace refuses on. */
async function workspaceForDomain(admin: Admin, domain: string): Promise<string | null> {
  const { data } = await admin.from("organizations").select("id").eq("domain", domain).limit(1);
  const row = Array.isArray(data) ? data[0] : null;
  return (row?.id as string | undefined) ?? null;
}

export async function checkCompanyWorkspaceHandler(
  admin: Admin,
  email: string,
): Promise<{ exists: boolean }> {
  const domain = domainToCheck(email);
  if (!domain) return { exists: false };
  return { exists: Boolean(await workspaceForDomain(admin, domain)) };
}

export type JoinRequestOutcome = "sent" | "already_requested" | "no_workspace" | "no_admin";

/**
 * Records the request and notifies the workspace's admins in the app. Returns
 * the outcome for tests and logs; the server function never passes it on.
 */
export async function requestToJoinWorkspaceHandler(
  admin: Admin,
  data: z.infer<typeof requestInput>,
): Promise<{ outcome: JoinRequestOutcome; notified: number }> {
  const domain = domainToCheck(data.email);
  if (!domain) return { outcome: "no_workspace", notified: 0 };
  const organizationId = await workspaceForDomain(admin, domain);
  if (!organizationId) return { outcome: "no_workspace", notified: 0 };

  const key = eventKey("approval_needed", joinRequestScope(organizationId, data.email));
  const { data: existing } = await admin
    .from("notification_events")
    .select("id")
    .eq("idempotency_key", key)
    .maybeSingle();
  if (existing) return { outcome: "already_requested", notified: 0 };

  const { data: admins } = await admin
    .from("memberships")
    .select("user_id")
    .eq("organization_id", organizationId)
    .eq("role", "client_admin")
    .eq("status", "active");
  type Recipient = { user_id: string; audience: "client" | "admin"; link_path: string };
  let recipients: Recipient[] = [
    ...new Set(
      ((admins as Array<{ user_id: string }> | null) ?? []).map((a) => a.user_id).filter(Boolean),
    ),
  ].map((user_id) => ({
    user_id,
    audience: "client" as const,
    link_path: "/client/account?tab=team",
  }));
  let outcome: JoinRequestOutcome = "sent";
  if (recipients.length === 0) {
    // A workspace with no active admin: TaaSFlow staff pick the request up
    // instead, so it never goes nowhere.
    outcome = "no_admin";
    const { data: staff } = await admin
      .from("memberships")
      .select("user_id")
      .eq("status", "active")
      .in("role", ["platform_admin", "operations"]);
    recipients = [
      ...new Set(
        ((staff as Array<{ user_id: string }> | null) ?? []).map((a) => a.user_id).filter(Boolean),
      ),
    ].map((user_id) => ({
      user_id,
      audience: "admin" as const,
      link_path: `/admin/clients/${organizationId}`,
    }));
  }
  if (recipients.length === 0) return { outcome, notified: 0 };

  const { data: inserted, error } = await admin
    .from("notification_events")
    .insert({
      event_type: "approval_needed",
      idempotency_key: key,
      organization_id: organizationId,
      actor_user_id: null,
      payload: {
        kind: "join_request",
        email: data.email,
        first_name: data.firstName || null,
        last_name: data.lastName || null,
      },
    })
    .select("id")
    .single();
  if (error || !inserted) {
    // A concurrent request with the same key won the insert: already recorded.
    if (error && /duplicate|unique/i.test(String(error.message ?? ""))) {
      return { outcome: "already_requested", notified: 0 };
    }
    throw new Error("join_request_failed");
  }

  const copy = joinRequestNotification(data);
  const rows = recipients.map((r) => ({
    event_id: inserted.id as string,
    recipient_user_id: r.user_id,
    audience: r.audience,
    organization_id: organizationId,
    event_type: "approval_needed" as const,
    title: copy.title,
    body: copy.body,
    link_path: r.link_path,
    entity_type: "organization",
    entity_id: organizationId,
  }));
  const { data: notifs, error: nErr } = await admin
    .from("notifications")
    .upsert(rows, { onConflict: "event_id,recipient_user_id", ignoreDuplicates: true })
    .select("id");
  if (nErr) throw new Error("join_request_failed");

  const ids = ((notifs as Array<{ id: string }> | null) ?? []).map((n) => n.id);
  if (ids.length > 0) {
    // In-app only, recorded the way the emitter records it.
    await admin.from("notification_deliveries").upsert(
      ids.map((id) => ({ notification_id: id, channel: "in_app", status: "delivered" })),
      { onConflict: "notification_id,channel", ignoreDuplicates: true },
    );
  }
  return { outcome, notified: recipients.length };
}

export const checkCompanyWorkspace = createServerFn({ method: "POST" })
  .inputValidator((raw: z.input<typeof checkInput>) => checkInput.parse(raw))
  .handler(async ({ data }) => {
    throttlePublicFn("start_domain_check");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return checkCompanyWorkspaceHandler(supabaseAdmin, data.email);
  });

export const requestToJoinWorkspace = createServerFn({ method: "POST" })
  .inputValidator((raw: z.input<typeof requestInput>) => requestInput.parse(raw))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    throttlePublicFn("start_join_request");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    try {
      const res = await requestToJoinWorkspaceHandler(supabaseAdmin, data);
      if (res.outcome !== "sent" && res.outcome !== "already_requested") {
        console.warn("[requestToJoinWorkspace]", res.outcome);
      }
    } catch (e) {
      console.error("[requestToJoinWorkspace] failed", e);
      throw new Error("We couldn't send your request. Please try again.");
    }
    // Same answer whatever was found: nothing here says who is on TaaSFlow.
    return { ok: true };
  });
