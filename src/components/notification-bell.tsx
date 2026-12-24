import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Bell, Check, ChevronRight, Info, Zap } from "lucide-react";
import {
  dismissNotifications,
  listMyNotifications,
  markNotificationsRead,
} from "@/lib/notifications.functions";
import {
  NOTIFICATION_TIERS,
  TIER_META,
  actorLabel,
  canDismiss,
  groupContextLabel,
  groupHeadline,
  groupNotifications,
  titleWithContext,
  relativeTime,
  type NotificationGroup,
  type NotificationRecord,
  type NotificationTier,
} from "@/lib/notifications/notification-tiers";
import { Button } from "@/components/ui/button";
import {
  deliveryChipClass,
  deliveryNotice,
  normaliseDeliveryStatus,
  type DeliveryState,
} from "@/lib/notifications/delivery-state";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { staggerStyle, useArrivals, useJustChanged } from "@/lib/motion/use-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toastError } from "@/lib/toast-error";
import { formatDateTime } from "@/lib/format/datetime";
import { cn } from "@/lib/utils";
import { isAdminPath, resolveClientNotificationLink, toRouterLink } from "@/lib/notifications/client-link";
import { getWarmUser, readWarm, writeWarm } from "@/lib/client/warm-start";
import { RadarNotificationRow } from "@/components/client/mission/bell-row";
import { bellEmptyLine, type WaitingCounts } from "@/lib/kpis/waiting-on-you";

export const NOTIFICATIONS_QUERY_KEY = ["notifications", "mine"] as const;

type Filter = "all" | "unread" | NotificationTier;

const TIER_ICON: Record<NotificationTier, typeof Bell> = {
  critical: AlertTriangle,
  action_required: Zap,
  important: Bell,
  informational: Info,
};

/**
 * The badge's last known count, remembered on this device (warm-start.ts).
 *
 * Review 3 (18 Dec 2026): "the bell count disappears on some pages". The bell
 * is mounted on every page, but after each full page load (a search result, an
 * email link, a refresh) the list takes seconds to come back and the badge was
 * hidden until it did, so it came and went between pages. The last count is
 * now shown until the fresh read replaces it. Only the counts are kept, never
 * the notification text, and sign-out clears it with the rest of the cache.
 */
export const NOTIFICATION_BADGE_WARM_KEY = "notifications:badge";
type WarmBadge = { rows: number; critical: number; attention: number };

