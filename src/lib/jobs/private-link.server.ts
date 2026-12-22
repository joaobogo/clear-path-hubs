import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasInternalOrgMarker } from "@/lib/org/public-org-name";

export function generatePrivateLinkToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One capability check shared by page reads and submission. Never log a token or query error. */
export async function resolvePrivatePositionId(
  token: string | undefined,
  admin?: SupabaseClient<Database>,
): Promise<string | null> {
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return null;
  try {
    const s = admin ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: link, error: linkError } = await s.from("position_private_links")
      .select("position_id,enabled").eq("token", token).maybeSingle();
    if (linkError || !link?.enabled) return null;
    const { data: pos, error: positionError } = await s.from("positions")
      .select("id,status,visibility,is_test_record,organizations(is_test_record,is_demo,name)")
      .eq("id", link.position_id).maybeSingle();
    const org = pos?.organizations;
    if (positionError || !pos || pos.status !== "active" || pos.visibility !== "private" ||
        pos.is_test_record || !org || org.is_test_record || org.is_demo || hasInternalOrgMarker(org.name)) return null;
    return pos.id;
  } catch {
    return null;
  }
}
