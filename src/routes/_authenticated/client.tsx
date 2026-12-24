import { DemoWorkspaceLabel } from "@/components/client/mission/demo-workspace-label";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  makeRouteErrorComponent,
  makeRouteNotFoundComponent,
} from "@/components/workspace/route-states";
import { ACTIVITY_QUERY_KEY } from "@/components/activity/ActivityFeed";
import { AGENT_RAIL_QUERY_KEY } from "@/components/client/agent-activity-rail";
import { SYSTEM_HEALTH_QUERY_KEY } from "@/components/client/system-health-strip";

import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { getWorkspaceTimezone, setWorkspaceTimezone } from "@/lib/format/datetime";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { getClientContext } from "@/lib/client-context.functions";
import { clearWarm, readWarm, setWarmUser, warmKeys, writeWarm } from "@/lib/client/warm-start";
import { useQueryClient } from "@tanstack/react-query";
import { getActiveSupportSession } from "@/lib/support-audit.functions";
import { supabase } from "@/integrations/supabase/client";
import { NOTIFICATIONS_QUERY_KEY } from "@/components/notification-bell";
import { useDashboardRealtime } from "@/hooks/use-realtime-refresh";
import { clientBusinessRefreshKeys } from "@/lib/kpis/cache-keys";
import { SupportViewBanner } from "@/components/support-view-banner";
import { DegradedModeBanner } from "@/components/client/degraded-mode-banner";

import {
  SupportViewContext,
  type SupportViewState,
  type PermissionPreview,
} from "@/lib/support-view";
import { ClientOnboardingModal } from "@/components/client/onboarding-modal";
import {
  hasSeenOnboardingTourLocally,
  markOnboardingTourSeenLocally,
  shouldShowOnboardingTour,
} from "@/lib/client/onboarding-tour-gate";
import { Building2, Plus } from "lucide-react";
import { clientNavItems } from "@/config/client-nav";
import { WorkspaceShell, type WorkspaceNavItem } from "@/components/workspace/workspace-shell";
import { SectionTabs } from "@/components/workspace/section-tabs";
import { CLIENT_SECTION_GROUPS } from "@/config/workspace-sections";
import { OrgSwitcher } from "@/components/workspace/org-switcher";
import { EmptyState, PermissionDenied } from "@/components/client/states";
import { QueryErrorCard } from "@/components/client/query-error";
import {
  ClientExperienceContext,
  useClientExperienceBoot,
  useClientExperienceV2QueryState,
} from "@/hooks/use-client-experience-v2";
import { MissionControlScope } from "@/components/client/mission/mission-control-scope";
import { MISSION_BELL_PANEL } from "@/components/client/mission/bell-panel";
import { AppFrameLoader } from "@/components/workspace/app-frame-loader";
import { WorkspacePill } from "@/components/client/mission/workspace-pill";
import { useClientNavBadges, useClientWaitingCounts } from "@/components/client/mission/use-nav-badges";

/**
 * A bad workspace id in the URL is a bad LINK, not a page failure.
 *
 * This was a bare zod object, so a malformed `?org=` threw out of
 * `validateSearch`. TanStack wraps that as a SearchParamError whose message is
 * the raw zod JSON, the error taxonomy sees the word "validation" in it, and
 * the client workspace rendered a FORM error — "Some details need fixing /
 * Check the highlighted fields. Everything you typed was kept." — on a page
 * with no form and nothing typed (audit 16 Sep, finding 10). `/client` is the
 * layout for every `/client/*` page, so one junk query string took out the
 * whole subtree.
 *
 * `fallback()` is the form the eleven sibling routes already use: an
 * unparseable field is dropped and the page loads on the caller's own active
 * workspace. Per field, deliberately — an object-level `.catch({})` would
 * throw away a VALID org because `preview` was junk.
 */
const searchSchema = z.object({
  org: fallback(z.string().uuid().optional(), undefined),
  preview: fallback(
    z.enum(["client_admin", "client_editor", "client_viewer"]).optional(),
    undefined,
  ),
});

export const Route = createFileRoute("/_authenticated/client")({
  errorComponent: makeRouteErrorComponent("client", "/_authenticated/client"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [{ title: "Client workspace" }, { name: "robots", content: "noindex" }],
  }),
  // The client layout intentionally has no loader. The workspace shell renders
  // immediately with a stable placeholder; the active org and permission set
  // are resolved in the component via React Query. Child routes are responsible
  // for their own data, so a slow overview or role detail never blocks the shell
  // or any other page from becoming readable.
  component: ClientLayout,
});

