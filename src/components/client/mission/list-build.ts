/**
 * Wave 5 · Roles and Candidates "build themselves" on the first load of a
 * session, like the Overview (first-build.ts): the page header is there at
 * once, then the rows rise in with a short stagger. Pure pieces, tested in
 * node.
 *
 *  - listBuildMode: animate only the first load of this page in this browser
 *    session, only when its data was NOT already cached (warm cache from the
 *    last visit or another screen shows instantly), and never with reduced
 *    motion.
 *  - listStaggerDelay: 40ms between rows for the first 8, then every other
 *    row at once (a long list never takes long to appear).
 *
 * Motion is transform/opacity only (mission-control.css, .mc-list-in).
 */
import type { BuildMode } from "./first-build";

/** One row's rise: the panel duration from the house motion scale. */
export const LIST_BUILD_MS = 240;
/** The beat between one row and the next. */
export const LIST_STAGGER_MS = 40;
/** Rows staggered one by one; the rest appear together with the last of these. */
export const LIST_STAGGER_MAX = 8;
/** The house ease. */
export const LIST_BUILD_EASE = "cubic-bezier(.2,.8,.2,1)";
/** Skeleton rows shown while the first answer loads. */
export const LIST_SKELETON_ROWS = 5;

export type ListBuildPage = "roles" | "candidates";

export function listBuildMode(input: {
  /** The page's rows were already in the cache when it started loading. */
  warmAtStart: boolean;
  /** This browser session already showed this page's rows once. */
  builtThisSession: boolean;
  reducedMotion: boolean;
}): BuildMode {
  if (input.warmAtStart || input.builtThisSession || input.reducedMotion) return "instant";
  return "animate";
}

/** Delay (ms) before row `index` starts to rise. */
export function listStaggerDelay(
  index: number,
  step: number = LIST_STAGGER_MS,
  max: number = LIST_STAGGER_MAX,
): number {
  const i = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  return Math.min(i, max) * step;
}

/** How long the whole build of `count` rows takes, from the first row's start to the last row's end. */
export function listBuildTotalMs(count: number): number {
  if (!(count > 0)) return 0;
  return listStaggerDelay(count - 1) + LIST_BUILD_MS;
}

/** sessionStorage key: this page already built once in this tab. */
export function listBuildSessionKey(page: ListBuildPage): string {
  return `tf-mc-list-built:${page}`;
}
