import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, HelpCircle, Menu, Search, X } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import type { WaitingCounts } from "@/lib/kpis/waiting-on-you";
import { activeTab, type SectionTab } from "@/components/workspace/section-tabs";
import { ADMIN_SECTION_GROUPS, CLIENT_SECTION_GROUPS } from "@/config/workspace-sections";
import { SignOutButton } from "@/components/sign-out-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { GlobalSearchDialog } from "@/components/workspace/global-search-dialog";
import { cn } from "@/lib/utils";
import { useCrumbLabel } from "@/lib/workspace/crumb-label";
import { brand } from "@/config/brand";

export type WorkspaceNavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
  /** Other paths this entry owns (a tab that lives at its own URL). */
  alsoMatches?: string[];
  /** Query search params to preserve on nav (support-view etc.). */
  search?: Record<string, string | undefined>;
  /** Optional section heading this item belongs to (sidebar grouping). */
  group?: string;
  /** Longer description used as the collapsed tooltip. */
  hint?: string;
  /** Only show when the viewer is a platform administrator, not general staff. */
  requiresPlatformAdmin?: boolean;
  /** Render visually subordinate to the primary entries (smaller, quieter). */
  subdued?: boolean;
};

export type WorkspacePrimaryAction = {
  label: string;
  to: string;
  /** Optional icon rendered before the label. */
  icon?: ComponentType<{ className?: string }>;
  /** Optional short label for the mobile sticky bar (defaults to `label`). */
  shortLabel?: string;
  /** Search params to preserve on nav (e.g. active org id). */
  search?: Record<string, string | undefined>;
};

export type WorkspaceRole = "admin" | "client" | "candidate";

export type WorkspaceShellProps = {
  /**
   * Which workspace posture to render. Drives density, accent and rhythm
   * through `data-workspace-role` (see src/styles/workspace-system.css).
   */
  role?: WorkspaceRole;
  /** "Admin" | client org name | candidate name */
  contextLabel: string;
  /** Small line under contextLabel (role, email, "support view"). */
  contextSubLabel?: string;
  /** Small pill above contextLabel ("Workspace", "Admin", "Signed in as"). */
  contextKicker?: string;
  /**
   * The account chip names the *person*, not the workspace — the sidebar
   * already carries workspace identity, and repeating it in the top bar is
   * the duplication that makes a screen look unedited.
   */
  accountLabel?: string;
  /** Small line under accountLabel in the account menu (role, email). */
  accountSubLabel?: string;
  navItems: WorkspaceNavItem[];
  /** Optional slot rendered above nav (e.g. org switcher, support banner). */
  aboveNav?: ReactNode;
  /** Optional slot rendered below the top bar, above the outlet (e.g. a page-level banner). */
  topBanner?: ReactNode;
  /** Search params merged into every nav link (support-view mode). */
  linkSearch?: Record<string, string | undefined>;
  /** Global search scope. Defaults to "client". Admin layout should pass "admin". */
  searchScope?: "admin" | "client";
  /** Contextual page-level primary action (top-bar CTA + mobile sticky). */
  primaryAction?: WorkspacePrimaryAction;
  /** Optional slot rendered in the top bar, before the notification bell. */
  headerSlot?: ReactNode;
  /**
   * Look of the notifications panel. The layout that knows the workspace's
   * look passes it; omitted, the panel renders as it always has.
   */
  notificationPanel?: {
    className?: string;
    collapseRuleDetails?: boolean;
    rows?: "classic" | "radar";
    /** What is waiting on the client, for the panel's empty line. */
    waiting?: WaitingCounts | null;
  };
  /**
   * Sidebar rework (round 3 spec 5), passed by a layout that wants it:
   * logo alone at the top, nav rows as tinted pills with optional count
   * badges, and a footer (the workspace pill) above Collapse. Omitted, the
   * sidebar renders as it always has.
   */
  sidebar?: SidebarRework;
  children: ReactNode;
};