// The left menu (Overview, Roles, Candidates, Messages, Account) lives in
// src/config/client-nav.ts so the personal pages show the same one (M9).
// Nothing was deleted and no URL changed — demotion only, so every bookmark
// still resolves.

// Manage-only areas are gated by path, not by whether they appear in the rail —
// several of them are now tabs inside the Account section.
const MANAGE_ONLY_LABELS: Record<string, string> = {
  "/client/account": "Account",
  "/client/team": "Team",
  "/client/plan": "Plan & billing",
  "/client/settings": "Settings",
};
const MANAGE_ONLY_PATHS = Object.keys(MANAGE_ONLY_LABELS);

function ClientLayout() {
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  // Read once per mount; the session check below drops it if it is not ours.
  const [warmContext] = useState(() => readWarm<unknown>(warmKeys.context(search.org ?? null)));
  const warmUser = useRef<string | null>(warmContext?.userId ?? null);
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data: auth }) => {
      if (!live) return;
      const uid = auth.session?.user?.id ?? null;
      if (warmUser.current && uid !== warmUser.current) {
        // Someone else's remembered workspace: forget it and reload ours.
        clearWarm(uid);
        void queryClient.resetQueries({ queryKey: ["client-context"] });
      }
      warmUser.current = uid;
      setWarmUser(uid);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setWarmUser(null);
        clearWarm();
      }
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);
  // Cold load (nothing remembered on this device): the workspace's look is
  // read beside the context instead of after it, so the shell paints one
  // round trip sooner (wave 5 speed pass). Decided once, at mount.
  const [bootLook] = useState(() => !warmContext);
  useClientExperienceBoot(search.org ?? null, bootLook);
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  const getCtx = useServerFn(getClientContext);
  const {
    data,
    isError: ctxIsError,
    error: ctxError,
    isFetching: ctxIsFetching,
    refetch: refetchCtx,
    isFetchedAfterMount: ctxFetchedAfterMount,
  } = useQuery({
    queryKey: ["client-context", search.org ?? null],
    queryFn: async () => {
      const res = await getCtx({ data: search.org ? { orgId: search.org } : {} });
      // Remembered for the next full load (warm-start.ts); fresh reads win.
      if (res?.active) writeWarm(warmKeys.context(search.org ?? null), warmUser.current, res);
      return res;
    },
    staleTime: 5 * 60 * 1000,
    // Warm start: last session's context renders the workspace at once while
    // this read refreshes it. Marked as old so it is always re-fetched.
    initialData: () => warmContext?.data as Awaited<ReturnType<typeof getCtx>> | undefined,
    initialDataUpdatedAt: 0,
  });

  // Realtime + focus + interval fallback is owned by ClientCoordinator below,
  // which subscribes exactly once to `notifications` for this user. Do not add
  // per-table channels here — Realtime is only enabled on `notifications`,
  // `notification_events`, and `messages`, and duplicate subscriptions on
  // `candidate_matches` (previously here) were silently no-ops.

  const active = data?.active;

  // Every date and time in the client workspace renders in the organisation's
  // configured zone. The viewer's browser zone is deliberately never consulted:
  // a Lisbon workspace opened from Brazil must still read as Lisbon, otherwise
  // a 09:00 interview shows as 05:00 or slips to the previous midnight.
  const workspaceTimezone = data?.onboarding?.timezone ?? null;
  const [appliedTimezone, setAppliedTimezone] = useState(getWorkspaceTimezone());
  useEffect(() => {
    if (!workspaceTimezone) return;
    setWorkspaceTimezone(workspaceTimezone);
    setAppliedTimezone(getWorkspaceTimezone());
  }, [workspaceTimezone]);
  void appliedTimezone; // re-renders the workspace once the zone is applied

  const staffMembershipsElsewhere =
    (data?.isStaff ?? false) &&
    active != null &&
    !data!.organizations.some((o: { id: string }) => o.id === active.organization_id);

  const permissionPreview: PermissionPreview =
    (search.preview as PermissionPreview | undefined) ?? "client_admin";

  // Read-only lookup only. Opening a client workspace never creates a support
  // session — sessions come exclusively from the explicit form on /admin/support
  // with its reason. If no session exists the surface is still labelled
  // read-only, it just has no session reference to show.
  const activeSupportSession = useQuery({
    queryKey: ["active-support-session", active?.organization_id ?? null],
    queryFn: () =>
      getActiveSupportSession({
        data: { organization_id: active!.organization_id },
      }),
    enabled: staffMembershipsElsewhere && !!active?.organization_id,
    refetchInterval: 60_000,
  });
  const supportSession = activeSupportSession.data?.session ?? null;
  const supportSessionId = supportSession?.id ?? null;
  const supportSessionRef =
    ((supportSession as { trace_id?: string | null } | null)?.trace_id ?? null) ||
    (supportSessionId ? supportSessionId.slice(0, 8) : null);
  const supportSessionExpiresAt =
    (supportSession as { expires_at?: string | null } | null)?.expires_at ?? null;

  const supportView: SupportViewState = useMemo(
    () => ({
      active: staffMembershipsElsewhere,
      organizationId: active?.organization_id ?? null,
      organizationName: active?.name ?? null,
      mode: "read_only",
      readOnly: staffMembershipsElsewhere,
      permissionPreview,
      sessionId: supportSessionId,
      sessionRef: supportSessionRef,
      sessionExpiresAt: supportSessionExpiresAt,
    }),
    [
      staffMembershipsElsewhere,
      active,
      permissionPreview,
      supportSessionId,
      supportSessionRef,
      supportSessionExpiresAt,
    ],
  );

  // Client experience v2 (build spec v2, section 3.2). Read once here for the
  // active workspace; anything but a confirmed "on" keeps today's screens.
  const { v2: experienceV2, loading: experienceLoading } = useClientExperienceV2QueryState(
    active?.organization_id ?? null,
  );
  // Sidebar counts (spec 5), switch on only: read from queries the Roles and
  // Messages pages already run.
  const navBadges = useClientNavBadges(experienceV2 ? (active?.organization_id ?? null) : null);
  // The bell's empty line names what is waiting (same read, shared cache).
  const waitingCounts = useClientWaitingCounts(experienceV2 ? (active?.organization_id ?? null) : null);

  const effectiveRole = staffMembershipsElsewhere
    ? permissionPreview
    : (active?.role ?? "client_viewer");
  const canManage =
    effectiveRole === "client_admin" ||
    effectiveRole === "platform_admin" ||
    effectiveRole === "operations";

  // Welcome tour: at most once, never over the first-role flow. The decision
  // waits for a fresh context read (never the warm-start copy, which may predate
  // a dismissal on another device) and is latched once the tour opens, so a
  // background refetch cannot pull it shut mid-step. See onboarding-tour-gate.ts.
  const { user: routeUser } = Route.useRouteContext();
  const tourUserId = routeUser?.id ?? null;
  const tourEligible =
    ctxFetchedAfterMount &&
    shouldShowOnboardingTour({
      supportViewActive: supportView.active,
      hasActiveWorkspace: !!active,
      dismissedAt: data?.onboarding?.dismissed_at,
      hasRoles: data?.onboarding?.has_roles,
      pathname,
      seenLocally:
        typeof window !== "undefined" &&
        hasSeenOnboardingTourLocally(window.localStorage, tourUserId),
    });
  const [tourOpened, setTourOpened] = useState(false);
  useEffect(() => {
    if (!tourEligible || tourOpened) return;
    markOnboardingTourSeenLocally(window.localStorage, tourUserId);
    setTourOpened(true);
  }, [tourEligible, tourOpened, tourUserId]);

  if (ctxIsError) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <QueryErrorCard
          title="We couldn't load your workspace"
          error={ctxError}
          onRetry={() => refetchCtx()}
          retrying={ctxIsFetching}
        />
      </div>
    );
  }

  if (!active) {
    // While the workspace context is still resolving, show the shell immediately
    // with a placeholder so the page never feels frozen. Child routes render in
    // parallel and fetch their own data, so a slow overview never blocks the
    // entire workspace.
    // The same app frame the server painted (QA 18 Dec round 3, 12c), so a
    // cold load reads frame → workspace with no grey blocks and no second
    // look in between.
    if (ctxIsFetching && data === undefined) {
      return <AppFrameLoader phase="workspace" />;
    }

    // M7: the staff / unlinked-account shell keeps the app header and navigation,
    // so the only way out isn't the browser Back button.
    return (
      <WorkspaceShell
        role="client"
        contextKicker="Workspace"
        contextLabel="No workspace"
        contextSubLabel={data?.isStaff ? "platform staff" : "not linked yet"}
        accountLabel={data?.onboarding?.display_name?.trim() || "My account"}
        navItems={
          data?.isStaff
            ? [{ to: "/admin/clients", label: "Clients", icon: Building2 } as WorkspaceNavItem]
            : []
        }
      >
        <div className="mx-auto max-w-3xl p-8">
          <EmptyState
            title="No client workspace yet"
            description={
              data?.isStaff
                ? "Your staff account isn't a member of a client organization. Open a client from the admin client list to view their workspace."
                : "Your account isn't linked to a client organization, so there's nothing to show here yet."
            }
            whatAppearsHere="Once you're added to a workspace, your roles, shortlists, interviews, and offers appear here."
            action={
              data?.isStaff
                ? { label: "Go to clients", to: "/admin/clients" }
                : { label: "Create your workspace", to: "/start" }
            }
          >
            <p className="mt-4 text-xs text-muted-foreground">
              Already part of a team? Ask the person who set up your workspace to invite your email
              address.
            </p>
          </EmptyState>
        </div>
      </WorkspaceShell>
    );
  }

  const deniedTab = MANAGE_ONLY_PATHS.find(
    (path) => pathname === path || pathname.startsWith(path + "/"),
  );
  const permissionDenied = !canManage && !!deniedTab;

  const navItems: WorkspaceNavItem[] = clientNavItems(canManage);
  const linkSearch = supportView.active
    ? { org: active.organization_id, preview: permissionPreview }
    : undefined;

  const topBanner = (
    <>
      {/* Switch on only: the demo label sits in the page flow, above everything. */}
      {experienceV2 ? (
        <DemoWorkspaceLabel
          orgId={active?.organization_id ?? null}
          // Known with the workspace itself, so the bar is there at first
          // paint instead of pushing the page down a moment later.
          known={active?.is_demo ?? null}
        />
      ) : null}
      <SupportViewBanner />
      {supportView.active && (
        <div className="border-b bg-muted/40 px-4 py-1.5 text-xs">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <span className="text-muted-foreground">Preview permission level:</span>
            {(["client_admin", "client_editor", "client_viewer"] as PermissionPreview[]).map(
              (p) => (
                <Link
                  key={p}
                  to={pathname}
                  search={{ ...search, preview: p }}
                  replace
                  className={`rounded px-2 py-0.5 capitalize ${
                    permissionPreview === p
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted"
                  }`}
                >
                  {p.replace("client_", "")}
                </Link>
              ),
            )}
          </div>
        </div>
      )}
    </>
  );

  const showOnboarding = tourOpened && !supportView.active && !!data?.active;

  const workspace = (
    <SupportViewContext.Provider value={supportView}>
      <ClientCoordinator orgId={active.organization_id} />
      <WorkspaceShell
        role="client"
        contextKicker="Workspace"
        contextLabel={active.name}
        contextSubLabel={`${effectiveRole.replace(/_/g, " ")}`}
        accountLabel={data?.onboarding?.display_name?.trim() || "My account"}
        accountSubLabel={`${effectiveRole.replace(/_/g, " ")}`}
        navItems={navItems}
        linkSearch={linkSearch}
        topBanner={topBanner}
        // Switch on only: the portalled notifications panel wears the scope.
        notificationPanel={experienceV2 ? { ...MISSION_BELL_PANEL, waiting: waitingCounts ?? null } : undefined}
        primaryAction={
          // "New role" lives on Overview and Roles only; on other screens the
          // phone bar covered content (fix brief B1, C7).
          canManage &&
          !supportView.readOnly &&
          ["/client", "/client/", "/client/positions", "/client/positions/"].includes(pathname)
            ? {
                label: "New role",
                shortLabel: "New role",
                to: "/client/positions/new",
                icon: Plus,
              }
            : undefined
        }
        // Switch on (spec 5): logo alone at the top, workspace pill above
        // Collapse (it carries the switcher), nav pills with live counts.
        sidebar={
          experienceV2
            ? {
                badges: navBadges,
                footer: (collapsed: boolean) => (
                  <WorkspacePill
                    name={active.name}
                    role={effectiveRole}
                    activeOrgId={active.organization_id}
                    organizations={data?.organizations ?? []}
                    canManage={canManage}
                    collapsed={collapsed}
                    linkSearch={linkSearch}
                  />
                ),
              }
            : undefined
        }
        aboveNav={
          !experienceV2 && data && data.organizations.length > 1 ? (
            <OrgSwitcher activeOrgId={active.organization_id} organizations={data.organizations} />
          ) : undefined
        }
      >
        {/* The sidebar is the single primary identity: no workspace card here. */}
        {permissionDenied ? (
          <PermissionDenied
            description={`${MANAGE_ONLY_LABELS[deniedTab!] ?? "This area"} is limited to workspace admins, so we're not showing it to you.`}
            whoToAsk={`Ask an admin in ${active.name} to upgrade your access, or ask them to make the change for you.`}
            action={{ label: "Back to overview", to: "/client" }}
          />
        ) : (
          // data-client-workspace scopes the phone ergonomics in
          // styles/client-mobile.css: 44px targets, 14px floor, no side scroll.
          <div data-client-workspace className="min-w-0">
            {/* With the new look on, the Account pages draw this row under
                their own header (AccountRadarHeader), not above it. */}
            <SectionTabs
              groups={CLIENT_SECTION_GROUPS}
              linkSearch={linkSearch}
              omitGroupIds={experienceV2 ? ACCOUNT_TABS_IN_HEADER : undefined}
            />
            {/* Tells the user whether to wait or to act when something measured is off. */}
            <DegradedModeBanner className="mt-4" />
            <Outlet />
          </div>
        )}
        {showOnboarding && (
          <ClientOnboardingModal
            orgId={active.organization_id}
            orgName={active.name}
            role={effectiveRole as "client_admin" | "client_editor" | "client_viewer"}
            initialTimezone={data?.onboarding?.timezone ?? null}
            displayName={data?.onboarding?.display_name ?? null}
          />
        )}
      </WorkspaceShell>
    </SupportViewContext.Provider>
  );

  // First visit on this device (no remembered answer) while the switch is
  // still being read: a neutral skeleton, not the old screens (F-16, B4).
  if (experienceLoading) return <ExperienceLoadingSkeleton />;

  // Switch off: exactly today's tree, no wrapper. Switch on: the same tree
  // inside the mission control scope, with the answer provided to every page.
  if (!experienceV2) return workspace;
  return (
    <ClientExperienceContext.Provider value={true}>
      <MissionControlScope>{workspace}</MissionControlScope>
    </ClientExperienceContext.Provider>
  );
}

