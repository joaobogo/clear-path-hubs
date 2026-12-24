import { createFileRoute, Link } from "@tanstack/react-router";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { getClientContext } from "@/lib/client-context.functions";
import { getClientPositions } from "@/lib/client-positions.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { SavedViewsBar } from "@/components/workspace/saved-views-bar";
import { QueryErrorCard } from "@/components/client/query-error";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { prefetchClientScreen } from "@/lib/client/route-prefetch";
import { formatRelative } from "@/lib/format/datetime";
import {
  PortfolioSnapshot,
  CompactList,
  EmptyState,
  type Row,
} from "@/components/client/position-list/position-cards";
import {
  ActionRequiredBanner,
  StatusTabs,
  FilterBar,
  ActiveChips,
} from "@/components/client/position-list/toolbar";

const searchSchema = z.object({
  // "All" by default: a role a client has just created (Draft) or submitted
  // (Under review) must never be invisible on the list it was created from.
  status: fallback(z.string(), "all").default("all"),

  q: fallback(z.string(), "").default(""),
  location: fallback(z.string(), "all").default("all"),
  view: fallback(z.enum(["cards", "list"]), "cards").default("cards"),
  sort: fallback(z.string(), "action").default("action"),
  // Drill-through from the hiring health line: roles with no shortlist yet.
  shortlist: fallback(z.enum(["all", "none"]), "all").default("all"),
});

