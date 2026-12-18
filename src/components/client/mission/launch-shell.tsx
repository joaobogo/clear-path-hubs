import { useEffect, useRef, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LAUNCH_EYEBROW,
  REVIEW_EYEBROW,
  UNDER_REVIEW_HEADLINE,
  UNDER_REVIEW_SUB,
  launchTimingLines,
  type LaunchNode,
} from "@/lib/client/launch-sequence";
import { CHANNEL_STATE_LABEL } from "@/lib/role-launch";
import { FIRST_SHORTLIST_BUSINESS_DAYS } from "@/config/offer-facts";
import type { LaunchSeed } from "@/lib/client/launch-seed";
import { LaunchHeader } from "./launch-sequence";
import { LaunchOrbit } from "./launch-orbit";
import { Card } from "./card";

/**
 * The launch page before the role's own read lands (QA 18 Dec round 3:
 * Deploy → Launch content took 7.2 s). Same layout as the loaded page, so
 * nothing moves when it arrives: the header straight away (from what the
 * editor already knew at Deploy), the orb with the plan's channels, the
 * mission log's place, the refinement card and the blueprint's place.
 */
export function LaunchShell(props: { seed: LaunchSeed | null; companyName?: string | null }) {
  const seed = props.seed;
  const received = seed?.justSent === true;
  const roleLine = [seed?.title, seed?.companyName ?? props.companyName].filter(Boolean).join(" · ");
  const nodes: LaunchNode[] = (seed?.planChannels ?? []).map((label) => ({
    key: `plan:${label.toLowerCase()}`,
    label,
    state: "planned",
    stateLabel: CHANNEL_STATE_LABEL.planned,
    evidence: "In your sourcing plan.",
    beam: null,
    countLine: null,
  }));
  const timing = received
    ? launchTimingLines({
        model: { phase: "running", eyebrow: REVIEW_EYEBROW },
        briefApproved: false,
        shortlistBusinessDays: FIRST_SHORTLIST_BUSINESS_DAYS,
      })
    : null;
  return (
    <div
      className="mx-auto w-full max-w-[880px] space-y-6 px-4 py-6 sm:px-6 sm:py-8"
      data-testid="launch-shell"
      aria-busy="true"
    >
      <section className="mc-launch2" aria-labelledby="launch-title">
        <LaunchHeader
          eyebrow={received ? REVIEW_EYEBROW : LAUNCH_EYEBROW}
          headline={received ? UNDER_REVIEW_HEADLINE : seed?.title || "Opening your role…"}
          sub={received ? UNDER_REVIEW_SUB : null}
          roleLine={received ? roleLine || null : null}
        />
        <LaunchOrbit nodes={nodes} orb="working" phase="running" />
        <div className="mc-launch2__grid">
          <section className="mc-card mc-launch2__log p-4" aria-label="Mission log">
            <h2 className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
              Mission log
            </h2>
            <div className="mt-3 space-y-2.5" aria-hidden="true">
              {[72, 88, 64].map((w) => (
                <Skeleton key={w} className="h-3.5" style={{ width: `${w}%` }} />
              ))}
            </div>
          </section>
          <div className="mc-launch2__aside">
            {timing ? (
              <Card className="h-full p-4" aria-label="What happens next">
                <p className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
                  {timing[0]}
                </p>
                {timing.slice(1).map((line) => (
                  <p key={line} className="mt-1 text-sm" style={{ color: "var(--mc-text-2)" }}>
                    {line}
                  </p>
                ))}
              </Card>
            ) : (
              <Skeleton className="h-full min-h-24 w-full rounded-xl" />
            )}
          </div>
        </div>
      </section>
      <BlueprintPlaceholder />
    </div>
  );
}

/** The blueprint's place while it is drafted: fixed height, one honest line. */
export function BlueprintPlaceholder() {
  return (
    <div className="mc-card mc-launch2__bp-placeholder" role="status" data-testid="blueprint-placeholder">
      <p className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
        Drafting your blueprint · about a minute
      </p>
      <div className="mt-4 space-y-3" aria-hidden="true">
        {[40, 92, 84, 60, 88, 72].map((w, i) => (
          <Skeleton key={i} className="h-3.5" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

/**
 * Where the blueprint lands on the launch page (spec 1). While it is drafted:
 * the fixed-height placeholder. Once ready: the blueprint fades in (200ms)
 * folded to the same height, with one button to read the rest, so the page
 * keeps a sane height (it grew 1081 → 3353px). Anything else (a failure, a
 * role built from entered details): the panel as it is.
 */
export function LaunchBlueprintZone(props: { drafting: boolean; ready: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(true);
  const inner = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = inner.current;
    if (!props.ready || !el || typeof ResizeObserver === "undefined") return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.ready, open]);

  if (props.drafting) {
    return (
      <>
        <BlueprintPlaceholder />
        {/* Still mounted: it starts and watches the analysis (renders nothing). */}
        {props.children}
      </>
    );
  }
  if (!props.ready) return <>{props.children}</>;
  return (
    <div className="mc-launch2__bp" data-open={open ? "true" : "false"} data-testid="launch-blueprint">
      <div ref={inner} className="mc-launch2__bp-body">
        {props.children}
      </div>
      {overflows || open ? (
        <div className="mc-launch2__bp-more">
          <button
            type="button"
            className="mc-btn mc-btn--secondary"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Show less" : "Show the full blueprint"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
