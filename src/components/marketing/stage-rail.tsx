import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/motion/use-motion";
import { cn } from "@/lib/utils";

/**
 * Stage Rail: a rail above a list of stages that fills as the reader scrolls
 * through them, lighting each stage's node as the fill passes it. The rail
 * is decoration (aria-hidden); the stages below stay plain content. Server
 * render, no script and reduced motion show the rail full.
 */
export function StageRail({
  labels,
  children,
}: {
  labels: readonly string[];
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 60%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const [reached, setReached] = useState(labels.length);
  const count = labels.length;
  const update = useCallback(
    (p: number) => setReached(Math.min(count, Math.floor(p * (count - 1) + 1e-6) + 1)),
    [count],
  );
  useMotionValueEvent(scrollYProgress, "change", update);
  // Match the nodes to where the page already is (a reload mid-page, a deep link).
  useEffect(() => {
    if (!reduced) update(scrollYProgress.get());
  }, [reduced, scrollYProgress, update]);
  const live = !reduced;

  return (
    <div ref={ref}>
      <div aria-hidden className="stage-rail relative mb-6 mt-8">
        <div className="absolute left-0 right-0 top-[7px] h-[2px] bg-[color:var(--rule-2)]" />
        <motion.div
          className="absolute left-0 right-0 top-[7px] h-[2px] origin-left bg-[color:var(--blue-600)]"
          style={live ? { scaleX: fill } : undefined}
        />
        <ol
          className="relative grid"
          style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}
        >
          {labels.map((label, i) => {
            const on = !live || i < reached;
            return (
              <li
                key={label}
                className={cn(
                  "flex flex-col gap-2",
                  i === 0
                    ? "items-start"
                    : i === labels.length - 1
                      ? "items-end text-right"
                      : "items-center text-center",
                )}
              >
                <span
                  className={cn(
                    "size-4 rounded-full border-2 transition-colors duration-[var(--t-base)]",
                    on
                      ? "border-[color:var(--blue-600)] bg-[color:var(--blue-600)]"
                      : "border-[color:var(--rule-2)] bg-white",
                  )}
                />
                <span
                  className={cn(
                    "narrow text-[13px] font-medium transition-colors duration-[var(--t-base)]",
                    on ? "text-[color:var(--ink)]" : "text-[color:var(--faint)]",
                  )}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {children}
    </div>
  );
}
