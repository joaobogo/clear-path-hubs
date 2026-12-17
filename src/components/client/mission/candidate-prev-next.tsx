import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { sortCandidates } from "@/lib/client-candidate-list-filter";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { roleCandidatesKey } from "@/components/client/position-detail/role-candidates";

/**
 * Prev / next candidate on the deep view (spec 9E), in the role's own order:
 * the same list, call, cache key and score sort the role page uses. Hidden
 * until that list loads, and when the candidate is the only one.
 */
export function neighbours(rows: ClientCandidateDTO[], matchId: string) {
  const ordered = sortCandidates(rows, "score");
  const i = ordered.findIndex((c) => c.match_id === matchId);
  if (i < 0) return null;
  return {
    index: i,
    total: ordered.length,
    prev: i > 0 ? ordered[i - 1] : null,
    next: i < ordered.length - 1 ? ordered[i + 1] : null,
  };
}

export function CandidatePrevNext(props: { orgId: string; positionId: string; matchId: string; org?: string }) {
  const listFn = useServerFn(getClientCandidates);
  const q = useQuery({
    queryKey: roleCandidatesKey(props.orgId, props.positionId),
    queryFn: () => listFn({ data: { orgId: props.orgId, positionId: props.positionId } }),
    staleTime: 60_000,
  });
  const n = q.data ? neighbours(q.data as ClientCandidateDTO[], props.matchId) : null;
  if (!n || n.total < 2) return null;
  const link = (c: ClientCandidateDTO, label: string, rel: string) => (
    <Link
      to="/client/candidates/$id"
      params={{ id: c.match_id }}
      search={(props.org ? { org: props.org } : {}) as never}
      className="mc-btn mc-btn--secondary"
      rel={rel}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Other candidates for this role" className="flex items-center gap-2 text-sm">
      {n.prev ? link(n.prev, "← Previous", "prev") : null}
      <span style={{ color: "var(--mc-muted)" }}>
        {n.index + 1} of {n.total}
      </span>
      {n.next ? link(n.next, "Next →", "next") : null}
    </nav>
  );
}