const RoutePending = makeWorkspacePending({ shape: "rows", kpis: true, width: "7xl" });
export const Route = createFileRoute("/_authenticated/client/positions/")({
  pendingMs: 150,
  // Switch on (wave 5): the page header at once and exact-height row
  // skeletons; switch off: today's skeleton.
  pendingComponent: () => (
    <ListRoutePending page="roles">
      <RoutePending />
    </ListRoutePending>
  ),
  errorComponent: makeRouteErrorComponent(
    "client",
    "src/routes/_authenticated/client.positions.index.tsx",
  ),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  validateSearch: zodValidator(searchSchema),
  // Round 3 speed pass: hovering "Roles" (or arriving here) starts the roles
  // read under the page's own key. Not awaited, so the page never waits on it.
  loader: ({ context, location }) => {
    const org = (location.search as { org?: string } | undefined)?.org ?? null;
    void prefetchClientScreen(context.queryClient, org, (orgId) => [
      {
        queryKey: ["client-positions", orgId, "all"],
        queryFn: () => withQueryTimeout(getClientPositions({ data: { orgId } })),
      },
    ]);
  },
  head: () => ({
    meta: [{ title: "Roles · Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  component: PositionsPage,
});

import { SurfaceState } from "@/components/ds/surface-state";
import { resolveFilteredRolesEmptyState } from "@/lib/empty-states/empty-state-catalogue";
import { makeWorkspacePending, WorkspaceRowsSkeleton } from "@/components/workspace/pending-states";
import { Skeleton } from "@/components/ui/skeleton";
import {
  countRolesByTab,
  roleStatusTabLabel,
  roleTabForRow,
  roleTabFromParam,
  showRolesRefreshSkeleton,
} from "@/lib/client-role-status-tabs";
import { plural } from "@/lib/format/plural";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { MissionRolesList } from "@/components/client/mission/roles-list";
import {
  CountUp,
  MissionRolesListSkeleton,
  rolesListCached,
  useListBuild,
} from "@/components/client/mission/list-build-in";
import { ListRoutePending } from "@/components/client/mission/list-route-pending";
import { RadarLineView } from "@/components/client/mission/radar-line";
import { rolesRadarSentence } from "@/components/client/mission/roles-list-model";
import { useSupportView } from "@/lib/support-view";

function PositionsPage() {
  // Client experience switch: the Overview's role cards and look. Same rows,
  // same filters, same tabs; switch off renders exactly as before.
  const experienceV2 = useClientExperienceV2();
  const { status: statusParam, q, location, view, sort, shortlist } = Route.useSearch();
  // "archived", "under_review" and the like select the tab their roles sit in.
  const status = roleTabFromParam(statusParam);
  const navigate = Route.useNavigate();
  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => setSearchInput(q), [q]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== q) {
        navigate({
          search: (prev: Record<string, unknown>) => ({ ...prev, q: searchInput }),
          replace: true,
        });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput, q, navigate]);

  const ctxFn = useServerFn(getClientContext);
  const listFn = useServerFn(getClientPositions);
  // Wave 5: were the roles already cached when the page opened (warm start,
  // another screen)? Then they show at once; otherwise they build in.
  const qc = useQueryClient();
  const [rolesWarmAtStart] = useState(() => rolesListCached(qc));
  const orgSearch = useClientOrgSearch();
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => withQueryTimeout(ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} })),
  });
  const ctx = ctxQuery.data;
  const orgId = ctx?.active?.organization_id;
  // Who may put an archived role back: the same seats that may edit a role.
  const support = useSupportView();
  const activeRole = (ctx?.active as { role?: string } | undefined)?.role;
  const restoreOrgId =
    orgId &&
    !support.readOnly &&
    ["client_admin", "client_editor", "platform_admin", "operations"].includes(String(activeRole))
      ? orgId
      : null;
  // One fetch of every role in the workspace: tab filtering and the tab
  // counters come from the same list, so the counters always add up and no
  // status can be missing from every tab.
  const listQuery = useQuery<Row[]>({
    queryKey: ["client-positions", orgId, "all"],
    queryFn: () =>
      withQueryTimeout(listFn({ data: { orgId: orgId! } })) as unknown as Promise<Row[]>,
    enabled: !!orgId,
    // Cached between navigations so returning to Roles renders instantly
    // instead of replaying a multi-second skeleton.
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    placeholderData: (prev) => prev,
  });
  const { refetch, isFetching, isError, error } = listQuery;
  const allRows = listQuery.data ?? [];
  // "Resolved once" — not "not fetching". Until this is true the page shows
  // skeletons, never "No results match these filters".
  const hasRoleData = !!listQuery.data && !!orgId;
  const statusCounts = useMemo(() => countRolesByTab(allRows), [allRows]);
  const rows = useMemo(() => {
    return allRows.filter((p) => {
      // "All" is a real view: every role the workspace has, whatever its status.
      if (status === "all") return true;
      return roleTabForRow(p) === status;
    });
  }, [allRows, status]);

  // Did this tab show rows earlier in this visit? Read during render so the
  // frame in which Restore empties the tab already skips the skeleton. Reset
  // on a tab change and once a fetch settles on an empty tab.
  const tabMemo = useRef<{ status: string; hadRows: boolean; shownEmpty: boolean }>({
    status,
    hadRows: false,
    shownEmpty: false,
  });
  if (tabMemo.current.status !== status)
    tabMemo.current = { status, hadRows: false, shownEmpty: false };
  if (rows.length > 0) {
    tabMemo.current.hadRows = true;
    tabMemo.current.shownEmpty = false;
  } else if (!isFetching) {
    tabMemo.current.hadRows = false;
    // Settled empty once: later refetches keep the empty state on screen.
    if (hasRoleData) tabMemo.current.shownEmpty = true;
  }
  const showSkeleton = showRolesRefreshSkeleton({
    hasRoleData,
    rowCount: rows.length,
    isFetching,
    tabHadRows: tabMemo.current.hadRows,
    tabShownEmpty: tabMemo.current.shownEmpty,
  });

  useEffect(() => {
    const onRefresh = () => refetch();
    window.addEventListener("client:refresh", onRefresh);
    return () => window.removeEventListener("client:refresh", onRefresh);
  }, [refetch]);

  const locations = useMemo(() => {
    const set = new Set<string>();
    for (const p of rows) if (p.location) set.add(p.location);
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = rows.filter((p) => {
      if (location !== "all" && p.location !== location) return false;
      if (shortlist === "none" && p.kpis.delivered > 0) return false;
      if (!term) return true;
      const hay = [p.title, p.location, p.work_model, p.seniority, p.employment_type]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(term);
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "delivered":
          return b.kpis.delivered - a.kpis.delivered;
        case "title":
          return a.title.localeCompare(b.title);
        case "updated":
          return new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime();
        case "action":
        default: {
          const aAct = a.action_required ? 1 : 0;
          const bAct = b.action_required ? 1 : 0;
          if (aAct !== bAct) return bAct - aAct;
          return new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime();
        }
      }
    });
    return list;
  }, [rows, q, location, sort, shortlist]);

  const portfolio = useMemo(() => {
    const acc = {
      active: 0,
      delivered: 0,
      shortlisted: 0,
      interviewing: 0,
      offers: 0,
      hires: 0,
    };
    // Workspace-scoped: account summary tiles should stay constant across tabs.
    for (const p of allRows) {
      if (["active", "approved"].includes(p.status)) acc.active += 1;
      acc.delivered += p.kpis.delivered;
      acc.shortlisted += p.kpis.shortlisted;
      acc.interviewing += p.kpis.interviewing;
      acc.hires += p.kpis.hires;
      // The server already returns a real per-role offer count from the same
      // KPI pass as the others; the tile used to sit at a hardcoded 0, so a
      // role with an offer out still showed "Offers 0".
      acc.offers += p.kpis.offers;
    }
    return acc;
  }, [allRows]);

  // First load of the session, switch on: rows rise in, the count counts up.
  const listBuild = useListBuild("roles", rolesWarmAtStart, hasRoleData, filtered.length);
  const listAnimate = experienceV2 && listBuild;

  const actionItems = useMemo(() => rows.filter((p) => !!p.action_required), [rows]);

  const lastUpdated = useMemo(() => {
    let latest = 0;
    for (const p of rows) {
      const t = new Date(p.updated_at ?? 0).getTime();
      if (t > latest) latest = t;
    }
    return latest ? new Date(latest) : null;
  }, [rows]);

  const setSearch = (patch: Record<string, string>) =>
    navigate({ search: (prev: Record<string, unknown>) => ({ ...prev, ...patch }), replace: true });

  const clearAll = () =>
    navigate({
      search: (prev: Record<string, unknown>) => ({ ...prev, q: "", location: "all" }),
      replace: true,
    });

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (q)
    activeChips.push({
      key: "q",
      label: `“${q}”`,
      onClear: () => setSearch({ q: "" }),
    });
  if (location !== "all")
    activeChips.push({
      key: "loc",
      label: location,
      onClear: () => setSearch({ location: "all" }),
    });

  const tabSubtitle: Record<string, string> = {
    all: "Every role in this workspace, including drafts and roles under review.",
    active: "Roles we are actively hiring for with you.",

    draft: "Drafts saved but not yet submitted.",
    review: "Roles under review before going live.",
    paused: "Roles temporarily paused.",
    closed: "Closed and archived roles.",
  };

  return (
    <div
      className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8"
      data-mc-surface={experienceV2 ? "roles" : undefined}
    >
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {experienceV2 ? <p className="mc-eyebrow">Deep Search Radar · your roles</p> : null}
          <h1
            className={
              experienceV2
                ? "mt-1 text-3xl font-semibold tracking-tight sm:text-4xl"
                : "text-2xl font-semibold tracking-tight sm:text-3xl"
            }
          >
            Roles
          </h1>
          {experienceV2 ? null : (
            <p className="text-sm text-muted-foreground mt-1">{tabSubtitle[status] ?? ""}</p>
          )}
        </div>
        {/* Switch on (wave 5 verify): the figures take their own row on a phone
            and always keep two lines' height, so "2 roles / Last updated …"
            arriving never pushes the page down. */}
        <div
          className={
            experienceV2
              ? "min-h-8 basis-full text-left text-xs text-muted-foreground sm:basis-auto sm:text-right"
              : "text-xs text-muted-foreground text-right"
          }
          data-roles-header-meta="true"
        >
          <div>
            {hasRoleData ? (
              <>
                <CountUp value={rows.length} animate={listAnimate}>
                  {(n) => plural(n, "role")}
                </CountUp>
                {status === "active" || status === "all"
                  ? ""
                  : ` in ${roleStatusTabLabel(status).toLowerCase()}`}
              </>
            ) : (
              /* Never a count before the roles list resolves — a zero here reads as
       "you have no roles". */
              <Skeleton className={experienceV2 ? "mt-0.5 h-3 w-20 sm:ml-auto" : "ml-auto h-3 w-20"} />
            )}
          </div>
          {lastUpdated && <div>Last updated {formatRelative(lastUpdated)}</div>}
        </div>
      </header>

      {experienceV2 ? (
        // Round 3 (report 18 Dec): one Radar line carries the workspace
        // figures; no ACTIVE / HIRES boxes, and no amber box repeating the
        // rows' own next actions.
        <div className="mb-5" data-roles-radar-line="true">
          <RadarLineView state={portfolio.active > 0 ? "working" : "idle"} testId="roles-radar-line">
            {/* One inline run, so the line can hold its loaded height while
                "Reading your roles…" shows (wave 5 verify: no jump on phones). */}
            <span>
              {hasRoleData ? rolesRadarSentence(allRows) : "Reading your roles…"}
              {hasRoleData && tabSubtitle[status] ? (
                <span style={{ color: "var(--mc-muted)" }}> · {tabSubtitle[status]}</span>
              ) : null}
            </span>
          </RadarLineView>
        </div>
      ) : (
        <>
          <PortfolioSnapshot data={portfolio} loading={!hasRoleData} simplified />
          <ActionRequiredBanner actionItems={actionItems} />
        </>
      )}

      <StatusTabs
        status={status}
        setSearch={setSearch}
        counts={hasRoleData ? statusCounts : undefined}
      />

      <FilterBar
        orgId={orgId}
        ctx={ctx}
        status={status}
        q={q}
        location={location}
        view={view}
        sort={sort}
        locations={locations}
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        setSearch={setSearch}
        navigate={navigate}
      />

      <ActiveChips activeChips={activeChips} clearAll={clearAll} />

      <div className="mb-2 text-xs text-muted-foreground" aria-live="polite">
        {!hasRoleData
          ? "Loading your roles…"
          : isFetching
            ? "Refreshing…"
            : `${filtered.length} result${filtered.length === 1 ? "" : "s"}`}
      </div>

      {ctxQuery.isError ? (
        <QueryErrorCard
          title="We couldn't load your workspace"
          error={ctxQuery.error}
          onRetry={() => ctxQuery.refetch()}
          retrying={ctxQuery.isFetching}
        />
      ) : isError ? (
        <QueryErrorCard
          title="We couldn't load your roles"
          error={error}
          onRetry={() => refetch()}
          retrying={isFetching}
        />
      ) : showSkeleton ? (
        // Never flash an empty state mid-load: skeletons hold the layout until the
        // roles list has actually resolved once, and while an empty tab is being
        // refreshed (QA: right after an archive the Archived tab said nothing
        // was archived while the refetch that brought the role was running).
        // Not after Restore empties the tab: see showRolesRefreshSkeleton.
        experienceV2 ? (
          <MissionRolesListSkeleton />
        ) : (
          <WorkspaceRowsSkeleton rows={5} />
        )
      ) : rows.length === 0 ? (
        <EmptyState
          status={status}
          hasAnyRole={allRows.length > 0}
          pendingSetup={statusCounts.review}
        />
      ) : filtered.length === 0 ? (
        <SurfaceState
          content={resolveFilteredRolesEmptyState(activeChips.map((c) => c.label))}
          onAction={clearAll}
        />
      ) : experienceV2 ? (
        <MissionRolesList rows={filtered} restoreOrgId={restoreOrgId} animate={listAnimate} />
      ) : (
        <CompactList rows={filtered} restoreOrgId={restoreOrgId} />
      )}
    </div>
  );
}
