import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { formatRelative } from "@/lib/format/datetime";
import { buildInProps } from "./build-in";
import {
  AWAY_MAX_LINES,
  awayBaselineKey,
  awayDismissedKey,
  awayHeadline,
  awayMoreLabel,
  lastVisitKey,
  nothingNewLine,
  readStamp,
  resolveSince,
  writeStamp,
  type AwayModel,
} from "./while-away";

function safeStore(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * The previous visit for "While you were away" (rules in while-away.ts).
 * `resolved` turns true once the stored times have been read, so the staged
 * reveal never shows the card and then takes it away.
 */
export function useWhileAway(input: {
  userId: string | null;
  orgId: string | null | undefined;
  /** The Overview's older per-workspace last visit (useOverviewData().lastSeen). */
  legacyLastSeen: number | null;
}): { resolved: boolean; since: number | null; dismissedAt: number | null; dismiss: () => void } {
  const { userId, orgId, legacyLastSeen } = input;
  const [stored, setStored] = useState<{
    key: string;
    session: number | null;
    last: number | null;
    dismissed: number | null;
  } | null>(null);
  const scope = userId && orgId ? `${userId}:${orgId}` : null;

  useEffect(() => {
    if (!userId || !orgId) return;
    setStored({
      key: `${userId}:${orgId}`,
      session: readStamp(safeStore("session"), awayBaselineKey(userId, orgId)),
      last: readStamp(safeStore("local"), lastVisitKey(userId, orgId)),
      dismissed: readStamp(safeStore("local"), awayDismissedKey(userId, orgId)),
    });
  }, [userId, orgId]);

  const current = stored && stored.key === scope ? stored : null;
  const since = current
    ? resolveSince({
        sessionBaseline: current.session,
        lastVisit: current.last,
        legacyOrgLastSeen: legacyLastSeen,
        now: Date.now(),
      })
    : null;

  // Freeze the baseline for this browser session, so opening a candidate and
  // coming back keeps the same list.
  useEffect(() => {
    if (!userId || !orgId || !current || current.session != null || since == null) return;
    writeStamp(safeStore("session"), awayBaselineKey(userId, orgId), since);
  }, [userId, orgId, current, since]);

  // The visit is recorded when the user leaves the Overview or the tab.
  useEffect(() => {
    if (!userId || !orgId) return;
    const key = lastVisitKey(userId, orgId);
    const write = () => writeStamp(safeStore("local"), key, Date.now());
    const onVisibility = () => {
      if (document.visibilityState === "hidden") write();
    };
    window.addEventListener("pagehide", write);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", write);
      document.removeEventListener("visibilitychange", onVisibility);
      write();
    };
  }, [userId, orgId]);

  const dismiss = useCallback(() => {
    if (!userId || !orgId) return;
    const now = Date.now();
    writeStamp(safeStore("local"), awayDismissedKey(userId, orgId), now);
    setStored((s) => (s ? { ...s, dismissed: now } : s));
  }, [userId, orgId]);

  return { resolved: current !== null, since, dismissedAt: current?.dismissed ?? null, dismiss };
}

/**
 * Round 3 design system: elevation 1 card (mc-card), radius 12, one micro
 * eyebrow, no orb (the briefing card above holds the page's one orb).
 */
export function WhileAwayCard(props: {
  model: AwayModel;
  onDismiss: () => void;
  animate?: boolean;
  /** Link to the scoring reveal for the new candidates. */
  revealSince?: number | null;
}) {
  const { model } = props;
  const [showAll, setShowAll] = useState(false);
  if (model.state === "hidden") return null;
  const ago = formatRelative(model.since);
  const build = buildInProps(!!props.animate, 0);
  const cls = (base: string) => [base, build.className].filter(Boolean).join(" ");

  if (model.state === "nothing-new") {
    return (
      <section
        className={cls("mc-card flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3")}
        style={build.style}
        aria-label="While you were away"
        data-while-away="nothing-new"
      >
        <p className="min-w-0 text-sm" style={{ color: "var(--mc-text-2)" }}>
          {nothingNewLine(ago)}
        </p>
        <button type="button" className="mc-btn mc-btn--secondary" onClick={props.onDismiss}>
          Got it
        </button>
      </section>
    );
  }

  const lines = showAll ? model.lines : model.lines.slice(0, AWAY_MAX_LINES);
  const more = model.lines.length > AWAY_MAX_LINES;
  return (
    <section
      className={cls("mc-card p-4 sm:p-5")}
      style={build.style}
      aria-labelledby="while-away-heading"
      data-while-away="changes"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p id="while-away-heading" className="mc-eyebrow">
            While you were away
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
            {awayHeadline(ago)}
          </p>
        </div>
        <button type="button" className="mc-btn mc-btn--secondary shrink-0" onClick={props.onDismiss}>
          Got it
        </button>
      </div>
      <ul className="mt-3 divide-y" style={{ borderColor: "var(--mc-border)" }}>
        {lines.map((l, i) => {
          const p = buildInProps(!!props.animate, i + 1);
          return (
            <li key={l.id} className={p.className} style={p.style} data-away-kind={l.kind}>
              <Link
                to={l.link.to as never}
                params={l.link.params as never}
                className="mc-away-line flex min-h-11 items-center gap-3 py-2 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="mc-away-line__text block truncate">
                    {l.text}
                  </span>
                  {l.context ? (
                    <span className="block truncate text-[13px]" style={{ color: "var(--mc-muted)" }}>
                      {l.context}
                    </span>
                  ) : null}
                </span>
                {l.score != null ? (
                  <span className="mc-pill shrink-0 px-2 py-0.5 text-[13px] font-semibold tabular-nums" aria-label={`Score ${l.score}`}>
                    {l.unicorn ? <span aria-hidden="true">🦄 </span> : null}
                    {l.score}
                  </span>
                ) : null}
                {l.at ? (
                  <time
                    dateTime={l.at}
                    className="hidden shrink-0 text-[13px] sm:inline"
                    style={{ color: "var(--mc-muted)" }}
                  >
                    {formatRelative(l.at)}
                  </time>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {more || (model.newCandidates > 0 && props.revealSince) ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          {more ? (
            <button
              type="button"
              className="min-h-11 font-semibold"
              style={{ color: "var(--mc-link)" }}
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
            >
              {awayMoreLabel(model.lines.length, showAll)}
            </button>
          ) : (
            <span />
          )}
          {model.newCandidates > 0 && props.revealSince ? (
            <Link
              to="/client/candidates/reveal"
              search={{ since: props.revealSince } as never}
              className="inline-flex min-h-11 items-center font-semibold"
              style={{ color: "var(--mc-link)" }}
            >
              Watch the new {model.newCandidates === 1 ? "candidate" : "candidates"} arrive
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
