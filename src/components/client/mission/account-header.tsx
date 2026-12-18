import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { getClientContext } from "@/lib/client-context.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { useSupportView } from "@/lib/support-view";
import { SectionTabs } from "@/components/workspace/section-tabs";
import { CLIENT_SECTION_GROUPS } from "@/config/workspace-sections";
import { RadarPageHeaderView } from "./radar-page-header";

/**
 * One header on every Account tab, Setup included (review 18 Dec, round 3:
 * "Setup tab loses its header"). With the new look on: eyebrow
 * "DEEP SEARCH RADAR · ACCOUNT" and the workspace's name as the H1, the same
 * on Workspace, Team, Plan & billing, Notifications and Setup; each tab's one
 * Radar line sits right under it. With it off: `classic`, as before.
 *
 * The name comes from the same client-context query (same key) the Account
 * page and the layout already hold, so nothing extra is fetched.
 *
 * Round 3 (one header everywhere): the order is eyebrow, H1, the tab's own
 * Radar line, then the Account tabs. The layout leaves the Account tab row out
 * with the new look on (client.tsx) and this header draws it under the line,
 * so the tabs no longer sit above the eyebrow.
 */
export function AccountRadarHeader({
  classic,
  line,
  children,
}: {
  classic: ReactNode;
  /** The tab's one Radar line (a *RadarLine component; renders nothing off). */
  line?: ReactNode;
  /** Shown under the tabs (Setup's own heading and intro). */
  children?: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return <AccountRadarHeaderInner line={line}>{children}</AccountRadarHeaderInner>;
}

function AccountRadarHeaderInner({ line, children }: { line?: ReactNode; children?: ReactNode }) {
  const ctxFn = useServerFn(getClientContext);
  const orgSearch = useClientOrgSearch();
  const support = useSupportView();
  const ctx = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  // Same params the layout's tab row carries (support view keeps its org).
  const linkSearch =
    support.active && support.organizationId
      ? { org: support.organizationId, preview: support.permissionPreview }
      : undefined;
  return (
    <AccountRadarHeaderView
      name={(ctx.data?.active?.name as string | undefined) ?? null}
      line={line}
      tabs={<SectionTabs groups={CLIENT_SECTION_GROUPS} linkSearch={linkSearch} />}
    >
      {children}
    </AccountRadarHeaderView>
  );
}

export function AccountRadarHeaderView({
  name,
  line,
  tabs,
  children,
}: {
  name: string | null;
  line?: ReactNode;
  tabs?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <RadarPageHeaderView
      eyebrow="Account"
      title={<span className="block truncate">{name ?? "Your account"}</span>}
      testId="account-header"
    >
      {line ? <div data-account-radar-line>{line}</div> : null}
      {tabs ? <div data-account-tabs>{tabs}</div> : null}
      {children}
    </RadarPageHeaderView>
  );
}
