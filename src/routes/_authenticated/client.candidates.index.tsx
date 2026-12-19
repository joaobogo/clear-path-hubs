import { handleListKey } from "@/lib/client/list-keyboard";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { ListeningStrip } from "@/components/client/mission/listening-strip";
import { MissionCompareTray } from "@/components/client/mission/compare-tray";
import { StageChips } from "@/components/client/mission/stage-chips";
import { MissionCandidateRows } from "@/components/client/mission/candidate-rows";
import {
  candidatesListCached,
  MissionCandidateRowsSkeleton,
  useListBuild,
} from "@/components/client/mission/list-build-in";
import { experienceV2Known, ListRoutePending } from "@/components/client/mission/list-route-pending";
import { topTitle } from "@/lib/client/listening-strip";
import { classifyBand } from "@/lib/scoring/bands";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  loadCompareSelection,
  saveCompareSelection,
  clearCompareSelection,
} from "@/lib/client-compare-store";

import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { getClientContext } from "@/lib/client-context.functions";
import { loadClientOverview } from "@/lib/client-overview.functions";
import { getClientPositions } from "@/lib/client-positions.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { orgGate, panelState, useStuckAfter } from "@/lib/client/panel-gate";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { allCandidatesInitial } from "@/lib/client/shared-query-cache";
import { loaderClientOrgId } from "@/lib/client/route-prefetch";
import { VisibilityNote } from "@/components/client/visibility-note";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CompareTray, CompareSheet } from "@/components/client/candidate-comparison";
import { compareEligibility, COMPARE_MAX, COMPARE_MIN } from "@/lib/client-compare";
import { QueryErrorCard } from "@/components/client/query-error";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { filterAndSortCandidates } from "@/lib/client-candidate-list-filter";
import { makeWorkspacePending } from "@/components/workspace/pending-states";
import {
  STAGE_OPTIONS,
  FIT_OPTIONS,
  CRITICAL_OPTIONS,
  REVIEW_OPTIONS,
} from "@/components/client/candidates/constants";
import { HiringSnapshot } from "@/components/client/candidates/hiring-snapshot";
import { CandidatesFiltersPanel } from "@/components/client/candidates/filters-panel";
import { CandidatesEmptyState } from "@/components/client/candidates/candidates-empty-state";
import { InReviewStrip } from "@/components/client/candidates/in-review-strip";
import { CompactList } from "@/components/client/candidates/compact-list";
import { BulkCvDownloadButton } from "@/components/client/candidates/bulk-cv-download";
import { CandidatesBoardView } from "@/components/client/candidates/board-view";
import { APP_LOCALE, WORKSPACE_TIMEZONE, formatDate } from "@/lib/format/datetime";
import { plural } from "@/lib/format/plural";
import { computeCandidateKpis } from "@/lib/client/candidate-kpi";

const searchSchema = z.object({
  q: fallback(z.string(), "").default(""),
  position: fallback(z.string(), "").default(""),
  stage: fallback(z.string(), "all").default("all"),
  fit: fallback(z.string(), "all").default("all"),
  critical: fallback(z.string(), "all").default("all"),
  // Unfiltered by default: a filtered-by-default list made "All candidates"
  // links look broken. "Awaiting your review" is one click away as a chip.
  review: fallback(z.string(), "all").default("all"),
  availability: fallback(z.string(), "all").default("all"),
  minExp: fallback(z.string(), "").default(""),
  location: fallback(z.string(), "").default(""),
  sort: fallback(z.string(), "score").default("score"),
  view: fallback(z.enum(["list", "compare", "board"]), "list").default("list"),
  org: fallback(z.string().uuid().optional(), undefined),
  // Canonical KPI drill-through key. Mirrors client-kpi.server predicates:
  // "top" → isTopMatch (band ∈ exceptional|top|strong)
  // "interview_pipeline" → isInInterview (stage ∈ interview_process|offer OR active interview)
  filter: fallback(z.enum(["all", "top", "interview_pipeline"]), "all").default("all"),
  // Unicorn-only shortcut: candidates at or above 95.
  // Rule lives in scoring/bands.ts.
  unicorn: fallback(z.string(), "0").default("0"),
  // Comma-separated match IDs for shareable comparison links.
  compare: fallback(z.string(), "").default(""),
});