export type SidebarRework = {
  /** Count per nav entry (keyed by `to`): a number shows a badge (0 hides it), null shimmers while it loads. */
  badges?: Record<string, number | null | undefined>;
  /** Rendered above Collapse; told whether the rail is collapsed. */
  footer?: (collapsed: boolean) => ReactNode;
};

const COLLAPSED_KEY = "taasflow:sidebar:collapsed";

function useSidebarState() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  return { collapsed, toggle, mobileOpen, setMobileOpen };
}

/**
 * Section tabs flattened into the shape buildBreadcrumbs matches on. Exact by
 * design: a tab names its own screen, not a subtree, so a detail page below it
 * still resolves against the sidebar entry that owns the subtree.
 *
 * One entry per group, chosen by the same activeTab the tab strip highlights
 * with — several client tabs share /client/account and differ only by search
 * param, so a path-only match would name the Team screen "Workspace".
 */
export function sectionTabsAsCrumbSources(
  role: WorkspaceRole,
  pathname: string,
  search?: Record<string, unknown>,
): WorkspaceNavItem[] {
  const groups =
    role === "admin" ? ADMIN_SECTION_GROUPS : role === "client" ? CLIENT_SECTION_GROUPS : [];
  return groups
    .map((g) => activeTab(pathname, g.tabs, search))
    .filter((t): t is SectionTab => t !== null)
    .map((t) => ({ to: t.to, label: t.label, exact: true }) as WorkspaceNavItem);
}

/**
 * Client top bar: a panel that shares its section's landing URL (the Account
 * page's tabs, addressed by ?tab=) is named under its section, so the top bar
 * reads "Account / Workspace" beside a menu entry named "Account" instead of
 * a lone "Workspace" (review 3, 18 Dec 2026). Setup has its own URL but sits
 * in the Account tab row and has no menu entry of its own, so it reads
 * "Account / Setup" too (wave 2). Other tabs with their own URL (Talent pool)
 * and every admin screen keep their single crumb; the last crumb is always
 * the tab's own label.
 */
export function withSectionGroupCrumb(
  role: WorkspaceRole,
  pathname: string,
  search: Record<string, unknown> | undefined,
  crumbs: { label: string | ReactNode; to?: string }[],
): { label: string | ReactNode; to?: string }[] {
  if (role !== "client" || crumbs.length !== 1) return crumbs;
  for (const group of CLIENT_SECTION_GROUPS) {
    const tab = activeTab(pathname, group.tabs, search);
    if (!tab) continue;
    const landing = group.tabs[0];
    if (!landing || tab.label === group.label) return crumbs;
    // Account is the one group whose own-URL tab (Setup) is named under it.
    if (tab.to !== landing.to && group.id !== "account") return crumbs;
    if (crumbs[0]?.label !== tab.label) return crumbs;
    return [{ label: group.label, to: landing.to }, crumbs[0]];
  }
  return crumbs;
}

