import { roleFailsProtectedCheck } from "@/lib/jobs/protected-content";
// Public job board — reads via publishable-key client (anon RLS policies).
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { canonicalLocation } from "@/lib/jobs/location-format";
import type { Database } from "@/integrations/supabase/types";
import {
  buildPublicJobFacts,
  resolveCompensation,
} from "@/lib/jobs/public-facts";
import { pilotPreviewAllowed } from "@/lib/screening/pilot-preview.server";
import {
  arrangementLabel,
} from "@/lib/jobs/public-wording";
import { jobDescriptionSummary } from "@/lib/marketing/job-description";
import { QA_E2E_COOKIE, qaEndpointsEnabled } from "@/lib/public-api/qa-endpoint-gate";
import { publicOrgNameOr, hasInternalOrgMarker } from "@/lib/org/public-org-name";



/**
 * QA fixtures are flagged is_test_record and are invisible to the public board.
 * The E2E harness opts in by setting a `qa_e2e` cookie, which is only ever
 * honoured by the local dev server — in any deployed build the opt-in is dead
 * code, so a fixture can never be reachable by a real visitor.
 */
function testRecordsVisible(): boolean {
  if (!qaEndpointsEnabled()) return false;
  let cookie = "";
  try {
    cookie = getRequestHeader("cookie") ?? "";
  } catch {
    return false;
  }
  const match = new RegExp(`(?:^|;\\s*)${QA_E2E_COOKIE}=([^;]+)`).exec(cookie);
  if (!match) return false;
  const value = decodeURIComponent(match[1]);
  const expected = (process.env.QA_SEED_TOKEN ?? "").trim();
  return expected.length > 0 ? value === expected : value.length > 0;
}


function publicClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export type PublicPositionSummary = {
  id: string;
  title: string;
  location: string | null;
  work_model: "remote" | "hybrid" | "onsite" | null;
  employment_type:
    | "full_time"
    | "part_time"
    | "contract"
    | "temporary"
    | "internship"
    | null;
  seniority: string | null;
  organization_name: string;
  /**
   * The tag a card shows for how the work is arranged: the role's own
   * statement in short ("Field-based in London") when it set one, else null
   * and the card falls back to the work model. `false` means the role states
   * its arrangement in a sentence too long for a tag, so no tag is shown.
   */
  work_arrangement_label: string | false | null;
  compensation_display: string | null;
  /** Always non-empty: the range, "Range shared on the first call", or "Not specified". */
  compensation_line: string;

  published_at: string | null;
  /** Last change to the role row; the job sitemap's lastmod. */
  updated_at: string | null;
  /** The employer's closing date (YYYY-MM-DD) from the posting, or null. */
  application_deadline: string | null;
  description_preview: string;
  openings: number;
  facts: { posted: string };
};

// Completeness: description must be at least 40 chars, requirements array non-empty.
const MIN_DESC = 40;

/**
 * The organization gate. A role whose owning organization is flagged
 * test/QA/demo is never publishable, whatever its own visibility and status
 * say — anon cannot read `organizations`, so the check runs through a definer
 * lookup that returns ids only. A failed lookup withholds every id: on this
 * path, silence is the safe answer.
 */
async function publishableIds(
  supabase: ReturnType<typeof publicClient>,
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  if (testRecordsVisible()) return new Set(ids);
  const { data, error } = await (
    supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>
  )("public_publishable_position_ids", { _ids: ids });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown;
  const out = new Set<string>();
  if (Array.isArray(rows)) {
    for (const r of rows) {
      if (typeof r === "string") out.add(r);
      else if (r && typeof r === "object") {
        const v = (r as Record<string, unknown>)["public_publishable_position_ids"] ??
          (r as Record<string, unknown>)["id"];
        if (typeof v === "string") out.add(v);
      }
    }
  }
  return out;
}

