import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dna, ArrowRight } from "lucide-react";
import { resurfaceForPosition } from "@/lib/talent-memory.functions";
import { plural } from "@/lib/format/plural";

/**
 * "X people in your talent pool match this role" (D9). Counts the same
 * suggestions the talent pool would resurface for this role: pool members
 * with requirement overlap who are not already on it. Read-only; hidden at 0.
 */
export function PoolMatchesLine({
  orgId,
  positionId,
  orgSearch,
}: {
  orgId: string;
  positionId: string;
  orgSearch?: string;
}) {
  const resurfaceFn = useServerFn(resurfaceForPosition);
  const { data } = useQuery({
    queryKey: ["talent-memory", "resurface", orgId, positionId, "count"],
    queryFn: () => resurfaceFn({ data: { orgId, positionId, limit: 50 } }),
    staleTime: 5 * 60_000,
  });
  const count = (data?.candidates ?? []).filter((c) => c.match_score > 0).length;
  if (count === 0) return null;
  return (
    <Link
      to="/client/talent-pool"
      search={orgSearch ? ({ org: orgSearch } as never) : undefined}
      className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
    >
      <Dna className="h-4 w-4" aria-hidden />
      {plural(count, "person", "people")} in your talent pool match this role
      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  );
}