/** "publish-desk" -> "Publish Desk". One definition, used by both branches. */
function titleCase(value: string): string {
  return value
    .replace(/[-_]/g, " ")
    .split(" ")
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** Whether a nav entry owns the current path (itself, a child, or an alias). */
export function navItemMatches(
  item: Pick<WorkspaceNavItem, "to" | "exact" | "alsoMatches">,
  pathname: string,
): boolean {
  const under = (to: string) => pathname === to || pathname.startsWith(to + "/");
  if (item.exact ? pathname === item.to : under(item.to)) return true;
  return (item.alsoMatches ?? []).some(under);
}

export function buildBreadcrumbs(
  pathname: string,
  navItems: WorkspaceNavItem[],
  detailLabel?: string | null,
): { label: string | ReactNode; to?: string }[] {
  // Sort by longest match so /admin/positions wins over /admin.
  const sorted = [...navItems].sort((a, b) => b.to.length - a.to.length);
  const section = sorted.find((n) =>
    n.exact ? pathname === n.to : pathname === n.to || pathname.startsWith(n.to + "/"),
  );
  if (!section) {
    // No nav entry and no tab owns this path — a mistyped or retired URL. The
    // shell used to fall back to the workspace label, so /admin/publish-desk
    // rendered "We could not find that record" under a top bar reading
    // "Admin" (audit #8). Naming the path the reader actually asked for is
    // both more useful and more honest than naming the workspace.
    const segments = pathname.split("/").filter(Boolean).slice(1);
    const tail = segments[segments.length - 1];
    if (!tail) return [];
    return [{ label: titleCase(tail) }];
  }
  if (pathname === section.to) return [{ label: section.label }];
  // Add a trailing crumb from the remaining path segments (Title-cased last segment).
  const tail = pathname.slice(section.to.length).split("/").filter(Boolean);
  const last = tail[tail.length - 1];
  if (!last) return [{ label: section.label }];

  // A detail page publishes the record's own name; only fall back to the raw
  // segment (a uuid, which reads as gibberish) when nothing was published.
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(last);
  // A raw uuid with no published label means the record is still loading.
  // Show a skeleton crumb rather than a generic entity-type literal.
  // Verb segments like /new are URL grammar, not record names: read them as
  // English against the section they sit under ("Roles / New role").
  const singular = (label: string) => label.replace(/ies$/i, "y").replace(/s$/i, "");
  const verbLabel =
    last === "new"
      ? `New ${singular(section.label).toLowerCase()}`
      : last === "edit"
        ? `Edit ${singular(section.label).toLowerCase()}`
        : null;

  const readable =
    detailLabel ??
    verbLabel ??
    (isUuid ? (
      <span aria-busy="true" className="inline-block h-3.5 w-20 animate-pulse rounded bg-muted" />
    ) : (
      titleCase(last)
    ));

  return [{ label: section.label, to: section.to }, { label: readable }];
}

function NavList({
  navItems,
  pathname,
  collapsed,
  linkSearch,
  onNavigate,
  flat = false,
  pill = false,
  badges,
}: {
  navItems: WorkspaceNavItem[];
  pathname: string;
  collapsed: boolean;
  linkSearch?: Record<string, string | undefined>;
  onNavigate?: () => void;
  /** Website look (client): navy text and a 2px bar, no filled pill. */
  flat?: boolean;
  /** Spec 5: 15px labels, 36px rows, the active row a tinted pill (no bar). */
  pill?: boolean;
  badges?: Record<string, number | null | undefined>;
}) {
  // Preserve declaration order while collecting items under their section.
  const groups: { name: string | null; items: WorkspaceNavItem[] }[] = [];
  for (const item of navItems) {
    const name = item.group ?? null;
    const last = groups[groups.length - 1];
    if (last && last.name === name) last.items.push(item);
    else groups.push({ name, items: [item] });
  }

  return (
    <nav className="flex-1 overflow-y-auto p-2" aria-label="Primary">
      {groups.map((group, gi) => (
        <div key={group.name ?? `g${gi}`} className={gi > 0 ? "mt-4" : undefined}>
          {group.name && !collapsed && (
            <p className="px-3 pb-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
              {group.name}
            </p>
          )}
          {group.name && collapsed && gi > 0 && (
            <div aria-hidden className="mx-3 mb-2 border-t border-border/60" />
          )}
          <ul className="space-y-1" aria-label={group.name ?? undefined}>
            {group.items.map((item) => {
              const active = navItemMatches(item, pathname);
              const search = { ...(linkSearch ?? {}), ...(item.search ?? {}) };
              const hasSearch = Object.keys(search).length > 0;
              const badge = badges?.[item.to];
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    search={hasSearch ? (search as never) : undefined}
                    // Warm the destination on hover/focus so the click that
                    // follows navigates instantly instead of being spent on a
                    // pending skeleton that replaces the link.
                    preload="intent"
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={
                      collapsed
                        ? [group.name, item.label, item.hint].filter(Boolean).join(" · ")
                        : item.hint
                    }
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-all duration-150",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                      item.subdued && "py-1.5 text-[0.8125rem] font-normal",
                      pill && "h-9 py-0 text-[15px]",
                      active && pill
                        ? "font-semibold text-[color:var(--taas-brand-primary)] bg-[color:color-mix(in_oklab,var(--taas-brand-primary)_10%,transparent)]"
                        : active && flat
                        ? "font-semibold text-[color:var(--brand-navy)]"
                        : active
                          ? "text-[color:var(--taas-shell-nav-active-fg)] bg-[color:var(--taas-shell-nav-active-bg)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--taas-brand-primary)_18%,transparent)]"
                          : // Subdued items (My profile, Privacy) are smaller, not
                            // fainter: at 75% they read as disabled (review 3, wave 2).
                            "text-muted-foreground hover:bg-[color:var(--taas-shell-nav-hover-bg)] hover:text-foreground",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    {active && !pill && (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute left-0 top-1/2 h-6 -translate-y-1/2 rounded-r-full",
                          flat ? "w-[2px]" : "w-[3px]",
                        )}
                        style={{ background: "var(--taas-shell-nav-rail)" }}
                      />
                    )}
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && <span className="sr-only">{item.label}</span>}
                    {!collapsed && badge === null ? (
                      <span
                        aria-hidden
                        data-nav-badge="loading"
                        className="ml-auto h-4 w-6 animate-pulse rounded-full bg-muted"
                      />
                    ) : !collapsed && typeof badge === "number" && badge > 0 ? (
                      <span
                        data-nav-badge={badge}
                        className="ml-auto min-w-[1.5rem] rounded-full bg-[color:var(--taas-brand-primary)] px-1.5 text-center text-[12px] font-semibold leading-5 text-white tabular-nums"
                      >
                        {badge > 99 ? "99+" : badge}
                        <span className="sr-only"> new</span>
                      </span>
                    ) : collapsed && typeof badge === "number" && badge > 0 ? (
                      <span
                        aria-hidden
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[color:var(--taas-brand-primary)]"
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function ContextHeader({
  kicker,
  label,
  sub,
  collapsed,
  wordmark = false,
  logoOnly = false,
}: {
  kicker?: string;
  label: string;
  sub?: string;
  collapsed: boolean;
  /** Client: the website's wordmark with the workspace name under it. */
  wordmark?: boolean;
  /** Spec 5: the logo alone (28px tall, 20px padding); the name lives in the footer pill. */
  logoOnly?: boolean;
}) {
  if (wordmark && collapsed) {
    return (
      <div
        className="flex h-16 items-center justify-center border-b"
        style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
      >
        <Link
          to="/"
          aria-label="TaaSFlow home"
          className="grid h-9 w-9 place-items-center rounded-lg"
          style={{ background: "var(--brand-navy)" }}
        >
          <img src={brand.logos.icon} alt="" width={20} height={20} className="h-5 w-5" />
        </Link>
      </div>
    );
  }
  if (wordmark && logoOnly) {
    return (
      <div className="flex items-center border-b p-5" style={{ borderColor: "var(--taas-shell-sidebar-border)" }}>
        <Link to="/" aria-label="TaaSFlow home" className="inline-flex w-fit">
          <img
            src={brand.logos.primary}
            alt="TaaSFlow"
            width={116}
            height={28}
            className="h-7 w-auto max-w-none"
          />
        </Link>
      </div>
    );
  }
  if (wordmark) {
    return (
      <div
        className="flex min-h-16 flex-col justify-center gap-1 border-b px-4 py-3"
        style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
      >
        <Link to="/" aria-label="TaaSFlow home" className="inline-flex w-fit">
          <img
            src={brand.logos.primary}
            alt="TaaSFlow"
            width={116}
            height={28}
            className="h-7 w-auto max-w-none"
          />
        </Link>
        <div
          className="truncate text-sm font-semibold leading-tight"
          style={{ color: "var(--taas-text-primary)" }}
        >
          {label}
        </div>
        {sub && <div className="truncate text-[11px] text-muted-foreground">{sub}</div>}
      </div>
    );
  }
  if (collapsed) {
    return (
      <div
        className="flex h-16 items-center justify-center border-b"
        style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
      >
        <Link
          to="/"
          aria-label="TaaSFlow home"
          className="grid h-9 w-9 place-items-center rounded-lg font-bold text-sm text-white"
          style={{
            background: "var(--taas-shell-logo-gradient)",
            boxShadow: "var(--taas-shell-logo-shadow)",
            fontFamily: "var(--taas-font-display)",
          }}
        >
          T
        </Link>
      </div>
    );
  }
  return (
    <div
      className="flex h-16 items-center gap-3 border-b px-4"
      style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
    >
      <Link
        to="/"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg font-bold text-sm text-white"
        style={{
          background: "var(--taas-shell-logo-gradient)",
          boxShadow: "var(--taas-shell-logo-shadow)",
          fontFamily: "var(--taas-font-display)",
        }}
        aria-label="TaaSFlow home"
      >
        T
      </Link>
      <div className="min-w-0 flex-1">
        {kicker && (
          <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {kicker}
          </div>
        )}
        <div
          className="truncate text-sm font-semibold leading-tight"
          style={{ color: "var(--taas-text-primary)" }}
        >
          {label}
        </div>
        {sub && <div className="truncate text-[11px] text-muted-foreground">{sub}</div>}
      </div>
    </div>
  );
}

export function WorkspaceShell(props: WorkspaceShellProps) {
  const {
    role = "client",
    contextLabel,
    contextSubLabel,
    contextKicker,
    accountLabel,
    accountSubLabel,
    navItems,
    aboveNav,
    topBanner,
    linkSearch,
    searchScope,
    primaryAction,
    children,
    headerSlot,
    notificationPanel,
    sidebar,
  } = props;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
  const { collapsed, toggle, mobileOpen, setMobileOpen } = useSidebarState();
  const detailLabel = useCrumbLabel();
  // Breadcrumbs used to be built from the sidebar alone, but most admin desks
  // are reached through the section tabs and are not sidebar entries at all —
  // Agent operations, Unreadable docs, Data health and a dozen others. With no
  // match, buildBreadcrumbs returned nothing and the top bar fell back to the
  // workspace label, so every one of those screens announced itself as
  // "Admin" (audit #6, A6-29). Tabs are navigation too, so they name the page.
  // Tabs first: where both name the same route, the sidebar entry names the
  // GROUP and the tab names the SCREEN. /admin/scoring/review is the Quality
  // group's landing tab, so sidebar-first made the top bar read "Quality"
  // while the tab strip under it read "Scoring review". Tab sources are exact,
  // so a detail page below still falls through to the sidebar entry.
  const crumbSources = [...sectionTabsAsCrumbSources(role, pathname, search), ...navItems];
  const crumbs = withSectionGroupCrumb(
    role,
    pathname,
    search,
    buildBreadcrumbs(pathname, crumbSources, detailLabel),
  );
  const lastCrumb = crumbs[crumbs.length - 1];
  const currentPage = typeof lastCrumb?.label === "string" ? lastCrumb.label : contextLabel;
  const [searchOpen, setSearchOpen] = useState(false);
  const [railHover, setRailHover] = useState(false);
  const railCollapsed = collapsed && !railHover;
  // The client workspace wears the public website's look (fix brief B1).
  const isClient = role === "client";

  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(typeof navigator !== "undefined" && /Mac|iPod|iPhone|iPad/.test(navigator.platform));
  }, []);

  // Cmd/Ctrl-K opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close mobile drawer on route change.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  // Phone drawer (wave 5 · phone 390): a proper modal. Escape closes it, the
  // page behind does not scroll, focus moves to its close button and goes
  // back to the menu button when it closes.
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);
  useEffect(() => {
    if (!mobileOpen) {
      if (drawerWasOpen.current) menuButtonRef.current?.focus();
      drawerWasOpen.current = false;
      return;
    }
    drawerWasOpen.current = true;
    drawerCloseRef.current?.focus();
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    // Widened past the drawer breakpoint (a tablet turned to landscape): the
    // sidebar takes over, so the drawer closes.
    const wide = window.matchMedia?.("(min-width: 1024px)");
    const onWide = () => {
      if (wide?.matches) setMobileOpen(false);
    };
    wide?.addEventListener?.("change", onWide);
    return () => {
      root.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      wide?.removeEventListener?.("change", onWide);
    };
  }, [mobileOpen, setMobileOpen]);

  return (
    <div
      data-workspace-role={role}
      className="flex min-h-dvh w-full"
      style={
        {
          background: "var(--taas-shell-bg-gradient)",
          // Read by fixed bars (the compare tray) so they sit in the content
          // column, never over the sidebar (QA L2). Desktop width only.
          "--ws-sidebar-w": collapsed ? "3.5rem" : "16rem",
        } as CSSProperties
      }
    >
      {/* Desktop sidebar, from 1024px. Below that (phones and tablets) the
          menu button opens the drawer: at 768px the 256px sidebar left the
          page narrower than a phone's (wave 5 live QA). */}
      <aside
        className={cn(
          "sticky top-0 z-40 hidden h-dvh shrink-0 lg:block transition-[width] duration-200 ease-out",
          collapsed ? "w-14" : "w-64",
        )}
        aria-label="Workspace navigation"
        onMouseEnter={() => collapsed && setRailHover(true)}
        onMouseLeave={() => setRailHover(false)}
      >
        <div
          onMouseEnter={() => collapsed && setRailHover(true)}
          onFocus={() => collapsed && setRailHover(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setRailHover(false);
          }}
          className={cn(
            "absolute inset-y-0 left-0 flex h-full flex-col overflow-hidden border-r transition-[width] duration-200 ease-out",
            collapsed ? (railHover ? "w-64 shadow-xl" : "w-14") : "w-full",
          )}
          style={{
            background: "var(--taas-shell-sidebar-bg)",
            borderColor: "var(--taas-shell-sidebar-border)",
          }}
        >
          <ContextHeader
            kicker={contextKicker}
            label={contextLabel}
            sub={contextSubLabel}
            collapsed={railCollapsed}
            wordmark={isClient}
            logoOnly={!!sidebar}
          />
          {aboveNav && !railCollapsed && (
            <div
              className="border-b px-3 py-2"
              style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
            >
              {aboveNav}
            </div>
          )}
          <NavList
            navItems={navItems}
            pathname={pathname}
            collapsed={railCollapsed}
            linkSearch={linkSearch}
            flat={isClient}
            pill={!!sidebar}
            badges={sidebar?.badges}
          />
          {sidebar?.footer ? (
            <div className="border-t p-2" style={{ borderColor: "var(--taas-shell-sidebar-border)" }}>
              {sidebar.footer(railCollapsed)}
            </div>
          ) : null}
          <div className="border-t p-2" style={{ borderColor: "var(--taas-shell-sidebar-border)" }}>
            <button
              type="button"
              onClick={toggle}
              className="flex w-full items-center justify-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-[color:var(--taas-shell-nav-hover-bg)] hover:text-foreground transition-colors"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
            >
              {collapsed ? (
                <>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                  {railHover && <span className="truncate">Pin open</span>}
                </>
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Phone and tablet drawer (below 1024px) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div
            className="absolute inset-0 bg-foreground/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside
            // data-shell-drawer: 44px rows on a phone (styles/app-frame.css).
            data-shell-drawer=""
            className="motion-menu-open absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col shadow-2xl"
            style={{
              background: "var(--taas-shell-sidebar-bg)",
              paddingTop: "env(safe-area-inset-top, 0px)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
              paddingLeft: "env(safe-area-inset-left, 0px)",
            }}
          >
            <div
              className="flex h-16 items-center justify-between border-b px-4"
              style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isClient ? (
                  <img
                    src={brand.logos.primary}
                    alt="TaaSFlow"
                    width={100}
                    height={24}
                    className="h-6 w-auto max-w-none shrink-0"
                  />
                ) : (
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-bold text-sm text-white"
                    style={{
                      background: "var(--taas-shell-logo-gradient)",
                      boxShadow: "var(--taas-shell-logo-shadow)",
                      fontFamily: "var(--taas-font-display)",
                    }}
                  >
                    T
                  </span>
                )}
                {sidebar ? null : <span className="truncate text-sm font-semibold">{contextLabel}</span>}
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setMobileOpen(false)}
                className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {aboveNav && (
              <div
                className="border-b px-3 py-2"
                style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
              >
                {aboveNav}
              </div>
            )}
            <NavList
              navItems={navItems}
              pathname={pathname}
              collapsed={false}
              linkSearch={linkSearch}
              onNavigate={() => setMobileOpen(false)}
              flat={isClient}
              pill={!!sidebar}
              badges={sidebar?.badges}
            />
            <div
              className="border-t p-3"
              style={{ borderColor: "var(--taas-shell-sidebar-border)" }}
            >
              {sidebar?.footer ? (
                sidebar.footer(false)
              ) : (
                <SignOutButton className="inline-flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground" />
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header
          className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b px-3 backdrop-blur-md md:px-6"
          style={{
            background: "var(--taas-shell-topbar-bg)",
            borderColor: "var(--taas-shell-topbar-border)",
          }}
        >
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            {/* Below 1024px the sidebar is hidden, so this is the one place the
                workspace is named. On desktop the sidebar owns it. */}
            <div className="truncate text-[13px] leading-4 text-muted-foreground lg:hidden">
              {contextLabel}
            </div>
            {/* Phone, client: a detail page reads "← Roles", not a truncated
                "R… / Senior Full-Sta…" (fix brief C). */}
            {isClient && crumbs.length > 1 && crumbs[0]?.to && (
              <Link
                to={crumbs[0].to}
                search={linkSearch ? (linkSearch as never) : undefined}
                // Read by client-mobile.css: a page's own back link is hidden
                // on phones while this one shows (QA 18 Dec round 3).
                data-shell-back=""
                className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground lg:hidden"
              >
                <span aria-hidden>←</span>
                {crumbs[0].label}
              </Link>
            )}
            <ol
              className={cn(
                "flex min-w-0 items-center gap-1.5 text-sm",
                isClient && crumbs.length > 1 && crumbs[0]?.to && "hidden lg:flex",
              )}
            >
              {crumbs.length === 0 ? (
                <li className="truncate font-medium">{contextLabel}</li>
              ) : (
                crumbs.map((c, i) => (
                  <li key={i} className="flex min-w-0 items-center gap-1.5">
                    {i > 0 && (
                      <span aria-hidden className="text-muted-foreground/60">
                        /
                      </span>
                    )}
                    {c.to && i < crumbs.length - 1 ? (
                      <Link
                        to={c.to}
                        search={linkSearch ? (linkSearch as never) : undefined}
                        className="truncate text-muted-foreground hover:text-foreground"
                      >
                        {c.label}
                      </Link>
                    ) : (
                      <span aria-current="page" className="truncate font-medium">
                        {c.label}
                      </span>
                    )}
                  </li>
                ))
              )}
            </ol>
          </nav>

          <button
            type="button"
            // 44x44 icon on a phone, the labelled 36px button from sm up.
            className="h-11 w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border bg-card px-0 text-xs text-muted-foreground shadow-sm hover:text-foreground inline-flex cursor-pointer sm:h-9 sm:w-auto sm:justify-start sm:px-3"
            // Open on pointer-down: a click that lands while the shell is
            // re-rendering used to be dropped before the click event fired.
            onPointerDown={() => setSearchOpen(true)}
            onClick={() => setSearchOpen(true)}
            aria-label="Open global search"
            aria-keyshortcuts="Meta+K Control+K"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="ml-4 rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] hidden lg:inline">
              {isMac ? "⌘K" : "Ctrl+K"}
            </kbd>
          </button>

          {primaryAction && (
            <Link
              to={primaryAction.to}
              search={primaryAction.search ? (primaryAction.search as never) : undefined}
              preload="intent"
              className={cn(
                "hidden h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium shadow-sm hover:opacity-90 md:inline-flex",
                isClient
                  ? "bg-[color:var(--taas-brand-primary)] text-white"
                  : "bg-primary text-primary-foreground",
              )}
              aria-label={primaryAction.label}
              title={primaryAction.label}
            >
              {primaryAction.icon && <primaryAction.icon className="h-4 w-4 shrink-0" />}
              <span className={isClient ? "inline" : "hidden lg:inline"}>
                {primaryAction.label}
              </span>
            </Link>
          )}

          <a
            href="/faq"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
            aria-label="Help (opens in a new tab)"
            title="Help & documentation (opens in a new tab)"
          >
            <HelpCircle className="h-4 w-4" />
          </a>

          {headerSlot}

          <NotificationBell
            role={role ?? "client"}
            panelClassName={notificationPanel?.className}
            collapseRuleDetails={notificationPanel?.collapseRuleDetails}
            rowStyle={notificationPanel?.rows}
            waiting={notificationPanel?.waiting ?? null}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-11 shrink-0 gap-2 px-2 sm:h-9"
                aria-label="Account menu"
              >
                <span
                  aria-hidden
                  className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {(accountLabel ?? contextLabel).slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate text-sm lg:inline">
                  {accountLabel ?? contextLabel}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2 truncate">
                  <span className="truncate font-semibold">{accountLabel ?? contextLabel}</span>
                  {role && (
                    <span className="shrink-0 rounded-full border bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {role === "admin" ? "Staff" : role === "client" ? "Client" : "Candidate"}
                    </span>
                  )}
                </div>
                {(accountSubLabel ?? contextSubLabel) && (
                  <div className="truncate text-[11px] font-normal text-muted-foreground">
                    {accountSubLabel ?? contextSubLabel}
                  </div>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/me/profile">My profile</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/me/privacy">Privacy & settings</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href="/faq">Help & FAQ</a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <div className="p-0">
                  <SignOutButton className="flex w-full items-center gap-2 px-2 py-1.5 text-sm" />
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {topBanner}

        <main id="workspace-main" className="flex-1" aria-label={currentPage || contextLabel}>
          <div className="mx-auto w-full max-w-[var(--brand-workspace-width,1440px)] px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-8">
            {children}
          </div>
        </main>

        {primaryAction && (
          <div
            data-consent-offset
            data-phone-action-bar=""
            className="sticky bottom-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur md:hidden"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <Link
              to={primaryAction.to}
              search={primaryAction.search ? (primaryAction.search as never) : undefined}
              preload="intent"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow"
            >
              {primaryAction.icon && <primaryAction.icon className="h-4 w-4" />}
              <span>{primaryAction.shortLabel ?? primaryAction.label}</span>
            </Link>
          </div>
        )}
      </div>
      <GlobalSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        scope={searchScope ?? "client"}
      />
    </div>
  );
}

export function WorkspaceLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      <span
        aria-hidden
        className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary"
      />
      {label}
    </div>
  );
}

export function WorkspaceError({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="mx-auto max-w-md rounded-lg border bg-card p-6 text-center shadow-sm">
      <h2 className="text-base font-semibold">{title}</h2>
      {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
      {onRetry && (
        <Button onClick={onRetry} size="sm" className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