export const listPublicPositions = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicPositionSummary[]> => {
    const supabase = publicClient();
    let query = supabase
      .from("positions")
      .select(
        "id,title,location,work_model,employment_type,seniority,description,requirements,preferred_requirements,compensation,compensation_visibility,published_at,updated_at,openings",
      )
      .eq("status", "active")
      .eq("visibility", "public");
    // QA fixtures never appear on the real board.
    if (!testRecordsVisible()) query = query.or("is_test_record.is.null,is_test_record.eq.false");
    const { data: allRows, error } = await query
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(200);
    if (error) throw new Error(error.message);

    const allowed = await publishableIds(supabase, (allRows ?? []).map((p) => p.id));
    // B1: a role whose text screens on a protected attribute is never syndicated.
    const data = (allRows ?? []).filter((p) => allowed.has(p.id) && !roleFailsProtectedCheck(p));

    // The public list uses the same location-country augmentation as the detail
    // page so "Curitiba, PR" becomes "Curitiba, PR, Brazil" without the UI
    // needing to know the structured location table.
    const { data: locationRows } = await supabase
      .from("position_locations")
      .select("position_id,city,region,country,country_code,is_primary,display_order")
      .in("position_id", (data ?? []).map((p) => p.id))
      // Same order as the role page reads them, so a role with no primary
      // location resolves to the same first location (and the same canonical
      // slug) on the board, in the job sitemap and on the page itself.
      .order("display_order", { ascending: true });
    const primaryLocationByPosition = new Map<string, { city?: string | null; country?: string | null; country_code?: string | null }>();
    for (const row of (locationRows ?? []) as { position_id: string; city?: string | null; country?: string | null; country_code?: string | null; is_primary?: boolean }[]) {
      const existing = primaryLocationByPosition.get(row.position_id);
      if (!existing || row.is_primary) {
        primaryLocationByPosition.set(row.position_id, row);
      }
    }

    // Employer identity comes from a definer lookup: anon has no read access to
    // organizations, and it must stay that way (the client list is private).
    const employerNames = new Map<string, string>();
    const ids = (data ?? []).map((p) => p.id);
    if (ids.length > 0) {
      const { data: employers } = await (
        supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>
      )("public_position_employers", { _ids: ids });
      for (const row of (employers ?? []) as { position_id: string; name: string | null }[]) {
        if (row?.position_id && row.name) employerNames.set(row.position_id, row.name);
      }
    }

    const { readPostingWording } = await import("@/lib/jobs/position-builder.server");
    const wording = await readPostingWording(ids);

    return (data ?? [])
      .filter((p) => {
        const desc = (p.description ?? "").trim();
        const reqs = Array.isArray(p.requirements) ? (p.requirements as unknown[]) : [];
        return desc.length >= 80 && reqs.length > 0;
      })
      // A demo/test workspace's role must never be public: the Northwind demo
      // job sat on the live board accepting real applications (audit #3,
      // finding 7). The internal marker on the RAW org name is the signal.
      .filter((p) => !hasInternalOrgMarker(employerNames.get(p.id)))
      .map((p) => {
        const comp = resolveCompensation(
          p.compensation,
          (p as { compensation_visibility?: string | null }).compensation_visibility,
        );
        const desc = (p.description ?? "").trim();
        const own = wording.get(p.id);
        return {
          id: p.id,
          title: p.title,
          location: canonicalLocation(p.location, primaryLocationByPosition.get(p.id)),
          work_model: p.work_model,
          employment_type: p.employment_type,
          seniority: p.seniority,
          organization_name:
            own?.employer_label ||
            publicOrgNameOr(employerNames.get(p.id), "Hiring Organization"),
          work_arrangement_label: own?.work_arrangement
            ? arrangementLabel(own.work_arrangement) || false
            : null,
          compensation_display: comp.display,
          compensation_line: comp.line,

          published_at: p.published_at,
          updated_at: (p as { updated_at?: string | null }).updated_at ?? null,
          application_deadline: own?.application_deadline || null,
          // Markdown marks and headings never reach a card: the preview is the
          // first real sentence of prose.
          description_preview: own?.headline || jobDescriptionSummary(desc, 220),
          openings: (p as { openings?: number }).openings ?? 1,
          facts: { posted: buildPublicJobFacts({ ...p, employment_type: p.employment_type as any, published_at: p.published_at, description: desc }).posted },
        };
      });
  },
);

/**
 * Minimal, safe lookup for a role that is no longer open (paused, filled,
 * closed, archived) so the public page can say so instead of 404-ing.
 */
export const getPositionClosure = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    // EXECUTE on public_position_closure is granted to service_role only
    // (anon was revoked deliberately), so run it server-side. The function
    // itself returns only public-safe fields for non-active public roles.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = supabaseAdmin;
    const { data: row, error } = await (
      supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>
    )("public_position_closure", {
      _id: data.id,
    });
    if (error) return null;
    if (!row) return null;
    const r = row as { id: string; title: string; status: string; organization_name: string };
    return { ...r, organization_name: publicOrgNameOr(r.organization_name, "Hiring Organization") };
  });

export const getPublicPosition = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const supabase = publicClient();
    let detail = supabase
      .from("positions")
      .select(
        "id,title,department,location,work_model,employment_type,seniority,description,requirements,preferred_requirements,compensation,compensation_visibility,primary_timezone,timezone_overlap_hours,work_authorization,published_at,openings,status",
      )
      .eq("id", data.id)
      .in("status", ["active", "paused"])
      .eq("visibility", "public");
    const previewAllowed = await pilotPreviewAllowed(data.id);
    if (!testRecordsVisible() && !previewAllowed) {
      detail = detail.or("is_test_record.is.null,is_test_record.eq.false");
    }
    const { data: pos, error } = await detail.maybeSingle();
    if (error) throw new Error(error.message);
    if (!pos) return null;

    // Organization-level gate: a test/QA/demo org's role is not public.
    if (!previewAllowed) {
      const allowed = await publishableIds(supabase, [pos.id]);
      if (!allowed.has(pos.id)) return null;
    }

    const { data: employerRow } = await supabase.rpc("public_position_employer", { _id: pos.id });
    if (hasInternalOrgMarker((employerRow as { name?: string } | null)?.name)) return null;
    const { buildCandidatePosition } = await import("@/lib/jobs/position-builder.server");
    return buildCandidatePosition(supabase, pos);
  });
