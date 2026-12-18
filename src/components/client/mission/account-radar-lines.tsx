import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPlanState } from "@/lib/plans.functions";
import { getClientNotificationPreferences } from "@/lib/notification-prefs.functions";
import { getClientPositions } from "@/lib/client-positions.functions";
import { getWorkspaceSeatUsage } from "@/lib/collaborator-team.functions";
import { getOnboardingState } from "@/lib/onboarding.functions";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { ONBOARDING_STEPS } from "@/lib/onboarding/onboarding-steps";
import { deriveOnboardingState } from "@/lib/account-state";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarLineView } from "@/components/client/mission/radar-line";
import {
  notificationsRadarText,
  planRadarText,
  setupRadarText,
  teamRadarText,
  workspaceRadarText,
} from "@/components/client/mission/account-radar-text";

/**
 * The Radar line on Account > Plan & billing and Account > Notifications.
 * Switch on only. Each reads the same query (same key, same server function)
 * as the panel below it, so nothing extra is fetched and the line updates the
 * moment the panel does. Until the data is there, and on a failed read, it
 * shows nothing rather than a guess.
 */
export function PlanRadarLine({ orgId }: { orgId: string }) {
  const v2 = useClientExperienceV2();
  return v2 ? <PlanRadarLineInner orgId={orgId} /> : null;
}

function PlanRadarLineInner({ orgId }: { orgId: string }) {
  const fn = useServerFn(getPlanState);
  const q = useQuery({
    queryKey: ["plan-state", orgId],
    queryFn: () => fn({ data: { organizationId: orgId } }),
    placeholderData: (prev) => prev,
  });
  if (!q.data) return null;
  return (
    <RadarLineView testId="plan-radar-line">
      {planRadarText({
        subscription: q.data.subscription,
        allowance: q.data.allowance,
        plan: q.data.plan,
      })}
    </RadarLineView>
  );
}

export function NotificationsRadarLine({ orgId }: { orgId: string }) {
  const v2 = useClientExperienceV2();
  return v2 ? <NotificationsRadarLineInner orgId={orgId} /> : null;
}

function NotificationsRadarLineInner({ orgId }: { orgId: string }) {
  const fn = useServerFn(getClientNotificationPreferences);
  const q = useQuery({
    queryKey: ["client-notification-prefs", orgId],
    queryFn: () => fn({ data: { orgId } }),
  });
  if (!q.data?.preferences) return null;
  return (
    <RadarLineView testId="notifications-radar-line">
      {notificationsRadarText(q.data.preferences)}
    </RadarLineView>
  );
}

/**
 * Account > Workspace: "1 role live, 1 under review". Same query key and
 * server function as the KPI tiles and the "Roles and where they are" panel
 * on that tab, so it reads the cached rows instead of fetching again.
 */
export function WorkspaceRadarLine({ orgId }: { orgId: string }) {
  const v2 = useClientExperienceV2();
  return v2 ? <WorkspaceRadarLineInner orgId={orgId} /> : null;
}

function WorkspaceRadarLineInner({ orgId }: { orgId: string }) {
  const fn = useServerFn(getClientPositions);
  const q = useQuery({
    // Same key as Roles and the sidebar counts (one server call, one cache).
    queryKey: ["client-positions", orgId, "all"],
    queryFn: () => fn({ data: { orgId } }),
    placeholderData: (prev) => prev,
  });
  if (!Array.isArray(q.data)) return null;
  return (
    <RadarLineView testId="workspace-radar-line">
      {workspaceRadarText(q.data as Array<{ status?: unknown; title?: unknown }>)}
    </RadarLineView>
  );
}

/**
 * Account > Team: "3 of 5 seats in use · 2 free to invite your team". Same
 * query key and server function as the Team tab's seat meter, so nothing extra
 * is fetched. Admins only, like the meter (the seat reader is admin-only).
 */
export function TeamRadarLine({ orgId, isAdmin }: { orgId: string; isAdmin: boolean }) {
  const v2 = useClientExperienceV2();
  return v2 && isAdmin ? <TeamRadarLineInner orgId={orgId} /> : null;
}

function TeamRadarLineInner({ orgId }: { orgId: string }) {
  const fn = useServerFn(getWorkspaceSeatUsage);
  const q = useQuery({
    queryKey: kpiCacheKeys.client.seats(orgId),
    queryFn: () => fn({ data: { orgId } }),
  });
  if (!q.data) return null;
  return <RadarLineView testId="team-radar-line">{teamRadarText(q.data)}</RadarLineView>;
}

/**
 * Account > Setup: "3 of 10 set up · next: …". Same query key and server
 * function as the setup checklist below it.
 */
export function SetupRadarLine({ orgId }: { orgId?: string }) {
  const v2 = useClientExperienceV2();
  return v2 ? <SetupRadarLineInner orgId={orgId} /> : null;
}

function SetupRadarLineInner({ orgId }: { orgId?: string }) {
  const fn = useServerFn(getOnboardingState);
  const q = useQuery({
    queryKey: ["onboarding-state", orgId ?? null],
    queryFn: () => fn({ data: orgId ? { organization_id: orgId } : {} }),
    staleTime: 10_000,
  });
  const state = q.data;
  if (!state?.organization_id || !state.can_configure) return null;
  const live =
    deriveOnboardingState({
      storedStatus: state.workspace?.onboarding_status ?? null,
      stepsComplete: state.complete.length,
      stepsTotal: ONBOARDING_STEPS.length,
    }).status === "live";
  return (
    <RadarLineView state={live ? "done" : "idle"} testId="setup-radar-line">
      {setupRadarText({ complete: state.complete, live })}
    </RadarLineView>
  );
}