/**
 * Shown before the workspace's look is known (first visit on a device, and on
 * a hard reload before the browser has read the remembered answer: the server
 * cannot know it). The app frame both looks share (QA 18 Dec round 3, 12c):
 * the same frame the server painted, so nothing swaps style on the way in.
 */
const ACCOUNT_TABS_IN_HEADER = ["account"] as const;

function ExperienceLoadingSkeleton() {
  return (
    <div data-testid="client-experience-loading">
      <AppFrameLoader phase="look" />
    </div>
  );
}

const CLIENT_REFRESH_KEYS = [
  ACTIVITY_QUERY_KEY,
  AGENT_RAIL_QUERY_KEY,
  SYSTEM_HEALTH_QUERY_KEY,
  ...clientBusinessRefreshKeys(),
  ["client", "kpis"],
  ["client", "positions"],
  ["client", "candidates"],
  ["client", "messages"],
  NOTIFICATIONS_QUERY_KEY,
] as const;

function ClientCoordinator({ orgId }: { orgId: string }) {
  // The auth guard already verified the user and returned it as router
  // context — a per-mount getUser() here was one of 16 identical
  // /auth/v1/user round-trips on a single page load (audit A-15).
  const { user } = Route.useRouteContext();
  const userId = user?.id ?? null;
  const live = useDashboardRealtime({
    userId,
    audience: "client",
    orgId,
    invalidateKeys: CLIENT_REFRESH_KEYS,
  });
  // Keeps every client screen in sync. The floating "Updated just now" pill
  // only reported a background fetch and sat over buttons on phones (fix
  // brief A4), so the refresh is silent; each page states its own last
  // pipeline change.
  void live;
  return null;
}
