// Workspace context, branding and onboarding state.
// Thin server-function wrapper: helpers live in client-shared.server.ts.
import { createServerFn } from "@tanstack/react-start";
import { briefField } from "@/lib/position-info-requests";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { CLIENT_PERMISSIONS, type ClientPermission } from "@/lib/authz";
import { computeRoleLaunchState } from "@/lib/role-launch.server";
import { DECLINE_REASONS } from "@/lib/client-decision-reasons";
import { DEAL_BREAKER_REASON_CODES, normalizeDealBreakers } from "@/lib/client-deal-breakers";

import {
  CLIENT_CANDIDATE_SELECT,
  loadKpiRows,
  loadRoleStageDates,
  computeKpis,
  loadClientEvidenceItems,
  toClientCandidateDTO,
  TOP_FIT_LABELS,
  type MatchStage,
  type KpiRow,
} from "@/lib/client-kpi.server";
import {
  buildPipelineStatusLine,
  buildPipelineActionLabel,
  type PipelineStatusInput,
} from "@/lib/client-pipeline-language";
import { computeRoleProgress } from "@/lib/client-role-progress";
import { computeClientRoleStatus } from "@/lib/client-role-status";
import { computeRoleRisk } from "@/lib/client-role-risk";
import { computeHiringHealth } from "@/lib/client-hiring-health";
import { buildQueue, type QueueItem } from "@/lib/client-decision-queue";
import { buildOfferRow } from "@/lib/client-offer-holder";
import { computeNextMilestone } from "@/lib/client-next-milestone";
import { buildRoleTimeline } from "@/lib/client-role-timeline";
import { assertWorkspaceAccess, readWorkspaceAccess } from "@/lib/authz/workspace-access";
import { hydrateClientCandidateProfiles } from "@/lib/client-candidate-hydrate.server";
import {
  advanceGateError,
  stageNeedsAgreedBrief,
  evaluateAdvanceGate,
} from "@/lib/client/advance-gate";
import { assessFreshness, type Freshness } from "@/lib/scoring/score-freshness";
import { publicOrgNameOr } from "@/lib/org/public-org-name";
import { isDemoWorkspace } from "@/lib/client/demo-launch";
import { bootExtrasFrom, type ContextBootExtras } from "@/lib/client/context-boot";

import {
  type AnyRow,
  type ClientRole,
  type CandidateFilter,
  type ClientActionKey,
  traceId,
  resolveContext,
  HEX_COLOR,
  brandingSchema,
  pipelineLanguageInput,
  nextMilestoneFor,
  STAGE_GRAPH,
  assertNotSupportViewReadOnly,
  assertEditor,
  loadMatch,
  writeAudit,
  UNDO_WINDOW_MS,
  ACTION_TO_STAGE,
  CLIENT_ACTION_KEYS,
  REASON_REQUIRED,
  CLIENT_DECLINE_CODES,
  assertOrgAdmin,
  clientMemberRoleZ,
  notifPrefsShape,
  companyProfileZ,
  notifPrefsZ,
  timezoneZ,
  confirmBlueprintSchema,
} from "@/lib/client-shared.server";

/** organizations.is_demo for a workspace the caller was already allowed into; null when unknown. */
async function readWorkspaceIsDemo(orgId: string): Promise<boolean | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as AnyRow)
      .from("organizations")
      .select("id, is_demo")
      .eq("id", orgId)
      .maybeSingle();
    if (error) return null;
    return isDemoWorkspace(data);
  } catch {
    return null;
  }
}

