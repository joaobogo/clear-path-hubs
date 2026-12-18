import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPlanState } from "@/lib/plans.functions";
import { getClientNotificationPreferences } from "@/lib/notification-prefs.functions";
import { getClientPositions } from "@/lib/client-positions.functions";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarLineView } from "@/components/client/mission/radar-line";
import {
  notificationsRadarText,
  planRadarText,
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
    queryKey: ["client-positions", orgId, "account"],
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
