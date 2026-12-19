import type { ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { readWarm, warmKeys } from "@/lib/client/warm-start";
import { clientExperienceQueryKey, useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { MissionCandidateRowsSkeleton, MissionRolesListSkeleton } from "./list-build-in";
import type { ListBuildPage } from "./list-build";

/**
 * The workspace's switch is already known to be on (cached this session or
 * remembered from the last visit). Loaders use it to let the new look open
 * with its header at once instead of waiting on the list.
 */
export function experienceV2Known(qc: QueryClient, orgId: string): boolean {
  const cached = qc.getQueryData<{ v2?: boolean }>(clientExperienceQueryKey(orgId));
  if (cached !== undefined) return cached?.v2 === true;
  return readWarm<{ v2?: boolean }>(warmKeys.experience(orgId))?.data?.v2 === true;
}

// ── Route pending: the page header at once, then the rows' places ──────────

const PENDING_HEADER: Record<ListBuildPage, { eyebrow: string; title: string }> = {
  roles: { eyebrow: "Deep Search Radar · your roles", title: "Roles" },
  candidates: { eyebrow: "Deep Search Radar · candidates", title: "Candidates" },
};

/**
 * Switch on: the page's own header (eyebrow + H1, as the page draws it) and
 * exact-height skeleton rows, bounded by SkeletonTimeout. Switch off:
 * `children`, today's skeleton.
 */
export function ListRoutePending(props: { page: ListBuildPage; children: ReactNode }) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{props.children}</>;
  const h = PENDING_HEADER[props.page];
  const roles = props.page === "roles";
  return (
    <SkeletonTimeout bare>
      <div
        className={roles ? "mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8" : "mx-auto max-w-[1600px] px-4 sm:px-6 py-6 sm:py-8"}
        data-mc-list-pending={props.page}
        role="status"
        aria-live="polite"
      >
        <header className={roles ? "mb-6" : "mb-4"}>
          <p className="mc-eyebrow">{h.eyebrow}</p>
          <h1
            className={
              roles
                ? "mt-1 text-3xl font-semibold tracking-tight sm:text-4xl"
                : "mt-1 text-2xl sm:text-3xl font-semibold tracking-tight"
            }
          >
            {h.title}
          </h1>
          <span className="sr-only">{roles ? "Loading your roles…" : "Loading your candidates…"}</span>
        </header>
        {roles ? <MissionRolesListSkeleton /> : <MissionCandidateRowsSkeleton />}
      </div>
    </SkeletonTimeout>
  );
}
