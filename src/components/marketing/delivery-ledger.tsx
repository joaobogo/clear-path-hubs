import type { ReactNode } from "react";
import { useCountUpOnView, useRevealOnView } from "@/lib/motion/use-motion";

/**
 * Delivery Ledger: an example engagement's timeline as a ruled strip. The
 * rule draws left to right and each step lands in turn the first time the
 * strip scrolls into view; otherwise it is simply the finished strip.
 */
export function DeliveryLedger({ steps }: { steps: readonly { day: string; label: string }[] }) {
  const { ref, state } = useRevealOnView<HTMLOListElement>({ threshold: 0.4, settleMs: 1600 });
  return (
    <ol
      ref={ref}
      data-run-reveal={state}
      className="ledger relative mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4"
    >
      <span
        aria-hidden
        className="ledger-rule absolute left-3 right-3 top-3 hidden h-px bg-[color:var(--blue-600)]/40 sm:block"
      />
      {steps.map((t, i) => (
        <li key={i} className="reveal-item relative" style={{ ["--line-i" as string]: i * 2 + 1 }}>
          <div className="flex items-center gap-2">
            <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--blue-50)] text-[11px] font-semibold text-[color:var(--brand-ocean-text)] ring-4 ring-[color:var(--card,white)]">
              {i + 1}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[color:var(--brand-navy)]/80">
              {t.day}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium">{t.label}</p>
        </li>
      ))}
    </ol>
  );
}

/** A plain whole number counts up once on first view; anything else is shown as written. */
export function LedgerFigure({
  value,
  className,
}: {
  value: string;
  className?: string;
}): ReactNode {
  const whole = /^\d+$/.test(value) ? Number(value) : null;
  const { ref, display } = useCountUpOnView<HTMLParagraphElement>(whole ?? 0, 800);
  return (
    <p ref={ref} className={className}>
      {whole === null ? (
        value
      ) : (
        <>
          <span aria-hidden>{display}</span>
          <span className="sr-only">{value}</span>
        </>
      )}
    </p>
  );
}
