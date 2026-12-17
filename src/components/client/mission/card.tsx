import type { ComponentProps } from "react";

export type CardEmphasis = "default" | "hero" | "needs-you" | "attention";

/** Mission control surface. 20px radius, 26px for the hero card. */
export function Card({
  emphasis = "default",
  className,
  ...rest
}: ComponentProps<"section"> & { emphasis?: CardEmphasis }) {
  const mod =
    emphasis === "hero"
      ? "mc-card mc-card--hero"
      : emphasis === "needs-you"
        ? "mc-card mc-card--needs-you"
        : emphasis === "attention"
          ? "mc-card mc-card--attention"
          : "mc-card";
  return <section className={[mod, className ?? ""].filter(Boolean).join(" ")} {...rest} />;
}
