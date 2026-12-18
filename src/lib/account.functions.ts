// Account overview — the whole-account numbers in one place.
//
// Everything here is computed from real records. Anything the system does not
// hold (plan, invoice period, renewal) comes back as null so the UI can say
// "not on file" instead of inventing a number.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { readSeatsForOrg } from "@/lib/kpis/seats.server";
import { countRolesForOrg } from "@/lib/kpis/open-roles.server";
import { loadConfirmedHires } from "@/lib/kpis/confirmed-hires.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

export type AccountSubscription = {
  plan_name: string | null;
  billing_interval: string | null;
  billing_period_start: string | null;
  billing_period_end: string | null;
  renewal_date: string | null;
  days_to_renewal: number | null;
  pilot_status: string | null;
  pilot_ends_at: string | null;
};

export type AccountSeats = {
  limit: number;
  /** Seats held: active members plus pending invitations. THE headline figure. */
  used: number;
  active: number;
  invited: number;
  remaining: number;
};

export type AccountHires = {
  total: number;
  this_period: number;
  last_90_days: number;
  upcoming_starts: Array<{
    id: string;
    position_title: string | null;
    start_date: string;
  }>;
};

export type AccountOverview = {
  organization: {
    id: string;
    name: string;
    industry: string | null;
    created_at: string | null;
  };
  subscription: AccountSubscription;
  seats: AccountSeats;
  hires: AccountHires;
  roles_open: number;
  roles_total: number;
  generated_at: string;
};

const DAY_MS = 86_400_000;

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(
    (new Date(toIso).getTime() - new Date(fromIso).getTime()) / DAY_MS,
  );
}

export const getAccountOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orgId: string }) =>
    z.object({ orgId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context;

    const ORG_COLUMNS =
      "id, name, industry, created_at, client_seat_limit, plan_name, billing_interval, billing_period_start, billing_period_end, renewal_date, pilot_status, pilot_ends_at";

    // Every read below needs only the org id, so they run at once instead of
    // one after the other (review 18 Dec: Account > Workspace took 5–7 s,
    // most of it six round trips in a row). The memberships read (with a
    // profile join) was dropped: nothing used its rows.
    const { readAccountState } = await import("@/lib/account-state.server");
    const [
      { data: org, error: orgErr },
      { data: positions },
      { data: hires },
      accountState,
      seatCount,
      positionRows,
    ] = await Promise.all([
      supabase.from("organizations").select(ORG_COLUMNS).eq("id", data.orgId).maybeSingle(),
      supabase
        .from("positions")
        .select("id, status, title, is_test_record")
        .eq("organization_id", data.orgId),
      // R02: the canonical confirmed-hire selector, read exactly the way the
      // per-role "N hired" badge reads it, so the tile and the badge below it
      // can never print different numbers.
      loadConfirmedHires(supabase, data.orgId).then((rows) => ({ data: rows })),
      // One account-state reader for plan and seats, so the client Account page,
      // the admin Overview and the admin Access tab print the same figures.
      readAccountState(supabase, data.orgId),
      readSeatsForOrg(supabase, data.orgId),
      // One roles reader. Open roles leave out drafts, archived roles and test
      // records; the total keeps drafts and archived roles, as the Roles page's
      // "All" tab and the admin rollup do. Only test records are never counted.
      countRolesForOrg(supabase, data.orgId),
    ]);
    if (orgErr) throw new Error(orgErr.message);

    let resolved = org as AnyRow | null;

    // The workspace can be readable through membership even when the
    // organization row itself is filtered out (for example an archived
    // workspace). A member should still see their own account numbers rather
    // than a load-failure card, so re-read as the platform after confirming
    // the caller is genuinely a member of this workspace.
    if (!resolved) {
      const { data: membership } = await supabase
        .from("memberships")
        .select("organization_id, status")
        .eq("organization_id", data.orgId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if ((membership as AnyRow | null)?.status === "active") {
        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );
        const { data: asPlatform } = await supabaseAdmin
          .from("organizations")
          .select(ORG_COLUMNS)
          .eq("id", data.orgId)
          .maybeSingle();
        resolved = (asPlatform as AnyRow | null) ?? null;
      }
    }

    if (!resolved) throw new Error("not_found");
    const o = resolved as AnyRow;

    const activeSeats = seatCount.activeMembers;
    const invitedSeats = seatCount.pendingInvites;
    const limit = seatCount.seatLimit;
    const rolesOpen = positionRows.open;

    // One selector decides who is a confirmed hire (R02).
    const hireRows = ((hires as AnyRow[]) ?? []) as AnyRow[];
    const positionTitleById = new Map<string, string | null>(
      (((positions as AnyRow[]) ?? []) as AnyRow[]).map((p) => [
        String(p.id),
        (p.title as string | null) ?? null,
      ]),
    );
    const now = new Date();
    const nowIso = now.toISOString();
    const periodStart = o.billing_period_start as string | null;
    const periodEnd = o.billing_period_end as string | null;

    const inPeriod = (iso: string | null) => {
      if (!iso || !periodStart) return false;
      const t = new Date(iso).getTime();
      const from = new Date(periodStart).getTime();
      const to = periodEnd ? new Date(periodEnd).getTime() : now.getTime();
      return t >= from && t <= to;
    };

    const upcoming = hireRows
      .filter((h) => h.start_date && new Date(h.start_date).getTime() >= now.getTime() - DAY_MS)
      .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)))
      .slice(0, 5)
      .map((h) => ({
        id: String(h.id),
        position_title: h.position_id
          ? (positionTitleById.get(String(h.position_id)) ?? null)
          : null,
        start_date: String(h.start_date),
      }));

    const overview: AccountOverview = {
      organization: {
        id: String(o.id),
        name: String(o.name),
        industry: (o.industry as string | null) ?? null,
        created_at: (o.created_at as string | null) ?? null,
      },
      subscription: {
        plan_name: accountState.plan.label,
        billing_interval: (o.billing_interval as string | null) ?? null,
        billing_period_start: periodStart,
        billing_period_end: periodEnd,
        renewal_date: (o.renewal_date as string | null) ?? null,
        days_to_renewal: o.renewal_date
          ? daysBetween(nowIso, String(o.renewal_date))
          : null,
        pilot_status: (o.pilot_status as string | null) ?? null,
        pilot_ends_at: (o.pilot_ends_at as string | null) ?? null,
      },
      seats: {
        limit,
        used: seatCount.seatsUsed,
        active: activeSeats,
        invited: invitedSeats,
        remaining: seatCount.seatsLeft,
      },
      hires: {
        total: hireRows.length,
        this_period: hireRows.filter((h) => inPeriod(h.hired_at as string | null)).length,
        last_90_days: hireRows.filter(
          (h) =>
            h.hired_at &&
            new Date(h.hired_at).getTime() >= now.getTime() - 90 * DAY_MS,
        ).length,
        upcoming_starts: upcoming,
      },
      roles_open: rolesOpen,
      roles_total: positionRows.total,
      generated_at: nowIso,
    };

    return overview;
  });
