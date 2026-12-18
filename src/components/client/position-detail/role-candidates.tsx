/**
 * The candidates for one role, on the role page (dashboard v2, D1).
 *
 * Best-scored first, as a list or a stage board, with the top three still in
 * play pre-selected for Compare. It reuses the Candidates page's own list,
 * board and comparison, so a move or a comparison behaves the same on both
 * surfaces; only the scope (this role) and the default order differ.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Columns3, LayoutList, KanbanSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { sortCandidates } from "@/lib/client-candidate-list-filter";
import { COMPARE_MAX, COMPARE_MIN, topCompareSelection } from "@/lib/client-compare";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { plural } from "@/lib/format/plural";
import { CompactList } from "@/components/client/candidates/compact-list";
import { CandidatesBoardView } from "@/components/client/candidates/board-view";
import { CompareSheet } from "@/components/client/candidate-comparison";
import { QueryErrorCard } from "@/components/client/query-error";
import { setRoleSelection } from "@/lib/client/role-selection";

type View = "list" | "board";

/** Query key for one role's candidates; sits under the candidates prefix so
 *  every existing invalidation of the client's candidates refreshes it too. */
export function roleCandidatesKey(orgId: string, positionId: string) {
  return [...kpiCacheKeys.client.candidates(orgId), "role", positionId] as const;
}

export function RoleCandidates({
  orgId,
  positionId,
  orgSearch,
  canEdit,
}: {
  orgId: string;
  positionId: string;
  orgSearch?: string;
  canEdit: boolean;
}) {
  const listFn = useServerFn(getClientCandidates);
  const queryKey = roleCandidatesKey(orgId, positionId);
  const q = useQuery({
    queryKey,
    queryFn: () => listFn({ data: { orgId, positionId } }),
  });

  const rows = useMemo(
    () => sortCandidates((q.data ?? []) as ClientCandidateDTO[], "score"),
    [q.data],
  );

  const [view, setView] = useState<View>("list");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [seeded, setSeeded] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  // Pre-select the top three once, when the first rows arrive. After that the
  // ticks are the client's own; a background refetch never re-ticks anyone.
  // Switch on: nothing is ticked on arrival (QA 17 Dec: three boxes already
  // ticked read as a selection the client never made).
  const experienceV2 = useClientExperienceV2();
  const [autoSeed, setAutoSeed] = useState<string[] | null>(null);
  useEffect(() => {
    if (seeded || !q.data) return;
    if (!experienceV2) {
      const top = topCompareSelection(q.data as ClientCandidateDTO[]);
      setCompareIds(top);
      setAutoSeed(top);
    }
    setSeeded(true);
  }, [q.data, seeded, experienceV2]);
  // The switch can arrive after the rows: drop the automatic ticks then, but
  // never ticks the client made themselves.
  useEffect(() => {
    if (!experienceV2 || !autoSeed) return;
    setCompareIds((prev) =>
      prev.length === autoSeed.length && prev.every((id, i) => id === autoSeed[i]) ? [] : prev,
    );
    setAutoSeed(null);
  }, [experienceV2, autoSeed]);

  // Switch on (QA 18 Dec, finding 5): the ticks are the client's own choice
  // (nothing is pre-ticked), so "Share shortlist" shares exactly those. Off,
  // the top three are ticked for Compare only and the share is unchanged.
  useEffect(() => {
    setRoleSelection(positionId, experienceV2 ? compareIds : []);
  }, [positionId, experienceV2, compareIds]);
  useEffect(() => () => setRoleSelection(positionId, []), [positionId]);

  const toggle = (id: string) =>
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= COMPARE_MAX
          ? prev
          : [...prev, id],
    );

  const selected = rows.filter((r) => compareIds.includes(r.match_id));
  const canCompare = selected.length >= COMPARE_MIN;

  return (
    <section aria-labelledby="role-candidates-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h2 id="role-candidates-heading" className="text-lg font-semibold">
            Candidates
          </h2>
          {q.data && (
            <span className="text-sm text-muted-foreground tabular-nums">{rows.length}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={view}
            onValueChange={(v) => v && setView(v as View)}
            aria-label="Show candidates as"
          >
            <ToggleGroupItem value="list" aria-label="List">
              <LayoutList className="h-4 w-4" aria-hidden />
              <span className="ml-1.5">List</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="board" aria-label="Board">
              <KanbanSquare className="h-4 w-4" aria-hidden />
              <span className="ml-1.5">Board</span>
            </ToggleGroupItem>
          </ToggleGroup>
          <Button
            size="sm"
            onClick={() => setCompareOpen(true)}
            disabled={!canCompare}
            title={canCompare ? undefined : `Tick at least ${COMPARE_MIN} candidates to compare`}
          >
            <Columns3 className="mr-1.5 h-4 w-4" aria-hidden />
            {canCompare ? `Compare ${selected.length}` : "Compare"}
          </Button>
        </div>
      </div>

      {q.isError ? (
        <QueryErrorCard
          title="We couldn't load the candidates for this role"
          error={q.error}
          onRetry={() => q.refetch()}
          compact
        />
      ) : q.isLoading || !q.data ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          No candidates delivered for this role yet.
        </div>
      ) : view === "board" ? (
        <CandidatesBoardView
          rows={rows}
          orgId={orgId}
          queryKey={queryKey}
          canEdit={canEdit}
          refetch={() => q.refetch()}
          showRole={false}
        />
      ) : (
        <>
          <p className="sr-only">
            {plural(compareIds.length, "candidate")} selected to compare, best score first.
          </p>
          <CompactList
            rows={rows}
            orgId={orgId}
            orgSearch={orgSearch}
            compareIds={compareIds}
            onToggleCompare={toggle}
          />
        </>
      )}

      <CompareSheet
        open={compareOpen && canCompare}
        onOpenChange={setCompareOpen}
        candidates={selected}
      />
    </section>
  );
}
