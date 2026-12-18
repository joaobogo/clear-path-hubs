/**
 * Puts the cursor in a field without moving the page (test report 18 Dec:
 * editor rows scrolled the page 200–270px). The field is focused with
 * preventScroll; the page only moves when the field is entirely out of
 * sight, and then by the least amount that brings it into view ("nearest"),
 * never to the middle of the screen.
 */
export type RevealTarget = {
  focus(options?: FocusOptions): void;
  getBoundingClientRect(): { top: number; bottom: number };
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
};

/** True when no part of the box is inside the viewport. */
export function isOutOfView(rect: { top: number; bottom: number }, viewportHeight: number): boolean {
  return rect.bottom <= 0 || rect.top >= viewportHeight;
}

export function revealField(el: RevealTarget, viewportHeight?: number): "focused" | "brought-into-view" {
  el.focus({ preventScroll: true });
  const vh = viewportHeight ?? (typeof window === "undefined" ? 0 : window.innerHeight);
  if (vh > 0 && isOutOfView(el.getBoundingClientRect(), vh)) {
    el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return "brought-into-view";
  }
  return "focused";
}
