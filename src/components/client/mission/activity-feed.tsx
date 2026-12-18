import { formatDate, formatRelative } from "@/lib/format/datetime";
import { buildInProps } from "./build-in";

/**
 * One line of real, recorded activity. Every item must come from a stored
 * event; the feed never invents or animates activity it cannot show a record for.
 */
export interface ActivityItem {
  id: string;
  /** ISO timestamp of the recorded event. */
  at: string;
  text: string;
  /** Usually the role title. */
  context?: string | null;
}

export function ActivityFeed(props: {
  items: ActivityItem[];
  max?: number;
  title?: string;
  /** Older history shown because nothing happened recently: label each line with its date. */
  dated?: boolean;
  /**
   * Round 3 · build-in: still loading, hold this many rows at their final
   * height (shimmer bars, no claims).
   */
  loadingRows?: number;
  /** First build of the session: lines arrive one by one. */
  animate?: boolean;
}) {
  const items = props.items.slice(0, props.max ?? 5);
  const loadingRows = props.loadingRows ?? 0;
  return (
    <section className="mc-card p-4 sm:p-5" aria-label={props.title ?? "What Deep Search Radar is doing right now"}>
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: "var(--mc-green)" }} />
        {props.title ?? "What Deep Search Radar is doing right now"}
      </h2>
      {loadingRows > 0 ? (
        <ul className="mt-3 divide-y" style={{ borderColor: "var(--mc-border)" }} aria-hidden="true">
          {Array.from({ length: loadingRows }, (_, i) => (
            <li key={i} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-3 py-2 text-sm sm:grid-cols-[7rem_1fr_auto]">
              <span className="text-xs">
                <span className="taas-shimmer mc-skel-text" style={{ width: "4.5rem" }} />
                {"\u200b"}
              </span>
              <span className="min-w-0">
                <span className="taas-shimmer mc-skel-text" style={{ width: `${[78, 64, 71, 58, 68][i % 5]}%` }} />
                {"\u200b"}
              </span>
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm" style={{ color: "var(--mc-muted)" }}>
          Nothing new yet. Activity appears here as it is recorded.
        </p>
      ) : (
        <ul className="mt-3 divide-y" style={{ borderColor: "var(--mc-border)" }}>
          {items.map((it, i) => (
            <li
              key={it.id}
              className={[
                "grid grid-cols-[6.5rem_1fr] items-baseline gap-3 py-2 text-sm sm:grid-cols-[7rem_1fr_auto]",
                buildInProps(!!props.animate, i).className,
              ]
                .filter(Boolean)
                .join(" ")}
              style={buildInProps(!!props.animate, i).style}
            >
              <time dateTime={it.at} className="text-xs" style={{ color: "var(--mc-muted)" }}>
                {props.dated ? formatDate(it.at) : formatRelative(it.at)}
              </time>
              <span className="min-w-0" style={{ color: "var(--mc-text-2)" }}>{it.text}</span>
              {it.context ? (
                <span className="col-start-2 truncate text-xs sm:col-start-auto" style={{ color: "var(--mc-muted)" }}>
                  {it.context}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
