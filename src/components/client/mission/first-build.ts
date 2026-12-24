/**
 * Round 3 · the Overview "builds itself" on first load (John, 18 Dec: "make
 * it look like it's building the dashboard"). Pure pieces, tested in node:
 *
 *  - firstBuildMode: animate only the first build of a session, and only
 *    when the data was not already cached; reduced motion never animates.
 *  - stagedReveal: sections appear in a fixed order (hero → waiting strip →
 *    roles → activity), each as soon as its own data is in AND the one
 *    before it has had a short beat on screen.
 *  - buildChecklist: the "Building your dashboard · Roles ✓ · …" line, each
 *    tick read from the real state of the query that section needs.
 *  - overview shape: how many rows the Overview had last time on this
 *    device, so the skeleton reserves the right space (no layout jump).
 *
 * Nothing here counts anything or invents a number.
 */

export type BuildMode = "animate" | "instant";

export function firstBuildMode(input: {
  /** The page's data was already in the cache when it mounted. */
  hadDataAtMount: boolean;
  /** This browser session already watched the Overview build once. */
  builtThisSession: boolean;
  reducedMotion: boolean;
}): BuildMode {
  if (input.hadDataAtMount || input.builtThisSession || input.reducedMotion) return "instant";
  return "animate";
}

/** The beat between one section appearing and the next. */
export const BUILD_GAP_MS = 140;
/** Inside a section: the beat between items (chips, role cards). */
export const BUILD_STAGGER_MS = 80;
/** The longest a section waits for its slower extra (names, reply numbers). */
export const BUILD_EXTRA_WAIT_MS = 1500;

/**
 * When each section appeared (ms timestamps, null = not yet). Monotonic: a
 * section that appeared never hides again. Instant mode shows each section
 * the moment it is ready, in any order.
 */
export function stagedReveal(
  ready: readonly boolean[],
  shownAt: readonly (number | null)[],
  now: number,
  mode: BuildMode,
  gapMs: number = BUILD_GAP_MS,
): (number | null)[] {
  const next = ready.map((_, i) => shownAt[i] ?? null);
  for (let i = 0; i < ready.length; i++) {
    if (next[i] !== null) continue;
    if (mode === "instant") {
      if (ready[i]) next[i] = now;
      continue;
    }
    if (!ready[i]) break;
    const prev = i === 0 ? null : next[i - 1];
    if (i === 0 || (prev !== null && now - prev >= gapMs)) next[i] = now;
    // Strict order: nothing after a section that is still hidden.
    break;
  }
  return next;
}

/** Milliseconds until stagedReveal can show the next section, or null if nothing is waiting on time. */
export function msUntilNextReveal(
  ready: readonly boolean[],
  shownAt: readonly (number | null)[],
  now: number,
  gapMs: number = BUILD_GAP_MS,
): number | null {
  const i = shownAt.findIndex((t) => t === null);
  if (i <= 0 || !ready[i]) return null;
  const prev = shownAt[i - 1];
  if (prev === null) return null;
  return Math.max(0, prev + gapMs - now);
}

export type PartState = "loading" | "done" | "failed";

/** A react-query result's state, read the way the checklist needs it. */
export function queryPart(q: { status: "pending" | "success" | "error"; data?: unknown }): PartState {
  if (q.data !== undefined || q.status === "success") return "done";
  if (q.status === "error") return "failed";
  return "loading";
}

/** Several queries one section needs: loading until all have settled. */
export function combineParts(...parts: PartState[]): PartState {
  if (parts.some((p) => p === "loading")) return "loading";
  if (parts.some((p) => p === "failed")) return "failed";
  return "done";
}

export type ChecklistItem = { label: string; state: PartState };

export const BUILDING_LINE = "Building your dashboard";

const MARK: Record<PartState, string> = { done: "✓", loading: "…", failed: "–" };

