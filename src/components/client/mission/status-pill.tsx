import type { ReactNode } from "react";

export type PillTone = "green" | "cyan" | "amber" | "neutral";

/** Status pill. Colour is never the only signal: the text says the status. */
export function StatusPill(props: { tone: PillTone; children: ReactNode }) {
  return <span className={`mc-pill mc-pill--${props.tone}`}>{props.children}</span>;
}
