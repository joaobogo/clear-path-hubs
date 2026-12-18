/**
 * The checklist's "Fix" (QA round 3, spec 3): scroll the field to 96px from
 * the top of its scroll area (smooth, 250ms), focus it, and ring it in blue
 * for one second. Nothing else on the page moves. The maths is pure and
 * tested; the DOM part only runs in the browser.
 */
export const FIX_TOP_OFFSET = 96;
export const FIX_SCROLL_MS = 250;
export const FIX_RING_MS = 1000;

/** Where the scroll area must end up so the field's top sits `offset` px below its top. */
export function fixScrollTarget(input: {
  /** The field's top, relative to the viewport. */
  fieldTop: number;
  /** The scroll area's top, relative to the viewport (0 for the window). */
  containerTop: number;
  /** The scroll area's current scrollTop. */
  scrollTop: number;
  /** The largest scrollTop the area allows. */
  maxScroll: number;
  offset?: number;
}): number {
  const offset = input.offset ?? FIX_TOP_OFFSET;
  const raw = input.scrollTop + (input.fieldTop - input.containerTop) - offset;
  return Math.round(Math.min(Math.max(0, raw), Math.max(0, input.maxScroll)));
}

/** The app's ease (cubic-bezier(.2,.8,.2,1)), close enough for a 250ms scroll. */
export function easeOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 3);
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
    node = node.parentElement;
  }
  return null;
}

/** Scroll, focus, ring. Returns false when there was nothing to show. */
export function fixField(el: HTMLElement | null): boolean {
  if (!el || typeof window === "undefined") return false;
  const parent = scrollParent(el);
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const read = () =>
    parent
      ? { top: parent.scrollTop, max: parent.scrollHeight - parent.clientHeight, ctop: parent.getBoundingClientRect().top }
      : {
          top: window.scrollY,
          max: document.documentElement.scrollHeight - window.innerHeight,
          ctop: 0,
        };
  const start = read();
  const target = fixScrollTarget({
    fieldTop: el.getBoundingClientRect().top,
    containerTop: start.ctop,
    scrollTop: start.top,
    maxScroll: start.max,
  });
  const set = (y: number) => (parent ? (parent.scrollTop = y) : window.scrollTo(0, y));
  if (reduce || Math.abs(target - start.top) < 2) {
    set(target);
  } else {
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / FIX_SCROLL_MS);
      set(start.top + (target - start.top) * easeOut(p));
      if (p < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  }
  el.focus({ preventScroll: true });
  // A 1s blue ring, then back to the field's own look.
  el.setAttribute("data-fix-flash", "");
  window.setTimeout(() => el.removeAttribute("data-fix-flash"), FIX_RING_MS);
  return true;
}
