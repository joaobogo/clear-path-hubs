import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import {
  canDismiss,
  compactRelativeTime,
  contextInitials,
  groupCandidateName,
  groupHeadline,
  type NotificationGroup,
} from "@/lib/notifications/notification-tiers";
import { formatDateTime } from "@/lib/format/datetime";

/**
 * One notification row in the Deep Search Radar look (review 18 Dec, item 7 and
 * ranked change 11). Only the notifications panel of a workspace with the new
 * look renders it (MISSION_BELL_PANEL sets rows: "radar"); every other bell
 * keeps the classic row.
 *
 * A small role avatar with the role's initials, the unread dot inline before
 * the title, the role (or the workspace) under it, the time on the right, and
 * "Mark done" as a quiet icon button that shows on hover or focus. No tier
 * icons and no underlined "Clear" links.
 */
export type RadarRowLink = {
  to: string;
  search?: Record<string, unknown>;
  hash?: string;
};

export function RadarNotificationRow({
  group,
  context,
  actor,
  link,
  notice,
  onOpen,
  onDone,
  busy = false,
  className,
  style,
}: {
  group: NotificationGroup;
  /** The role this row is about, or the workspace name; see groupContextLabel. */
  context: string | null;
  /** Who did it, already resolved for the reader ("TaaSFlow team"). */
  actor: string | null;
  link: RadarRowLink | null;
  /** A message-specific delivery problem, shown under the row. */
  notice?: ReactNode;
  onOpen: () => void;
  onDone: () => void;
  busy?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const lines = radarRowLines(group, context, actor);
  const headline = lines.headline;
  const unread = group.unread > 0;
  const done = canDismiss(group.tier);
  const sub = lines.sub;

  const body = (
    <div className="mc-bell-row__body">
      <span className="mc-bell-row__avatar" aria-hidden="true">
        {contextInitials(context)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mc-bell-row__title">
          {unread ? <span className="mc-bell-row__dot" aria-label="Unread" /> : null}
          <span className="min-w-0">{headline.title}</span>
          {headline.count != null ? (
            <span
              data-notification-count
              className="mc-bell-row__count"
              aria-label={`${headline.count} notifications`}
            >
              {headline.count}
            </span>
          ) : null}
        </div>
        {sub ? <p className="mc-bell-row__sub">{sub}</p> : null}
        {headline.body ? <p className="mc-bell-row__text">{headline.body}</p> : null}
        {notice}
      </div>
      <time
        className="mc-bell-row__time"
        dateTime={group.latestAt}
        title={formatDateTime(group.latestAt)}
      >
        {compactRelativeTime(group.latestAt)}
      </time>
    </div>
  );

  return (
    <li
      className={["mc-bell-row", unread ? "mc-bell-row--unread" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      style={style}
      data-tier={group.tier}
    >
      {link ? (
        <Link
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          to={link.to as any}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          search={link.search as any}
          hash={link.hash}
          onClick={onOpen}
          className="mc-bell-row__link"
        >
          {body}
        </Link>
      ) : (
        <div className="mc-bell-row__link">{body}</div>
      )}
      {done ? (
        <button
          type="button"
          className="mc-bell-row__done"
          disabled={busy}
          aria-label={`Mark done: ${headline.title}`}
          title="Mark done"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDone();
          }}
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}

/**
 * What a Radar row says (review 18 Dec, round 3, bell): the role once (the
 * title "15 new candidates for Senior Full-Stack Engineer" already names it,
 * so the line under it does not repeat it), and an interview row names its
 * candidate ("Interview scheduled · Helena Carvalho").
 */
export function radarRowLines(
  group: NotificationGroup,
  context: string | null,
  actor: string | null,
): { headline: ReturnType<typeof groupHeadline>; sub: string } {
  const base = groupHeadline(group);
  const name = groupCandidateName(group);
  const title =
    name && !base.title.toLowerCase().includes(name.toLowerCase()) ? `${base.title} · ${name}` : base.title;
  const inTitle = (s: string | null) => !!s && title.toLowerCase().includes(s.toLowerCase());
  const parts = [
    context && !inTitle(context) ? context : null,
    actor && actor !== context ? actor : null,
  ].filter(Boolean);
  return { headline: { ...base, title }, sub: parts.join(" · ") };
}