/** The pre-embed path: parent name, role probe and demo flag as separate reads. */
async function readBootExtrasSeparately(
  supabase: AnyRow,
  orgId: string,
  parentId: string | null,
): Promise<ContextBootExtras> {
  // Whether the workspace has any role yet. The welcome tour waits until it
  // does, so it never covers the first "New role" form after sign-up
  // (onboarding-tour-gate.ts). A failed read reads as unknown (null), and
  // unknown keeps the tour closed. An existence probe, not a business figure.
  // Wave 5 (CLS): whether this is the demo workspace rides along, so the
  // "Demo workspace" bar paints with the workspace.
  const [parentRes, { data: anyRole, error: anyRoleError }, isDemo] = await Promise.all([
    parentId
      ? supabase.from("organizations").select("name").eq("id", parentId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("positions").select("id").eq("organization_id", orgId).limit(1),
    readWorkspaceIsDemo(orgId),
  ]);
  return {
    parentName: ((parentRes as { data?: { name?: string | null } | null }).data?.name ?? null) as
      | string
      | null,
    hasRoles: anyRoleError ? null : (anyRole ?? []).length > 0,
    isDemo,
    experienceV2: null,
  };
}

export const getClientContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { orgId?: string }) => input ?? {})
  .handler(async ({ context, data }) => {
    // The workspace lookup and the caller's own profile are independent, so
    // they go out together (round 3 speed pass: every client screen waits on
    // this call before its own reads can start).
    const [{ active, memberships, isStaff }, { data: prof }] = await Promise.all([
      resolveContext(context.supabase, context.userId, data.orgId, { withBoot: true }),
      context.supabase
        .from("profiles")
        .select("full_name, timezone, client_onboarding_dismissed_at")
        .eq("auth_user_id", context.userId)
        .maybeSingle(),
    ]);
    const onboarding = {
      dismissed_at:
        (prof as { client_onboarding_dismissed_at?: string | null } | null)
          ?.client_onboarding_dismissed_at ?? null,
      timezone: (prof as { timezone?: string | null } | null)?.timezone ?? null,
      display_name: (prof as { full_name?: string | null } | null)?.full_name ?? null,
    };
    if (!active) {
      return {
        active: null as null | {
          organization_id: string;
          role: ClientRole;
          name: string;
          industry: string | null;
          parent_organization_id: string | null;
          logo_url: string | null;
          brand_display_name: string | null;
          brand_primary_color: string | null;
          brand_accent_color: string | null;
          parent_name: string | null;
          is_demo: boolean | null;
          experience_v2: boolean | null;
          permissions: ClientPermission[];
        },

        organizations: memberships.map((m) => ({
          id: m.organization_id,
          role: m.role as ClientRole,
          name: publicOrgNameOr(m.organizations?.name, "Organization"),
        })),
        isStaff,
        onboarding: { ...onboarding, has_roles: null as boolean | null },
      };
    }
    const parentId = (active.organizations?.parent_organization_id ?? null) as string | null;
    // Cold-load speed: these normally arrive embedded in the workspace read
    // above (context-boot.ts), so the whole call is one round trip. Only when
    // they did not (fallback read) are they fetched separately, as before.
    const embedded = bootExtrasFrom(active.organizations);
    const { parentName, hasRoles, isDemo, experienceV2 } =
      embedded ?? (await readBootExtrasSeparately(context.supabase, active.organization_id, parentId));
    return {
      active: {
        organization_id: active.organization_id,
        role: active.role as ClientRole,
        // Bookkeeping suffixes — "(Demo)", "[Test]" — are for telling
        // workspaces apart in the admin console. The public job board already
        // strips them; the workspace sidebar, headings and Account page were
        // still printing the stored value, so the client's own product carried
        // an internal marker the public site was careful to hide.
        name: publicOrgNameOr(active.organizations?.name, "Organization"),
        industry: (active.organizations?.industry ?? null) as string | null,
        parent_organization_id: parentId,
        logo_url: (active.organizations?.logo_url ?? null) as string | null,
        brand_display_name: (active.organizations?.brand_display_name ?? null) as string | null,
        brand_primary_color: (active.organizations?.brand_primary_color ?? null) as string | null,
        brand_accent_color: (active.organizations?.brand_accent_color ?? null) as string | null,
        parent_name: parentName,
        is_demo: isDemo,
        // The look switch (the organization column) for this
        // workspace, read with the same access as getClientExperienceFlag;
        // null when unknown, and the layout then asks for it separately.
        experience_v2: experienceV2,
        // Server-verified seat permissions. UI uses these to hide controls;
        // RLS + server assertions independently enforce the same rules.
        permissions: (active.permissions ?? []) as ClientPermission[],
      },

      organizations: memberships.map((m) => ({
        id: m.organization_id,
        role: m.role as ClientRole,
        name: publicOrgNameOr(m.organizations?.name, "Organization"),
      })),
      isStaff,
      onboarding: { ...onboarding, has_roles: hasRoles },
    };
  });

export const dismissClientOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ client_onboarding_dismissed_at: new Date().toISOString() })
      .eq("auth_user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const resetClientOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ client_onboarding_dismissed_at: null })
      .eq("auth_user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const updateClientBranding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof brandingSchema>) => brandingSchema.parse(input))
  .handler(async ({ context, data }) => {
    // Must be a client_admin of this org (or platform staff).
    const access = await readWorkspaceAccess(context.supabase, context.userId, data.orgId);
    if (!access.isAdmin) {
      throw new Error("Only client admins can update branding.");
    }
    const { error } = await context.supabase
      .from("organizations")
      .update({
        logo_url: data.logo_url,
        brand_display_name: data.brand_display_name,
        brand_primary_color: data.brand_primary_color,
        brand_accent_color: data.brand_accent_color,
      })
      .eq("id", data.orgId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
