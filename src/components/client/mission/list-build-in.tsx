import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { cachedAllCandidates } from "@/lib/client/shared-query-cache";
import { prefersReducedMotion, useCountUp } from "./build-in";
import {
  LIST_SKELETON_ROWS,
  listBuildMode,
  listBuildSessionKey,
  listBuildTotalMs,
  listStaggerDelay,
  type ListBuildPage,
} from "./list-build";

/**
 * Wave 5 · Roles and Candidates build themselves on the first load of a
 * session (see list-build.ts). Hooks, row props and exact-height skeleton
 * rows. The switch-aware route pending lives in list-route-pending.tsx, so
 * the row components never import the switch's server read.
 */

const builtInMemory = new Set<ListBuildPage>();

function readListBuilt(page: ListBuildPage): boolean {
  if (builtInMemory.has(page)) return true;
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(listBuildSessionKey(page)) === "1";
  } catch {
    return false;
  }
}

function markListBuilt(page: ListBuildPage): void {
  builtInMemory.add(page);
  try {
    window.sessionStorage.setItem(listBuildSessionKey(page), "1");
  } catch {
    /* private mode: the in-memory flag is enough for this tab */
  }
}

/**
 * Whether this page's rows rise in now. Decided once, at mount (warm data,
 * a build already shown this session or reduced motion: never). Once the
 * rows have shown (`shown`, the first answer is in), the page is marked as
 * built for the session and, after the build has played, this turns false so
 * a later filter or page change never replays it.
 */
export function useListBuild(page: ListBuildPage, warmAtStart: boolean, shown: boolean, count: number): boolean {
  const [live, setLive] = useState(
    () =>
      listBuildMode({
        warmAtStart,
        builtThisSession: readListBuilt(page),
        reducedMotion: prefersReducedMotion(),
      }) === "animate",
  );
  const countRef = useRef(count);
  countRef.current = count;
  useEffect(() => {
    if (!shown) return;
    markListBuilt(page);
    if (!live) return;
    const id = setTimeout(() => setLive(false), listBuildTotalMs(countRef.current) + 60);
    return () => clearTimeout(id);
  }, [shown, live, page]);
  return live;
}

/** Class and delay for row `index` of a building list (nothing when not animating). */
export function listRowBuildProps(animate: boolean, index: number): { className?: string; style?: CSSProperties } {
  if (!animate) return {};
  return {
    className: "mc-list-in",
    style: { ["--mc-list-delay" as string]: `${listStaggerDelay(index)}ms` } as CSSProperties,
  };
}

/** A real number counted up from 0 once, when `animate`; mount it only when the number is known. */
export function CountUp(props: { value: number; animate: boolean; children?: (n: number) => ReactNode }) {
  const n = useCountUp(props.value, props.animate);
  return <>{props.children ? props.children(n) : n}</>;
}

// ── Warm cache: was the answer already here? ────────────────────────────────

/** Roles: any workspace's full roles list (["client-positions", orgId, "all"]) is cached. */
export function rolesListCached(qc: QueryClient): boolean {
  return qc
    .getQueryCache()
    .findAll({ queryKey: ["client-positions"] })
    .some((q) => q.queryKey[2] === "all" && q.state.data !== undefined);
}

/**
 * Candidates: the list for `key` is cached, or (with no role and no fit band
 * chosen) the Overview's read of every candidate, which the page opens with.
 */
export function candidatesListCached(qc: QueryClient, key: QueryKey, orgId: string, sharesAll: boolean): boolean {
  if (qc.getQueryData(key) !== undefined) return true;
  return sharesAll && cachedAllCandidates(qc, orgId) !== undefined;
}

// ── Skeleton rows: the real row classes, so the swap moves nothing ──────────

function Bar(props: { w: string }) {
  return (
    <>
      <span aria-hidden="true" className="taas-shimmer mc-skel-text" style={{ width: props.w }} />
      {"\u200b"}
    </>
  );
}

const TITLE_W = ["58%", "44%", "66%", "52%", "38%"];
const META_W = ["34%", "28%", "40%", "31%", "25%"];

/** Roles rows while the first answer loads: same row box, line boxes and action slot as a real row. */
export function MissionRolesListSkeleton({ rows = LIST_SKELETON_ROWS }: { rows?: number }) {
  return (
    <ul className="mc-role-rows" aria-hidden="true" data-mc-role-rows-skeleton="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="mc-role-row" data-role-row-skeleton="true">
          <span className="mc-role-row__dot" aria-hidden="true" />
          <div className="mc-role-row__main">
            <span className="mc-role-row__title">
              <Bar w={TITLE_W[i % TITLE_W.length]} />
            </span>
            <span className="mc-role-row__meta">
              <Bar w={META_W[i % META_W.length]} />
            </span>
          </div>
          <span className="mc-role-row__bar">
            <span className="mc-role-row__segs">
              {[0, 1, 2, 3, 4].map((s) => (
                <span key={s} className="mc-role-row__seg" />
              ))}
            </span>
            <span className="mc-role-row__stage">{"\u200b"}</span>
          </span>
          <div className="mc-role-row__hover" />
          <div className="mc-role-row__slot">
            <span className="mc-btn mc-btn--sm taas-shimmer mc-skel-btn" style={{ width: "7rem" }} />
            <span className="mc-icon-btn" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Candidate rows while the first answer loads: tick, ring, name, line, why-fit line, stage, action. */
export function MissionCandidateRowsSkeleton({ rows = LIST_SKELETON_ROWS }: { rows?: number }) {
  return (
    <ul className="mc-cand-rows mb-16" aria-hidden="true" data-mc-candidate-rows-skeleton="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="mc-cand-row" data-candidate-row-skeleton="true">
          <span className="mc-cand-row__tick inline-flex">
            <span className="h-5 w-5 shrink-0 rounded taas-shimmer" />
          </span>
          <span className="mc-score-ring taas-shimmer" style={{ width: 44, height: 44, borderRadius: 999 }} />
          <div className="mc-cand-row__main">
            <span className="mc-cand-row__name">
              <Bar w={["9rem", "11rem", "8rem", "10rem", "7.5rem"][i % 5]} />
            </span>
            <span className="mc-cand-row__sub">
              <Bar w={TITLE_W[i % TITLE_W.length]} />
            </span>
            {/* Two lines: a real why-fit line is a quote of up to 140
                characters, clamped at two lines (wave 5 QA: one skeleton
                line left the real rows 20px taller than their skeletons). */}
            <span className="mc-cand-row__why">
              <Bar w={["92%", "88%", "95%", "90%", "86%"][i % 5]} />
              <br />
              <Bar w={["42%", "30%", "48%", "36%", "40%"][i % 5]} />
            </span>
          </div>
          <span className="mc-cand-row__stage">
            <Bar w="5rem" />
          </span>
          <div className="mc-cand-row__action">
            <span className="mc-btn mc-btn--sm taas-shimmer mc-skel-btn" style={{ width: "6.5rem" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
