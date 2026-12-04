import { useEffect, useRef, useState } from "react";
import { formatUsdExact } from "@/config/pricing-core";
import { cn } from "@/lib/utils";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * A dollar figure whose digits roll to the new value (`odometer-reel`,
 * motion.css). Screen readers hear the plain figure once from the sr-only
 * text; the reels are aria-hidden. It adds no live region of its own: the
 * calculator result above already announces changes.
 *
 * Server render and first paint show the true figure. If the figure starts
 * below the fold, the reels drop to zero and roll up the first time it is
 * seen; under reduced motion the global rule makes that instant.
 */
export function Odometer({ value, className }: { value: number; className?: string }) {
  const text = formatUsdExact(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // already in view: keep the figure
    setArmed(true);
    const release = () => {
      setArmed(false);
      io.disconnect();
      window.removeEventListener("beforeprint", release);
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) release();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    // A printed page is never scrolled to: show the true figure.
    window.addEventListener("beforeprint", release);
    return () => {
      io.disconnect();
      window.removeEventListener("beforeprint", release);
    };
  }, []);

  // Columns keyed from the right, so a reel keeps its place value as the figure grows.
  const chars = [...text];
  return (
    <span ref={ref} className={cn("num inline-flex whitespace-nowrap", className)}>
      <span aria-hidden className="odometer-reels inline-flex">
        {chars.map((ch, i) => {
          const key = chars.length - i;
          const d = DIGITS.indexOf(ch as (typeof DIGITS)[number]);
          if (d < 0) {
            return (
              <span key={`s${key}`} className="inline-block">
                {ch}
              </span>
            );
          }
          const shown = armed ? 0 : d;
          return (
            <span key={`d${key}`} className="relative inline-block h-[1em] overflow-hidden leading-none">
              <span className="invisible">0</span>
              <span
                className="odometer-reel absolute left-0 top-0 flex flex-col"
                style={{ transform: `translateY(${-shown * 10}%)` }}
              >
                {DIGITS.map((n) => (
                  <span key={n} className="block h-[1em] leading-none">
                    {n}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
      <span className="odometer-text sr-only">{text}</span>
    </span>
  );
}
