import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Smooth scrolling for the public pages (website upgrade, Dec 2026). Wheel
 * and trackpad scrolling ease; touch scrolling stays native. Off for anyone
 * who asks for reduced motion. Menus, dialogs and anything scrollable inside
 * the page keep their own scrolling, and in-page anchors still jump (eased).
 */
export function SmoothScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;
    const lenis = new Lenis({
      duration: 1.05,
      anchors: { offset: -88 },
      prevent: (node) =>
        node.closest?.("[role=dialog], [data-radix-scroll-area-viewport], [data-lenis-prevent]") !=
        null,
    });
    let frame = requestAnimationFrame(function raf(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    });
    const stop = () => lenis.destroy();
    reduce.addEventListener("change", stop);
    return () => {
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", stop);
      lenis.destroy();
    };
  }, []);
  return null;
}