const RoutePending = makeWorkspacePending({ shape: "rows", kpis: true, width: "7xl" });
export const Route = createFileRoute("/_authenticated/client/candidates/")({
  pendingMs: 150,
  // Switch on (wave 5): the page header at once and exact-height row
  // skeletons; switch off: today's skeleton.
  pendingComponent: () => (
    <ListRoutePending page="candidates">
      <RoutePending />
    </ListRoutePending>
  ),
  errorComponent: makeRouteErrorComponent(
    "client",
    "src/routes/_authenticated/client.candidates.index.tsx",
  ),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  validateSearch: zodValidator(searchSchema),
  // One loading state (QA M7): the first list is fetched before the page
  // paints, so the route skeleton is the only one shown. Only the workspace
  // is a dependency: changing a filter keeps the list on screen (placeholder
  // data) instead of returning to the route skeleton.
  loaderDeps: ({ search }) => ({ org: search.org ?? null }),
  //
  // Wave 5: the loader also says whether the list was cold (nothing cached)
  // when it started, so the page knows to build its rows in. With the new
  // look already known to be on, the page does not wait for the list: its
  // header shows at once and the rows rise in when they arrive.
  loader: async ({ context, deps, location }): Promise<{ cold: boolean } | undefined> => {
    try {
      // Last visit's workspace answer when there is one (warm start), so the
      // list read does not wait for the context round trip first.
      const orgId = await loaderClientOrgId(context.queryClient, deps.org);
      if (!orgId) return;
      const s = searchSchema.parse(location.search ?? {});
      const queryKey = ["client-candidates", orgId, s.position, s.stage, s.fit, s.filter];
      const sharesAll = !s.position && s.fit === "all";
      const cold = !candidatesListCached(context.queryClient, queryKey, orgId, sharesAll);
      const read = context.queryClient.ensureQueryData({
        queryKey,
        // The Overview already read every candidate: open with that answer.
        ...(sharesAll ? allCandidatesInitial(context.queryClient, orgId) : {}),
        queryFn: () =>
          withQueryTimeout(
            getClientCandidates({
              data: { orgId, positionId: s.position || undefined, fitBand: s.fit !== "all" ? s.fit : undefined },
            }),
          ),
      });
      if (cold && experienceV2Known(context.queryClient, orgId)) {
        void read.catch(() => undefined);
        return { cold };
      }
      await read;
      return { cold };
    } catch {
      // The page's own queries retry and show the reason.
    }
  },
  head: () => ({
    meta: [{ title: "Candidates · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  component: CandidatesPage,
});

function CandidatesPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const ctxFn = useServerFn(getClientContext);
  const listFn = useServerFn(getClientCandidates);
  const overviewFn = useServerFn(loadClientOverview);
  const positionsFn = useServerFn(getClientPositions);
  const orgSearch = useClientOrgSearch();
  const qc = useQueryClient();
  const loaderData = Route.useLoaderData();
  // Client experience switch (Phase 4, Screens 6 and 8).
  const experienceV2 = useClientExperienceV2();
  // Switch on: J / K move through the candidates (spec 9B).
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!experienceV2) return;
    const onKey = (e: KeyboardEvent) => void handleListKey(e, listRef.current);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [experienceV2]);

  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => withQueryTimeout(ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} })),
  });
  const ctx = ctxQuery.data;
  const orgId = ctx?.active?.organization_id;
  const isSupportView = !!ctx?.isStaff && !!orgSearch;

  const overviewQuery = useQuery({
    queryKey: ["client-overview", orgId],
    queryFn: () => withQueryTimeout(overviewFn({ data: { orgId: orgId! } })),
    enabled: !!orgId,
    placeholderData: (prev) => prev,
  });
  const { data: overview, isFetching: kpisLoading } = overviewQuery;

  // Same key as the Roles page: the same server call, so either screen opens
  // with what the other one already read.
  const { data: positions = [] } = useQuery({
    queryKey: ["client-positions", orgId, "all"],
    queryFn: () => positionsFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
  });

  const {
    data: rowsRaw = [],
    status: rowsStatus,
    isFetching,
    isLoading,
    isError,
    error: rowsError,
    refetch,
  } = useQuery({
    queryKey: [
      "client-candidates",
      orgId,
      search.position,
      search.stage,
      search.fit,
      search.filter,
    ],
    queryFn: () =>
      withQueryTimeout(
        listFn({
          data: {
            orgId: orgId!,
            positionId: search.position || undefined,
            fitBand: search.fit !== "all" ? search.fit : undefined,
          },
        }),
      ),
    enabled: !!orgId,
    placeholderData: (prev) => prev,
    // Coming from the Overview, which already read every candidate: show that
    // at once (refreshed in place when it is old) instead of a skeleton.
    ...(!search.position && search.fit === "all" ? allCandidatesInitial(qc, orgId) : {}),
  });

  // Wave 5: build the rows in on the first load of the session, unless they
  // were already cached when the page started loading (warm: show at once).
  const [rowsWarmAtStart] = useState(() => loaderData?.cold !== true && rowsStatus === "success");
  const listBuild = useListBuild(
    "candidates",
    rowsWarmAtStart,
    rowsStatus === "success",
    Math.min((rowsRaw as ClientCandidateDTO[]).length, 24),
  );
  const listAnimate = experienceV2 && listBuild;

  // "Scored" on the Radar line is what the radar did for the role, so it must
  // not follow the fit-band filter (known bug, report 18 Dec): the list query
  // asks the server for one band only, so with a band chosen the line reads
  // every band from its own query. Without a band it is the same rows.
  const anyFitQuery = useQuery({
    queryKey: ["client-candidates", orgId, search.position, "any-fit"],
    queryFn: () =>
      withQueryTimeout(
        listFn({ data: { orgId: orgId!, positionId: search.position || undefined } }),
      ),
    enabled: !!orgId && experienceV2 && search.fit !== "all",
    placeholderData: (prev) => prev,
  });
  const scoredRows: ClientCandidateDTO[] | null =
    search.fit === "all"
      ? rowsStatus === "success"
        ? (rowsRaw as ClientCandidateDTO[])
        : null
      : ((anyFitQuery.data as ClientCandidateDTO[] | undefined) ?? null);

  // Tile counts come from the same rows the board and list render, so they update
  // the moment a candidate is moved — including the optimistic board update.
  // The workspace hire figure is used only once it has actually arrived: passing
  // a 0 default made the "Hired" tile flip to 0 whenever the summary query was
  // still in flight, while the candidate itself still read "Hired".
  const rowKpis = useMemo(() => {
    if (rowsStatus !== "success") return undefined;
    return computeCandidateKpis(rowsRaw as ClientCandidateDTO[], overview?.kpis?.hires);
  }, [rowsRaw, rowsStatus, overview?.kpis?.hires]);

  // The overview query is still used for the workspace timestamp and as a fallback
  // while the candidate list is in its first load.
  const mergedKpis = rowKpis ?? overview?.kpis;

  useEffect(() => {
    const onRefresh = () => refetch();
    window.addEventListener("client:refresh", onRefresh);
    return () => window.removeEventListener("client:refresh", onRefresh);
  }, [refetch]);

  // The workspace lookup gates the list and the KPI tiles. If it fails, both
  // must show a reason and a Retry — never a skeleton and never a zeroed tile.
  const gate = orgGate(ctxQuery, orgId);
  const hasRows = (rowsRaw as ClientCandidateDTO[]).length > 0;
  const listStuck = useStuckAfter(!hasRows && !gate.failed && !isError);
  const listPanel = panelState({
    gate,
    hasData: hasRows,
    isFetching: isFetching || isLoading,
    isError,
    error: rowsError,
    stuck: listStuck,
  });
  const kpiStuck = useStuckAfter(!mergedKpis && !gate.failed && !isError);
  const kpiPanel = panelState({
    gate,
    hasData: mergedKpis !== undefined,
    isFetching: isLoading || isFetching,
    isError: isError,
    error: rowsError,
    stuck: kpiStuck,
  });
  const retryAll = async () => {
    if (gate.failed) await gate.retry();
    await refetch();
    await overviewQuery.refetch();
  };

  // Availability values are derived from the authorized set only — never a fixed
  // list, so the filter can't hint at candidates the client cannot see.
  const availabilityOptions = useMemo(
    () =>
      Array.from(
        new Set(
          (rowsRaw as ClientCandidateDTO[])
            .map((c) => c.candidate.availability?.trim())
            .filter((v): v is string => !!v),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [rowsRaw],
  );

  // Client-side filter + sort applied to the sanitized DTOs. The predicates
  // live in one tested module so the chips and the KPI drill-throughs cannot
  // drift from the tile definitions.
  const filtered = useMemo(
    () => filterAndSortCandidates(rowsRaw as ClientCandidateDTO[], search),
    [rowsRaw, search],
  );

  // Bounded pagination — clamp render to a fixed page size so no unbounded lists ship.
  const PAGE_SIZE = 24;
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [
    search.q,
    search.position,
    search.stage,
    search.fit,
    search.critical,
    search.review,
    search.availability,
    search.minExp,
    search.location,
    search.sort,
    search.filter,
    search.unicorn,
    orgId,
  ]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Comparison state — seed from ?compare= (highest priority), or from local
  // storage ONLY when the URL explicitly reopens the comparison view. A fresh
  // visit must start with nothing selected: silently restoring a previous
  // session's ticks made the button read "Compare 1 side by side" with no
  // visible selection anywhere, and the first click on a candidate appeared
  // to toggle them OFF.
  const initialCompare = useMemo(() => {
    if (search.compare) {
      return search.compare
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);
    }
    if (search.view === "compare" && orgId) return loadCompareSelection(orgId);
    return [];
  }, [search.compare, search.view, orgId]);

  const [compareIds, setCompareIds] = useState<string[]>(initialCompare);
  const [compareOpen, setCompareOpen] = useState(false);

  // Hydrate URL/storage selection once, and open the comparison drawer only when
  // the user explicitly asked for it.
  const didHydrate = useRef(false);
  useEffect(() => {
    if (didHydrate.current) return;
    didHydrate.current = true;
    if (initialCompare.length > 0) {
      setCompareIds(initialCompare);
      if (search.view === "compare") setCompareOpen(true);
    }
  }, [initialCompare, search.view]);

  // Sync state to local storage when it changes.
  useEffect(() => {
    if (!orgId) return;
    if (compareIds.length > 0) {
      saveCompareSelection(orgId, compareIds);
    } else {
      clearCompareSelection(orgId);
    }
  }, [compareIds, orgId]);

  useEffect(() => {
    // Drop any selection that is no longer client-visible (tenant switch, filter change to hidden rows).
    // EXCEPT if we just loaded the page and are initializing from storage/URL.
    if (!rowsRaw || (rowsRaw as ClientCandidateDTO[]).length === 0 || initialCompare.length > 0)
      return;

    setCompareIds((ids) => {
      if (ids.length === 0) return ids;
      const rows = rowsRaw as ClientCandidateDTO[];
      const next = ids.filter((id) => rows.some((r) => r.match_id === id));
      if (next.length === ids.length && next.every((v, i) => v === ids[i])) return ids;
      return next;
    });
  }, [rowsRaw, orgId]);

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((prev) => {
      const isSelected = prev.includes(id);
      if (isSelected) return prev.filter((i) => i !== id);
      if (prev.length >= COMPARE_MAX) return prev;
      return [...prev, id];
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
    if (orgId) {
      clearCompareSelection(orgId);
    }
  }, [orgId]);

  const selectedCandidates = useMemo(
    () =>
      compareIds
        .map((id) => (rowsRaw as ClientCandidateDTO[]).find((r) => r.match_id === id))
        .filter(Boolean) as ClientCandidateDTO[],
    [compareIds, rowsRaw],
  );

  // Bulk CV download targets — only the ticked candidates. Both Compare and
  // Download stay disabled until 2–4 candidates are selected.
  const cvTargets = useMemo(
    () =>
      selectedCandidates.map((c) => ({
        matchId: c.match_id,
        name: c.candidate.display_name,
      })),
    [selectedCandidates],
  );

  const bulkDownloadDisabledReason = useMemo(() => {
    if (selectedCandidates.length < COMPARE_MIN) {
      return `Select at least ${COMPARE_MIN} candidates to download`;
    }
    if (selectedCandidates.length > COMPARE_MAX) {
      return `Download up to ${COMPARE_MAX} CVs at a time`;
    }
    return null;
  }, [selectedCandidates.length]);

  const compareCheck = compareEligibility(selectedCandidates);
  const crossPosition = !compareCheck.ok && selectedCandidates.length >= 2;

  const setF = (patch: Partial<typeof search>) =>
    navigate({ search: { ...search, ...patch } as never });

  // Board edit rights mirror the role board exactly: viewers get a read-only
  // board, and support mode never mutates a client's pipeline.
  const boardCanEdit =
    !isSupportView &&
    (ctx?.active?.role === "client_admin" ||
      ctx?.active?.role === "client_editor" ||
      ctx?.active?.role === "platform_admin" ||
      ctx?.active?.role === "operations");

  const activeFilters = [
    search.position && {
      key: "position",
      // While the role list is still loading we say "this role" — never a UUID.
      label: `Role: ${
        (positions as Array<{ id: string; title: string }>).find((p) => p.id === search.position)
          ?.title ?? "this role"
      }`,
    },
    search.stage !== "all" && {
      key: "stage",
      label: STAGE_OPTIONS.find((s) => s.key === search.stage)?.label,
    },
    search.fit !== "all" && {
      key: "fit",
      label: FIT_OPTIONS.find((s) => s.key === search.fit)?.label,
    },
    search.critical !== "all" && {
      key: "critical",
      label: CRITICAL_OPTIONS.find((o) => o.key === search.critical)?.label,
    },
    search.review !== "all" && {
      key: "review",
      label: REVIEW_OPTIONS.find((o) => o.key === search.review)?.label,
    },
    search.availability !== "all" && {
      key: "availability",
      label: `Availability: ${search.availability}`,
    },
    search.minExp && { key: "minExp", label: `${search.minExp}+ years experience` },
    search.location && { key: "location", label: `Location: ${search.location}` },
    search.q && { key: "q", label: `Search: ${search.q}` },
  ].filter(Boolean) as { key: string; label: string }[];

  const clearFilters = () =>
    navigate({
      search: {
        ...search,
        q: "",
        position: "",
        stage: "all",
        fit: "all",
        critical: "all",
        review: "all",
        availability: "all",
        minExp: "",
        location: "",
        filter: "all",
        unicorn: "0",
      } as never,
    });

  // If the decision-first default hides everything, fall back to all candidates
  // once — a client should never land on an empty list when rows exist.
  const relaxed = useRef(false);
  useEffect(() => {
    if (relaxed.current) return;
    if (search.review !== "awaiting") {
      relaxed.current = true;
      return;
    }
    const rows = rowsRaw as ClientCandidateDTO[];
    if (rows.length === 0) return;
    relaxed.current = true;
    if (!rows.some((c) => c.stage === "delivered")) {
      navigate({ search: { ...search, review: "all" } as never, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsRaw]);

  // "Your top 6 · Senior IP Attorney" when one role is selected (Screen 6).
  const v2Title = topTitle(
    rowsStatus === "success" ? filtered.length : 0,
    search.position
      ? (positions as Array<{ id: string; title: string }>).find((p) => p.id === search.position)?.title
      : null,
    rowsStatus === "success"
      ? (filtered as ClientCandidateDTO[]).filter(
          (c) => typeof c.score === "number" && classifyBand(c.score) === "not_recommended",
        ).length
      : 0,
  );

  return (
    <div ref={listRef} className="mx-auto max-w-[1600px] px-4 sm:px-6 py-6 sm:py-8 pb-24 sm:pb-28">
      {/* Header. Switch on (round 3): eyebrow → H1 → Radar line, the one
          page-header pattern; the Radar line used to sit above the H1. */}
      <header
        className={`grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end ${experienceV2 ? "mb-4" : "mb-6"}`}
      >
        <div className="min-w-0">
          {experienceV2 ? <p className="mc-eyebrow">Deep Search Radar · candidates</p> : null}
          {experienceV2 && v2Title ? (
            <>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight">{v2Title}</h1>
              <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
                Ranked, vetted and reviewed by senior recruiters. Tap a candidate to see the evidence.
              </p>
            </>
          ) : (
            <h1 className={`${experienceV2 ? "mt-1 " : ""}text-2xl sm:text-3xl font-semibold tracking-tight`}>
              Candidates
            </h1>
          )}

          <VisibilityNote className="mt-2" />
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:shrink-0 sm:items-end">
          {/* Switch on: the compare tray carries these two controls (QA 17 Dec:
          disabled copies up here looked like a second, broken system). */}
          {!experienceV2 && (
          <>
          <Button
            size="sm"
            onClick={() => setCompareOpen(true)}
            disabled={!compareCheck.ok}
            title={compareCheck.reason ?? undefined}
          >
            {/* Counts render only from a comparable selection — "Compare 1 side
            by side" is not a thing (audit S-19/C-08). */}
            Compare{" "}
            {selectedCandidates.length >= COMPARE_MIN ? `${selectedCandidates.length} ` : ""}side by
            side
          </Button>
          <BulkCvDownloadButton
            targets={cvTargets}
            label={
              selectedCandidates.length >= 2
                ? `Download ${plural(selectedCandidates.length, "CV", "CVs")} (ZIP)`
                : "Download CVs (ZIP)"
            }
            disabledReason={bulkDownloadDisabledReason}
          />
          </>
          )}
          <div className="text-xs text-muted-foreground sm:text-right">
            {overview?.last_updated && <div>Updated {formatDate(overview.last_updated)}</div>}
          </div>
        </div>
      </header>

      {/* Switch on: Deep Search Radar is listening (Screen 6), under the H1. */}
      {experienceV2 && orgId ? (
        <ListeningStrip
          orgId={orgId}
          positionId={search.position || null}
          // Every loaded candidate, not the filtered view: "Scored" is what
          // the radar did, and neither the search box (QA L3) nor the fit
          // band (round 3) may change it.
          rows={scoredRows}
        />
      ) : null}

      {experienceV2 ? (
        // Round 3: stage chips with counts that filter, instead of the
        // spreadsheet strip of boxes.
        <StageChips
          kpis={rowKpis}
          active={search.stage}
          onSelect={(stage) => setF({ stage })}
          loading={rowsStatus !== "success"}
          animate={listAnimate}
        />
      ) : (
      <HiringSnapshot
        kpis={mergedKpis}
        loading={kpiPanel.loading || (rowsStatus !== "success" && !kpiPanel.isError)}
        isError={kpiPanel.isError}
        error={kpiPanel.error}
        onRetry={retryAll}
        retrying={kpisLoading || gate.retrying}
        orgSearch={orgSearch}
        awaitingDecision={rowKpis?.awaiting_decision ?? overview?.kpis?.awaiting_decision}
      />
      )}

      <CandidatesFiltersPanel
        search={search}
        setF={setF}
        positions={positions}
        availabilityOptions={availabilityOptions}
        activeFilters={activeFilters}
        clearFilters={clearFilters}
        orgId={orgId}
        ctxRole={ctx?.active?.role}
        onApplySavedView={(f) => navigate({ search: { ...search, ...f } as never })}
        compactOnPhone={experienceV2}
        hideStage={experienceV2}
        // No count until the list has arrived: "0 candidates" while loading
        // read as an empty workspace (audit 14 Dec, H3).
        resultCount={listPanel.loading || rowsStatus !== "success" ? undefined : filtered.length}
        totalCount={
          listPanel.loading || rowsStatus !== "success"
            ? undefined
            : (rowsRaw as ClientCandidateDTO[]).length
        }
      />

      {/* Applications still in assessment, stated above the rows. The empty
      state says this too, but only when there is nothing to show — so a
      workspace with one delivered candidate and eleven in review read as
      "1 candidate" and nothing else (audit #4, item 49). */}
      {!listPanel.loading && !listPanel.isError && filtered.length > 0 && (
        <InReviewStrip orgId={orgId} positionId={search.position || undefined} />
      )}

      {/* Results — loading, failure and "none approved yet" are distinct states */}
      {listPanel.loading && experienceV2 && search.view !== "board" ? (
        // Switch on: the real row boxes, so the rows land where these sit.
        <MissionCandidateRowsSkeleton />
      ) : listPanel.loading ? (
        <div className="rounded-xl border bg-card p-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : listPanel.isError ? (
        <QueryErrorCard
          title={
            gate.noWorkspace
              ? "No workspace is attached to this account"
              : "We couldn't load your candidates"
          }
          error={listPanel.error}
          onRetry={retryAll}
          retrying={isFetching || gate.retrying}
        />
      ) : filtered.length === 0 ? (
        <CandidatesEmptyState
          hasCandidates={(rowsRaw as ClientCandidateDTO[]).length > 0}
          workspaceDelivered={overview?.kpis?.delivered ?? 0}
          activeFilters={activeFilters}
          onClear={clearFilters}
          orgId={orgId}
          positionId={search.position || undefined}
        />
      ) : search.view === "board" && orgId ? (
        /* Same rows, same filters — only the presentation changes. */
        <CandidatesBoardView
          rows={filtered as ClientCandidateDTO[]}
          orgId={orgId}
          queryKey={[
            "client-candidates",
            orgId,
            search.position,
            search.stage,
            search.fit,
            search.filter,
          ]}
          canEdit={boardCanEdit}
          refetch={refetch}
        />
      ) : experienceV2 ? (
        <MissionCandidateRows
          rows={paged}
          orgId={orgId}
          orgSearch={orgSearch}
          compareIds={compareIds}
          onToggleCompare={toggleCompare}
          animate={listAnimate}
        />
      ) : (
        <CompactList
          rows={paged}
          orgId={orgId}
          orgSearch={orgSearch}
          compareIds={compareIds}
          onToggleCompare={toggleCompare}
        />
      )}

      {/* Bounded pagination */}
      {search.view !== "board" && filtered.length > PAGE_SIZE && (
        <nav
          aria-label="Candidates pagination"
          className="mt-4 flex items-center justify-between gap-3 text-sm"
        >
          <div className="text-xs text-muted-foreground tabular-nums">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              Previous
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      {isFetching && (rowsRaw as ClientCandidateDTO[]).length > 0 && (
        <div className="mt-3 text-xs text-muted-foreground">Refreshing…</div>
      )}

      {/* Switch on: the sticky compare tray (Screen 8), with the same controls. */}
      {/* Hidden while the comparison is open: it covered the drawer's rows. */}
      {experienceV2 && !compareOpen ? (
        <MissionCompareTray selected={selectedCandidates} onClear={clearCompare}>
          <Button
            size="sm"
            onClick={() => setCompareOpen(true)}
            disabled={!compareCheck.ok}
            title={compareCheck.reason ?? undefined}
          >
            Compare side by side
          </Button>
          <BulkCvDownloadButton
            targets={cvTargets}
            label="Download CVs (ZIP)"
            disabledReason={bulkDownloadDisabledReason}
          />
        </MissionCompareTray>
      ) : null}

      <CompareSheet
        open={compareOpen && compareCheck.ok}
        onOpenChange={setCompareOpen}
        candidates={selectedCandidates}
      />
    </div>
  );
}
