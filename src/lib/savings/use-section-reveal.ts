import { useEffect, type RefObject } from "react";

/**
 * Section reveals on /savings: a 280ms fade and short rise (motion.css,
 * [data-savings-reveal]) the first time a section is a fifth in view.
 *
 * The hidden state is only ever set here, by script, and only on sections
 * that start below the fold, so the server render, a reader without
 * JavaScript and anything already on screen are never hidden. Reduced
 * motion and print skip it; printing reveals everything first.
 */
const SHOWN_FRACTION = 0.2;

export function useSectionReveal(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia?.("print").matches) return;

    const sections = Array.from(root.querySelectorAll<HTMLElement>(":scope > section[id]:not(#calculator)"));
    const pending = sections.filter((s) => s.getBoundingClientRect().top > window.innerHeight);
    for (const s of pending) s.setAttribute("data-savings-reveal", "pending");

    const show = (el: Element) => el.setAttribute("data-savings-reveal", "shown");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const enough =
            e.intersectionRatio >= SHOWN_FRACTION || e.intersectionRect.height >= window.innerHeight * SHOWN_FRACTION;
          if (e.isIntersecting && enough) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { threshold: [0, 0.1, SHOWN_FRACTION] },
    );
    for (const s of pending) io.observe(s);

    const showAll = () => pending.forEach(show);
    window.addEventListener("beforeprint", showAll);
    return () => {
      io.disconnect();
      window.removeEventListener("beforeprint", showAll);
      showAll();
    };
  }, [rootRef]);
}