export function buildChecklist(items: readonly ChecklistItem[]): {
  /** Something is still loading: show the checklist instead of the Radar line. */
  building: boolean;
  /** "Roles ✓ · Candidates … · Activity …" */
  ticks: string;
  /** "Building your dashboard · Roles ✓ · Candidates … · Activity …" */
  text: string;
} {
  const ticks = items.map((it) => `${it.label} ${MARK[it.state]}`).join(" · ");
  return {
    building: items.some((it) => it.state === "loading"),
    ticks,
    text: `${BUILDING_LINE} · ${ticks}`,
  };
}

export type OverviewShape = { strip: boolean; roles: number; activity: number };

export const DEFAULT_OVERVIEW_SHAPE: OverviewShape = { strip: true, roles: 3, activity: 5 };

export function overviewShapeKey(orgId: string): string {
  return `tf-mc-overview-shape:${orgId}`;
}

/** Reads a stored shape; anything odd falls back to the default. */
export function parseOverviewShape(raw: string | null | undefined): OverviewShape {
  if (!raw) return DEFAULT_OVERVIEW_SHAPE;
  try {
    const v = JSON.parse(raw) as Partial<OverviewShape>;
    const clamp = (n: unknown, max: number, d: number) =>
      typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : d;
    return {
      strip: typeof v.strip === "boolean" ? v.strip : DEFAULT_OVERVIEW_SHAPE.strip,
      roles: clamp(v.roles, 6, DEFAULT_OVERVIEW_SHAPE.roles),
      activity: clamp(v.activity, 5, DEFAULT_OVERVIEW_SHAPE.activity),
    };
  } catch {
    return DEFAULT_OVERVIEW_SHAPE;
  }
}

/** Count-up easing: fast start, soft landing. Returns the whole number to show at `t` (0..1). */
export function countUpValue(target: number, t: number): number {
  if (!Number.isFinite(target)) return target;
  const k = Math.max(0, Math.min(1, t));
  const eased = 1 - Math.pow(1 - k, 3);
  return Math.round(target * eased);
}

/** Database statuses whose role gets a card on the Overview: live roles, then drafts and roles under review. */
export const OVERVIEW_CARD_STATUSES: readonly string[] = [
  "approved",
  "active",
  "draft",
  "submitted",
  "under_review",
  "needs_clarification",
];

/**
 * Wave 5 (CLS): how many role cards the Overview will show, read from the
 * Roles list when it is already in (the sidebar reads it on every client
 * page). Used only to size the skeleton before the Overview's own answer
 * lands, so a two-role workspace no longer sees three placeholder columns
 * jump to two. null when the list is not in: fall back to the stored shape.
 * This counts nothing new: it is the length of a list the page already has.
 */
export function expectedRoleCards(
  positions: ReadonlyArray<{ status?: unknown }> | null | undefined,
  max = 6,
): number | null {
  if (!Array.isArray(positions)) return null;
  const n = positions.filter((p) => OVERVIEW_CARD_STATUSES.includes(String(p?.status ?? ""))).length;
  return Math.min(max, n);
}

/**
 * The skeleton's shape before the Overview's answer is in: the stored shape
 * from the last visit on this device, with the role count taken from the
 * Roles list when no shape was stored (a first visit) and the list is in.
 */
export function skeletonShape(stored: OverviewShape | null, rolesFromList: number | null): OverviewShape {
  if (stored) return stored;
  if (rolesFromList === null) return DEFAULT_OVERVIEW_SHAPE;
  return { ...DEFAULT_OVERVIEW_SHAPE, roles: rolesFromList };
}

/**
 * Wave 5 verify (CLS): the role skeleton keeps the column count it was first
 * drawn with. When the Roles list lands while the skeleton is on screen (a
 * first visit draws the default three, the list then says two), switching
 * the placeholders to two columns widened the cards in place: a layout
 * shift. Kept columns, the extra placeholder simply goes; the real cards
 * replace the skeleton as new elements, which never counts as a shift.
 *
 * `latched` is the count kept so far (null: none yet); `showing` is whether
 * the skeleton is on screen. Returns the count to keep next.
 */
export function latchSkeletonCount(latched: number | null, expected: number, showing: boolean): number | null {
  if (!showing) return null;
  if (latched !== null) return latched;
  return expected > 0 ? expected : null;
}