export function NotificationBell({
  role = "client",
  panelClassName,
  collapseRuleDetails = false,
  rowStyle = "classic",
  waiting = null,
}: {
  role?: "admin" | "client" | "candidate";
  /** Extra classes for the portalled panel (the layout decides its look). */
  panelClassName?: string;
  /** Keep each card's "Affects / Why" lines behind a small "Details" toggle. */
  collapseRuleDetails?: boolean;
  /**
   * "radar": compact rows with a role avatar, the time on the right and a
   * hover "Mark done" (the layout passes it with its panel look). Only the
   * All / Unread filters are offered then.
   */
  rowStyle?: "classic" | "radar";
  /**
   * What is waiting on a client (src/lib/kpis/waiting-on-you.ts), when the
   * layout knows it. With no notifications the panel then says what is
   * waiting instead of "Nothing is waiting on you" (live finding, 24 Dec:
   * the bell said nothing was waiting while the Overview said 6). Unknown,
   * it says only that there are no new notifications.
   */
  waiting?: WaitingCounts | null;
}) {
  const list = useServerFn(listMyNotifications);
  const mark = useServerFn(markNotificationsRead);
  const dismiss = useServerFn(dismissNotifications);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState(false);

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => list(),
    refetchOnWindowFocus: true,
    // The badge has to move on its own: polling only while open meant a new
    // application sat unseen until someone clicked the bell.
    refetchInterval: open ? 30_000 : 120_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });

  const markMutation = useMutation({
    mutationFn: (ids?: string[]) => mark({ data: { ids } }),
    onSuccess: invalidate,
  
    // Failure must be visible: a silent rejection reads as success.
    onError: (e: unknown) =>
      toastError(e, { fallback: "We couldn't mark. Nothing was saved — please try again." }),
  });
  const dismissMutation = useMutation({
    mutationFn: (ids: string[]) => dismiss({ data: { ids } }),
    onSuccess: invalidate,
  
    // Failure must be visible: a silent rejection reads as success.
    onError: (e: unknown) =>
      toastError(e, { fallback: "We couldn't dismiss. Nothing was saved — please try again." }),
  });

  const items = (data?.items ?? []) as NotificationRecord[];
  // Alerts about no role name the workspace instead (review 18 Dec, item 7).
  const workspaceName = (data as { workspace_name?: string | null } | undefined)?.workspace_name ?? null;
  const radar = rowStyle === "radar";
  const groups = useMemo(() => groupNotifications(items), [items]);
  const unread = data?.unread ?? 0;
  // The badge marks that something arrived; the list marks which rows are new.
  const unreadChanged = useJustChanged(unread);
  const arrivals = useArrivals(useMemo(() => items.map((i) => i.id), [items]));

  // Every count in this panel counts ROWS AS RENDERED. Mixing "unread items"
  // into a chip that filters rows is what made the badge say 2 above a list of
  // three.
  const counts = useMemo(() => {
    const c: Record<NotificationTier, number> = {
      critical: 0,
      action_required: 0,
      important: 0,
      informational: 0,
    };
    for (const g of groups) {
      c[g.tier] += 1;
    }
    return c;
  }, [groups]);

  // Rows the "Unread" chip would show.
  const unreadRows = groups.filter((g) => g.unread > 0).length;
  // Rows the panel lists under "All".
  const totalRows = groups.length;
  const freshNeedsAttention = groups.filter(
    (g) => g.tier === "critical" || g.tier === "action_required",
  ).length;

  // Read after mount (never during render) so the server and first client
  // render agree; written after every successful read.
  const [warmBadge, setWarmBadge] = useState<WarmBadge | null>(null);
  useEffect(() => {
    setWarmBadge(readWarm<WarmBadge>(NOTIFICATION_BADGE_WARM_KEY)?.data ?? null);
  }, []);
  useEffect(() => {
    if (!data) return;
    writeWarm<WarmBadge>(NOTIFICATION_BADGE_WARM_KEY, getWarmUser(), {
      rows: unreadRows,
      critical: counts.critical,
      attention: freshNeedsAttention,
    });
  }, [data, unreadRows, counts.critical, freshNeedsAttention]);
  const badge = badgeFrom(data ? { rows: unreadRows, critical: counts.critical, attention: freshNeedsAttention } : null, warmBadge);
  const badgeCount = badge?.rows ?? 0;
  const needsAttention = data ? freshNeedsAttention : (badge?.attention ?? 0);
  // A badge that every row carries says nothing. Only show the severity badge
  // when the list actually mixes severities.
  const showTierBadge = new Set(groups.map((g) => g.tier)).size > 1;


  // "Emails to your address are blocked / bounced" is an ACCOUNT state, not a
  // property of each notification. Show it once at the top of the panel instead
  // of repeating the same warning inside every row.
  const accountDelivery = useMemo(
    () =>
      deliveryNotice(
        worstDeliveryState(
          groups.flatMap((g) => g.items.map((n) => n.delivery_state)),
        ),
      ),
    [groups],
  );
  const accountLevel =
    accountDelivery && (accountDelivery.state === "suppressed" || accountDelivery.state === "bounced")
      ? accountDelivery
      : null;

  // If the selected tier's chip is no longer shown (the list became a single
  // tier, so the chip would not narrow anything), fall back to "all" rather
  // than filtering by a control the user can no longer see or de-select.
  const effectiveFilter =
    filter !== "all" && filter !== "unread" && (radar || counts[filter] >= totalRows) ? "all" : filter;

  const visible = groups.filter((g) => {
    if (effectiveFilter === "all") return true;
    if (effectiveFilter === "unread") return g.unread > 0;
    return g.tier === effectiveFilter;
  });

  return (
    // Controlled so the panel always opens on the FIRST click: an overlay that
    // is still tearing down (search dialog, menu) used to swallow the initial
    // pointer event and leave the trigger closed.
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onPointerDown={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="relative h-11 w-11 sm:h-9 sm:w-9"
          aria-label={
            // Until the list has loaded (or when the read failed) the count is
            // unknown, not zero: saying "none unread" there made the count
            // appear to jump from 20 to none and back between page loads.
            !badge
              ? "Notifications"
              : badgeCount > 0
                ? `Notifications, ${badgeCount} unread${needsAttention > 0 ? `, ${needsAttention} need attention` : ""}`
                : "Notifications, none unread"
          }
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {badgeCount > 0 && (
            <span
              aria-hidden="true"
              className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center ${
                unreadChanged ? "motion-approved" : ""
              } ${
                (badge?.critical ?? 0) > 0
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className={cn("w-[26rem] p-0", panelClassName)}>
        <div className="px-4 py-3 border-b">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">Notifications</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {/* The headline reads from the SAME unread count as the bell
                    badge, so a bell with no badge can never sit above a panel
                    announcing unread updates. Read rows are described as
                    earlier updates, not as things waiting on you. */}
                {unreadRows > 0
                  ? `${unreadRows} ${unreadRows === 1 ? "unread update" : "unread updates"}${
                      needsAttention > 0
                        ? `, ${needsAttention} ${needsAttention === 1 ? "needs" : "need"} your attention`
                        : ""
                    }.`
                  : totalRows > 0
                    ? `You're up to date. ${totalRows} ${totalRows === 1 ? "earlier update" : "earlier updates"} below.`
                    : bellEmptyLine(waiting)}
              </p>
            </div>

            <Button
              variant="ghost"
              size="sm"
              disabled={unreadRows === 0 || markMutation.isPending}
              onClick={() => markMutation.mutate(undefined)}
            >
              Mark all read
            </Button>
          </div>

          <div
            className="flex flex-wrap gap-1 mt-3"
            role="group"
            aria-label="Filter notifications"
          >
            <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
              All {totalRows > 0 ? `(${totalRows})` : ""}
            </FilterChip>
            <FilterChip active={filter === "unread"} onClick={() => setFilter("unread")}>
              Unread {unreadRows > 0 ? `(${unreadRows})` : ""}
            </FilterChip>
            {/* A chip that selects every row is not a filter. When the whole
                list is one tier, showing that tier's chip produced
                "All (18) · Unread (18) · Informational (18)" — three controls,
                one identical list, which reads as filtering being broken. A
                tier chip appears only when choosing it would actually narrow
                the list. */}
            {(radar ? [] : NOTIFICATION_TIERS).filter((t) => counts[t] > 0 && counts[t] < totalRows).map((t) => (
              <FilterChip key={t} active={filter === t} onClick={() => setFilter(t)}>
                {TIER_META[t].label} ({counts[t]})
              </FilterChip>
            ))}
          </div>
        </div>

        {accountLevel && (
          <div
            className={`border-b px-4 py-2 text-[11px] ${deliveryChipClass(accountLevel.tone)}`}
            role="status"
          >
            <div className="flex items-start justify-between gap-3">
              <span>
                <span className="font-semibold">{accountLevel.label}.</span> {accountLevel.detail}
              </span>
              {(accountLevel.state === "suppressed" || accountLevel.state === "bounced") && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="shrink-0 h-auto py-1 px-2 text-[11px]"
                  onClick={() => setOpen(false)}
                >
                  <Link
                    to={role === "client" ? "/client/account" : "/me/privacy"}
                    search={role === "client" ? { tab: "workspace", focus: "email" } : { focus: "email" }}
                  >
                    Update your email
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}

        <ScrollArea className="max-h-[26rem]">
          {isPending ? (
            <ul className="divide-y" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <li key={i} className="px-4 py-3 space-y-2">
                  <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="px-4 py-8 text-center text-sm">
              <p className="font-medium">We could not load your notifications.</p>
              <p className="mt-1 text-muted-foreground">
                This is a load failure, not an empty inbox — nothing was dismissed.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                {isFetching ? "Retrying…" : "Try again"}
              </Button>
            </div>
          ) : visible.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              {effectiveFilter === "all"
                ? "You're all caught up."
                : "Nothing in this view right now."}
            </div>
          ) : (
            <ul className={radar ? "mc-bell-list motion-content-in" : "divide-y motion-content-in"}>
              {visible.map((group, i) => radar ? (
                <RadarRow
                  key={group.key}
                  group={group}
                  role={role}
                  workspaceName={workspaceName}
                  isNew={group.items.some((n) => arrivals.has(n.id))}
                  index={i}
                  onRead={(ids) => markMutation.mutate(ids)}
                  onDismiss={(ids) => dismissMutation.mutate(ids)}
                  busy={dismissMutation.isPending}
                />
              ) : (
                <NotificationRow
                  key={group.key}
                  group={group}
                  role={role}
                  workspaceName={workspaceName}
                  isNew={group.items.some((n) => arrivals.has(n.id))}
                  showTierBadge={showTierBadge}
                  collapseRuleDetails={collapseRuleDetails}
                  index={i}
                  onRead={(ids) => markMutation.mutate(ids)}
                  onDismiss={(ids) => dismissMutation.mutate(ids)}
                  busy={dismissMutation.isPending}
                />
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
        active
          ? "bg-foreground text-background border-transparent"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function NotificationRow({
  group,
  role,
  workspaceName = null,
  onRead,
  onDismiss,
  busy,
  isNew = false,
  index = 0,
  showTierBadge = true,
  collapseRuleDetails = false,
}: {
  group: NotificationGroup;
  role?: "admin" | "client" | "candidate";
  /** Named on rows about no role; see groupContextLabel. */
  workspaceName?: string | null;
  onRead: (ids: string[]) => void;
  onDismiss: (ids: string[]) => void;
  busy: boolean;
  /** Arrived since the last time this list was read. */
  isNew?: boolean;
  index?: number;
  /** Hidden when every row in the panel shares the same severity. */
  showTierBadge?: boolean;
  /** "Affects / Why" sit behind a small "Details" toggle instead of on every card. */
  collapseRuleDetails?: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { lead, rule, tier, items, unread } = group;
  const meta = TIER_META[tier];
  const Icon = TIER_ICON[tier];
  // Role groups ("6 new candidates for Senior Full-Stack Engineer") say their
  // count in the title and a pill, not as "+5 more · 6 times".
  const headline = groupHeadline(group);
  const extra = headline.count == null ? items.length - 1 : 0;
  const actor = actorLabel(lead.actor_label, null);
  // Worst delivery state in the group: a bounced email must not hide behind a
  // sibling notification that went out fine.
  const rowDeliveryState = worstDeliveryState(items.map((n) => n.delivery_state));
  // Account-wide states (blocked / bounced address) are reported once in the
  // panel header; only message-specific failures belong on the row.
  const delivery =
    rowDeliveryState === "suppressed" || rowDeliveryState === "bounced"
      ? null
      : deliveryNotice(rowDeliveryState);

  const body = (
    <div className="flex items-start gap-3 px-4 py-3">
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${
          tier === "critical" ? "text-destructive" : "text-muted-foreground"
        }`}
        aria-hidden="true"
      />
      <div className={`min-w-0 flex-1 ${unread === 0 ? "opacity-80" : ""}`}>
        <div className="flex items-center gap-2 flex-wrap">
          {showTierBadge && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
          )}

          {unread > 0 && (
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-label="Unread" />
          )}
          {extra > 0 && (
            <span className="text-[10px] text-muted-foreground">
              +{extra} more in {rule.group.toLowerCase()}
            </span>
          )}
          {/* Repeats on ONE record, counted. Three "CV parsing failed" rows on
              the admin feed read as one problem happening three times when they
              were three separate documents; the reverse misreading is just as
              easy, so a genuine repeat says how many (audit 1 Sep, F40). */}
          {extra > 0 && (
            <span className="text-[10px] text-muted-foreground">· {items.length} times</span>
          )}
        </div>

        {/* What happened */}
        <div className="mt-1 flex items-start gap-2">
          <div className="min-w-0 flex-1 text-sm font-medium leading-snug">
            {/* Every alert names its role, or the workspace (review 18 Dec). */}
            {titleWithContext(headline.title, groupContextLabel(group, workspaceName))}
          </div>
          {headline.count != null && (
            <span
              data-notification-count
              className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary"
              aria-label={`${headline.count} notifications`}
            >
              {headline.count}
            </span>
          )}
        </div>
        {headline.body && (
          <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{headline.body}</div>
        )}

        {/* What it affects · why it matters */}
        {collapseRuleDetails && (
          <button
            type="button"
            aria-expanded={detailsOpen}
            className="mt-1 inline-flex items-center gap-0.5 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={(e) => {
              // The card is a link; the toggle must not open it.
              e.preventDefault();
              e.stopPropagation();
              setDetailsOpen((v) => !v);
            }}
          >
            {detailsOpen ? "Hide details" : "Details"}
            <ChevronRight
              className={`h-3 w-3 transition-transform ${detailsOpen ? "rotate-90" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
        {(!collapseRuleDetails || detailsOpen) && (
        <dl className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
          <div className="flex gap-1">
            <dt className="font-medium text-foreground/70">Affects</dt>
            <dd className="min-w-0">{rule.affects}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="font-medium text-foreground/70">Why</dt>
            <dd className="min-w-0">{rule.why}</dd>
          </div>
        </dl>
        )}

        {/* Actor and time */}
        <div
          className="mt-1.5 text-[10px] text-muted-foreground"
          title={formatDateTime(lead.created_at)}
        >
          {actor} · {relativeTime(group.latestAt)}
        </div>

        {delivery && delivery.prominent && (
          <div
            className={`mt-1.5 rounded border px-2 py-1 text-[11px] ${deliveryChipClass(delivery.tone)}`}
          >
            <span className="font-semibold">{delivery.label}.</span> {delivery.detail}
          </div>
        )}

        <div className="mt-2 flex items-center gap-3">
          {rule.action && lead.link_path && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
              {rule.action}
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
          {canDismiss(tier) ? (
            <button
              type="button"
              disabled={busy}
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline hover:text-foreground disabled:opacity-50"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDismiss(group.ids);
              }}
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              {rule.dismissal === "on_action" ? "Mark handled" : "Clear"}
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Stays until resolved
            </span>
          )}
        </div>
      </div>
    </div>
  );

  const unreadIds = items.filter((i) => !i.read_at).map((i) => i.id);
  const link = rowLink(lead, role);

  return (
    <li
      style={isNew ? staggerStyle(index) : undefined}
      className={`border-l-2 ${meta.accentClass} hover:bg-muted/50 ${
        isNew ? "motion-arrive" : ""
      }`}
    >
      {link ? (
        <Link
          to={link.to}
          search={link.search}
          hash={link.hash}
          onClick={() => unreadIds.length > 0 && onRead(unreadIds)}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

/**
 * Client workspace must never render an /admin/ href. Map it onto the
 * client-side page for the same record; if nothing safe exists, the row
 * renders without a link rather than pointing at an unauthorized path.
 */
function rowLink(lead: NotificationRecord, role: "admin" | "client" | "candidate" | undefined) {
  const safePath =
    role === "client"
      ? isAdminPath(lead.link_path)
        ? resolveClientNotificationLink(lead)
        : lead.link_path
      : lead.link_path;
  return safePath && !(role === "client" && isAdminPath(safePath)) ? toRouterLink(safePath) : null;
}

/** The Radar row (see RadarNotificationRow), wired to this panel's actions. */
function RadarRow({
  group,
  role,
  workspaceName,
  onRead,
  onDismiss,
  busy,
  isNew,
  index,
}: {
  group: NotificationGroup;
  role: "admin" | "client" | "candidate";
  workspaceName: string | null;
  onRead: (ids: string[]) => void;
  onDismiss: (ids: string[]) => void;
  busy: boolean;
  isNew: boolean;
  index: number;
}) {
  const { lead, items } = group;
  const unreadIds = items.filter((i) => !i.read_at).map((i) => i.id);
  const rowState = worstDeliveryState(items.map((n) => n.delivery_state));
  const delivery =
    rowState === "suppressed" || rowState === "bounced" ? null : deliveryNotice(rowState);
  return (
    <RadarNotificationRow
      group={group}
      context={groupContextLabel(group, workspaceName)}
      actor={actorLabel(lead.actor_label, lead.audience ?? (role === "client" ? "client" : null))}
      link={rowLink(lead, role)}
      notice={
        delivery && delivery.prominent ? (
          <p className={`mt-1.5 rounded-md border px-2 py-1 text-[11px] ${deliveryChipClass(delivery.tone)}`}>
            <span className="font-semibold">{delivery.label}.</span> {delivery.detail}
          </p>
        ) : null
      }
      onOpen={() => unreadIds.length > 0 && onRead(unreadIds)}
      onDone={() => onDismiss(group.ids)}
      busy={busy}
      className={isNew ? "motion-arrive" : undefined}
      style={isNew ? staggerStyle(index) : undefined}
    />
  );
}

/** The fresh counts once the list has loaded; until then the last known ones. */
export function badgeFrom(fresh: WarmBadge | null, warm: WarmBadge | null): WarmBadge | null {
  if (fresh) return fresh;
  if (!warm || typeof warm.rows !== "number" || warm.rows < 0) return null;
  return warm;
}

const DELIVERY_SEVERITY: DeliveryState[] = ["bounced", "suppressed", "failed", "pending", "sent"];

function worstDeliveryState(states: Array<string | null | undefined>): DeliveryState | null {
  const normalised = states
    .map((s) => normaliseDeliveryStatus(s))
    .filter((s): s is DeliveryState => s !== null);
  for (const candidate of DELIVERY_SEVERITY) {
    if (normalised.includes(candidate)) return candidate;
  }
  return null;
}
