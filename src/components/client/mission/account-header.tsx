import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { getClientContext } from "@/lib/client-context.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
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
 */
export function AccountRadarHeader({
  classic,
  children,
}: {
  classic: ReactNode;
  /** Shown under the title (Setup's own heading and intro). */
  children?: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return <AccountRadarHeaderInner>{children}</AccountRadarHeaderInner>;
}

function AccountRadarHeaderInner({ children }: { children?: ReactNode }) {
  const ctxFn = useServerFn(getClientContext);
  const orgSearch = useClientOrgSearch();
  const ctx = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  return (
    <AccountRadarHeaderView name={(ctx.data?.active?.name as string | undefined) ?? null}>
      {children}
    </AccountRadarHeaderView>
  );
}

export function AccountRadarHeaderView({
  name,
  children,
}: {
  name: string | null;
  children?: ReactNode;
}) {
  return (
    <RadarPageHeaderView
      eyebrow="Account"
      title={<span className="block truncate">{name ?? "Your account"}</span>}
      testId="account-header"
    >
      {children}
    </RadarPageHeaderView>
  );
}
