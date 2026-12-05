import { useCountUp } from "@/lib/motion/use-motion";

/**
 * A figure that rolls to its new value when it changes (420 ms ease-out),
 * so a price switch reads as a change rather than a silent swap. The first
 * render and reduced motion show the true value straight away; assistive
 * tech only ever reads the true value.
 */
export function RollingNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const shown = useCountUp(value, 420);
  return (
    <span className={className}>
      <span aria-hidden>{format(Math.round(shown))}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
