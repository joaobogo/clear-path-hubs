import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Briefcase, MessageSquare, User } from "lucide-react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarLineView } from "@/components/client/mission/radar-line";
import { RadarOrb } from "@/components/client/mission/radar-orb";
import { StatusPill } from "@/components/client/mission/status-pill";
import { messagesRadarText, type MessagesRadarThread } from "./messages-radar-text";
import { relTime } from "@/components/client/overview/utils";
import { conversationSubtitle } from "@/lib/conversations/display";
import type { SurfaceStateContent } from "@/lib/empty-states/empty-state-catalogue";

/**
 * Messages in the Deep Search Radar look (report 18 Dec, item 26 and rollout
 * Weeks 2–3). Everything here is switch-aware so the route stays free of the
 * switch: with the workspace's new look off, each piece renders exactly what
 * the page rendered before (the `classic` node, or nothing).
 */

/**
 * The page container. With the new look on it uses the same centred,
 * padded column as the Overview and Account, so the icon and heading line up
 * with every other client page (they sat ~15px further left).
 */
export function MessagesFrame({ children }: { children: ReactNode }) {
  const v2 = useClientExperienceV2();
  return <MessagesFrameView v2={v2}>{children}</MessagesFrameView>;
}

export function MessagesFrameView({ v2, children }: { v2: boolean; children: ReactNode }) {
  return (
    // data-mc-surface: Wave 1 paint (mission-control.css). Inert unless the
    // workspace's new look wraps the page, so with it off nothing changes.
    <div
      className={
        v2 ? "mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8" : "space-y-5"
      }
      data-mc-surface="messages"
    >
      {children}
    </div>
  );
}

/** "2 threads, 1 waiting on you". Nothing with the new look off. */
export function MessagesRadarLine({ threads }: { threads: readonly MessagesRadarThread[] }) {
  const v2 = useClientExperienceV2();
  if (!v2) return null;
  const waiting = threads.some((t) => t.unread > 0);
  return (
    <RadarLineView testId="messages-radar-line" state={waiting ? "attention" : "idle"}>
      {messagesRadarText(threads)}
    </RadarLineView>
  );
}

export type MessageThreadItem = {
  id: string;
  scope: string;
  subject: string;
  context_label?: string | null;
  last_body?: string | null;
  last_sender_name?: string | null;
  last_message_at?: string | null;
  unread: number;
};

/** The thread list: Radar cards with the new look on, `classic` with it off. */
export function MessageThreadList({
  items,
  orgSearch,
  classic,
}: {
  items: readonly MessageThreadItem[];
  orgSearch?: string;
  classic: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return <RadarThreadCards items={items} orgSearch={orgSearch} />;
}

export function RadarThreadCards({
  items,
  orgSearch,
}: {
  items: readonly MessageThreadItem[];
  orgSearch?: string;
}) {
  return (
    <ul className="space-y-3" data-testid="radar-thread-cards">
      {items.map((c) => {
        const Icon = c.scope === "position" ? Briefcase : c.scope === "candidate" ? User : MessageSquare;
        const subtitle = conversationSubtitle(c.subject, c.context_label);
        const waiting = c.unread > 0;
        return (
          <li key={c.id}>
            <Link
              to="/client/conversations/$conversationId"
              params={{ conversationId: c.id }}
              search={orgSearch ? { org: orgSearch } : undefined}
              className={`mc-card mc-thread-card flex items-start gap-4 px-5 py-4${waiting ? " mc-card--needs-you" : ""}`}
              data-waiting={waiting ? "true" : undefined}
            >
              <span
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ background: "var(--mc-bg-deep)", color: "var(--mc-link)" }}
                aria-hidden
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[15px] font-semibold" style={{ color: "var(--mc-text)" }}>
                    {c.subject}
                  </span>
                  {waiting ? (
                    <StatusPill tone="green">
                      {c.unread === 1 ? "1 new" : `${c.unread} new`} · waiting on you
                    </StatusPill>
                  ) : null}
                </div>
                {subtitle ? (
                  <p className="mt-0.5 text-xs" style={{ color: "var(--mc-muted)" }}>
                    {subtitle}
                  </p>
                ) : null}
                <p className="mt-1.5 line-clamp-2 text-sm" style={{ color: "var(--mc-text-2)" }}>
                  {c.last_sender_name ? (
                    <span className="font-medium" style={{ color: "var(--mc-text)" }}>
                      {c.last_sender_name}:{" "}
                    </span>
                  ) : null}
                  {c.last_body ?? "No messages yet"}
                </p>
              </div>
              <span className="shrink-0 text-xs tabular-nums" style={{ color: "var(--mc-muted)" }}>
                {relTime(c.last_message_at)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The "no messages" state. With the new look on: one soft card with the small
 * orb, a plain sentence and the one next step, without the Status / Right now
 * boxes. With it off: `classic` (today's SurfaceState).
 */
export function MessagesEmpty({
  content,
  classic,
}: {
  content: SurfaceStateContent;
  classic: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return <RadarEmptyCard content={content} />;
}

export function RadarEmptyCard({ content }: { content: SurfaceStateContent }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mc-card mc-card--hero mx-auto flex w-full max-w-xl flex-col items-center px-6 py-8 text-center"
      data-testid="radar-empty"
      data-radar-empty={content.id}
    >
      <RadarOrb size="M" state="idle" />
      <h2 className="mt-4 text-lg font-semibold" style={{ color: "var(--mc-text)" }}>
        {content.title}
      </h2>
      <p className="mt-1 max-w-md text-sm" style={{ color: "var(--mc-text-2)" }}>
        {content.why} {content.populates}
      </p>
      {content.action?.to ? (
        <Link
          to={content.action.to}
          search={content.action.search as never}
          className="mc-btn mc-btn--primary mt-5"
        >
          {content.action.label}
        </Link>
      ) : null}
    </div>
  );
}
