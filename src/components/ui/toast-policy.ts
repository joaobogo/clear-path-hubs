import { useEffect, useLayoutEffect, useState } from "react";
import { toast, useSonner } from "sonner";

/**
 * One toast system (QA 18 Dec round 3, spec 2), for every toast the app
 * shows, whichever screen calls `toast` from "sonner":
 *
 *  - One toast at a time: a new toast replaces the one on screen (the old one
 *    fades out as the new one fades in).
 *  - A toast with an action stays 6 s (the toaster's default otherwise).
 *  - It never covers a button: when a toast is on screen the toaster measures
 *    the visible buttons and sticky bars in its zone at the bottom of the
 *    screen and lifts itself 16px above the highest one. Sticky bars are
 *    marked [data-sticky-bar] (the role editor's footer; [data-sticky-actionbar]
 *    is accepted too) or
 *    [data-phone-action-bar] (the phone's "+ New role" bar).
 *
 * The maths is pure (toastLift); the hook only reads the page.
 */

export const TOAST_ACTION_MS = 6000;
/** Gap between a toast and the button or bar it lifts above. */
export const TOAST_GAP_PX = 16;
/** What a toast lifts above. */
export const TOAST_OBSTACLE_SELECTOR =
  'button, [role="button"], a.mc-btn, input[type="submit"], [data-sticky-bar], [data-sticky-actionbar], [data-phone-action-bar]';
export const TOAST_BAR_SELECTOR = "[data-sticky-bar], [data-sticky-actionbar], [data-phone-action-bar]";

export type Box = { top: number; bottom: number; left: number; right: number };

/**
 * The toast's bottom offset (px from the bottom of the viewport) so the zone
 * it occupies overlaps none of `obstacles`. Starts at `base`; each obstacle
 * the zone touches lifts it to `gap` above that obstacle's top, repeated
 * until nothing is touched (or `maxLift` is reached). Bars count wherever
 * they are across the width. Pure.
 */
export function toastLift(input: {
  viewport: { width: number; height: number };
  base: number;
  /** The toast's horizontal band. */
  zone: { left: number; right: number };
  toastHeight: number;
  obstacles: readonly Box[];
  bars?: readonly Box[];
  gap?: number;
  /** Highest the toast may go, as px from the bottom (default 45% of the viewport). */
  maxLift?: number;
}): number {
  const vh = input.viewport.height;
  const gap = input.gap ?? TOAST_GAP_PX;
  const max = input.maxLift ?? Math.round(vh * 0.45);
  const onScreen = (b: Box) => b.bottom > 0 && b.top < vh && b.right > b.left && b.bottom > b.top;
  let bottom = input.base;
  // Sticky bars along the bottom: always above them.
  for (const bar of (input.bars ?? []).filter(onScreen)) {
    if (bar.top > vh * 0.5) bottom = Math.max(bottom, vh - bar.top + gap);
  }
  const boxes = input.obstacles.filter(onScreen);
  for (let pass = 0; pass < 8; pass++) {
    const zoneTop = vh - bottom - input.toastHeight - gap;
    const zoneBottom = vh - bottom + gap;
    let next = bottom;
    for (const b of boxes) {
      const overlapsX = b.right > input.zone.left && b.left < input.zone.right;
      const overlapsY = b.bottom > zoneTop && b.top < zoneBottom;
      if (overlapsX && overlapsY) next = Math.max(next, vh - b.top + gap);
    }
    if (next === bottom) break;
    bottom = next;
    if (bottom >= max) return max;
  }
  return Math.min(bottom, max);
}

/** The horizontal band a toast takes for a toaster position. Pure. */
export function toastZone(
  position: string | undefined,
  viewportWidth: number,
  toastWidth: number,
  sideOffset = 24,
): { left: number; right: number } {
  const w = Math.min(toastWidth, viewportWidth - 32);
  if (viewportWidth <= 600) return { left: 16, right: viewportWidth - 16 };
  if (position?.endsWith("right")) return { left: viewportWidth - sideOffset - w, right: viewportWidth - sideOffset };
  if (position?.endsWith("left")) return { left: sideOffset, right: sideOffset + w };
  return { left: (viewportWidth - w) / 2, right: (viewportWidth + w) / 2 };
}

/** Ids of every toast but the newest, which stays (one at a time). Pure. */
export function toastsToReplace(active: ReadonlyArray<{ id: string | number }>): Array<string | number> {
  // useSonner lists the newest first.
  return active.slice(1).map((t) => t.id);
}

/** A toast with an action and no duration of its own gets 6 s. Pure. */
export function wantsActionDuration(t: { action?: unknown; duration?: number; type?: string }): boolean {
  return t.action != null && t.duration == null && t.type !== "loading";
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
}

/**
 * Runs the rules above for the app's one toaster. Returns the bottom offset
 * to use while a toast is on screen (null: none on screen, keep the default).
 */
export function useToastPolicy(opts: {
  position?: string;
  base: number;
  mobileBase: number;
  toastWidth: number;
  toastHeight: number;
}): number | null {
  const { toasts } = useSonner();
  const [lift, setLift] = useState<number | null>(null);
  const ids = toasts.map((t) => t.id).join("|");

  // One at a time, and 6 s for a toast with an action.
  useEffect(() => {
    for (const id of toastsToReplace(toasts)) toast.dismiss(id);
    const newest = toasts[0] as (typeof toasts)[number] | undefined;
    if (newest && wantsActionDuration(newest as never)) {
      // Same id: sonner updates the toast in place (and restarts its timer).
      toast.message(newest.title as never, { id: newest.id, duration: TOAST_ACTION_MS });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  // Never over a button: measure while a toast is on screen.
  useIsoLayoutEffect(() => {
    if (typeof window === "undefined" || toasts.length === 0) {
      setLift(null);
      return;
    }
    if (opts.position?.startsWith("top")) return;
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw <= 600;
      const all = Array.from(document.querySelectorAll(TOAST_OBSTACLE_SELECTOR)).filter(
        (el) => !el.closest("[data-sonner-toaster]") && !el.closest(TOAST_BAR_SELECTOR),
      );
      const bars = Array.from(document.querySelectorAll(TOAST_BAR_SELECTOR)).map(boxOf);
      const obstacles = all
        .map(boxOf)
        .filter((b) => b.bottom > vh * 0.4 && b.top < vh);
      setLift(
        toastLift({
          viewport: { width: vw, height: vh },
          base: mobile ? opts.mobileBase : opts.base,
          zone: toastZone(opts.position, vw, opts.toastWidth),
          toastHeight: opts.toastHeight,
          obstacles,
          bars,
        }),
      );
    };
    measure();
    let t: number | undefined;
    const later = () => {
      window.clearTimeout(t);
      t = window.setTimeout(measure, 120);
    };
    window.addEventListener("resize", later, { passive: true });
    window.addEventListener("scroll", later, { passive: true, capture: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", later);
      window.removeEventListener("scroll", later, { capture: true } as EventListenerOptions);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, opts.position, opts.base, opts.mobileBase]);

  return lift;
}
