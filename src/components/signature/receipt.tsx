import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatUsdExact } from "@/config/pricing-core";
import { cn } from "@/lib/utils";

/**
 * Receipt (The Run): the price as an invoice on white paper, torn top and
 * bottom, dotted leaders, tabular figures. The charges you never make are
 * printed at $0.00 in blue. The only element on the site allowed a shadow
 * and a tilt, because it is paper.
 */
export type ReceiptLine = { label: string; amount: number; note?: string };
/** A line with words where the amount would be: seats, support, access. */
export type ReceiptDetail = { label: string; value: string };

/** The sawtooth edge, as a clip path, so the paper reads as torn. */
function torn(teeth: number, depth: number): string {
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const x = (i / teeth) * 100;
    top.push(`${x.toFixed(2)}% ${i % 2 ? depth : 0}px`);
    bottom.push(`${(100 - x).toFixed(2)}% calc(100% - ${i % 2 ? depth : 0}px)`);
  }
  return `polygon(${[...top, ...bottom].join(", ")})`;
}

const money = (n: number) => (n === 0 ? "$0.00" : `${formatUsdExact(n)}.00`);

function ReceiptRow({
  line: l,
  fresh,
  index,
}: {
  line: ReceiptLine;
  fresh: boolean;
  index: number;
}) {
  // Captured once at mount: a row that existed before keeps no animation class.
  const [isNew] = useState(fresh);
  return (
    // dl > div > dt, dd only: the dotted leader lives inside the dt and the
    // note is a second dd, so the list stays a valid description list.
    // reveal-item + --line-i: inside a [data-run-reveal] section the receipt
    // prints line by line the first time it scrolls into view.
    <div
      className={cn(
        "reveal-item flex flex-wrap items-baseline gap-x-2 text-[15px]",
        isNew && "receipt-feed",
      )}
      style={{ ["--line-i" as string]: index }}
    >
      <dt className="flex min-w-0 flex-1 items-baseline gap-2 text-[color:var(--ink)]">
        <span className="min-w-0">{l.label}</span>
        <span
          aria-hidden
          className="mb-1 min-w-4 flex-1 self-end border-b border-dotted border-[color:var(--rule-2)]"
        />
      </dt>
      <dd
        className={cn(
          "num shrink-0 font-medium",
          l.amount === 0 ? "text-[color:var(--blue-600)]" : "text-[color:var(--ink)]",
        )}
      >
        {money(l.amount)}
      </dd>
      {l.note ? (
        <dd className="basis-full text-[13px] text-[color:var(--faint)]">{l.note}</dd>
      ) : null}
    </div>
  );
}

export function Receipt({
  title,
  subtitle,
  lines,
  details,
  total,
  footer,
  tilt = 0,
  feed = false,
  className,
}: {
  title: string;
  subtitle?: string;
  lines: readonly ReceiptLine[];
  details?: readonly ReceiptDetail[];
  total: { label: string; amount: number };
  footer?: ReactNode;
  /** Degrees. Paper may lie a little askew; nothing else on the site may. */
  tilt?: number;
  /**
   * Lines added after first render slide in like paper from a printer
   * (`taas-feed`, motion.css). Lines present on first render never animate,
   * so a server-rendered receipt is never hidden.
   */
  feed?: boolean;
  className?: string;
}) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (
    <div
      className={cn("paper w-full max-w-[420px] bg-white", className)}
      style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined, clipPath: torn(28, 7) }}
    >
      <div className="px-7 pb-8 pt-9">
        <p className="wide text-xl font-semibold text-[color:var(--ink)]">{title}</p>
        {subtitle ? <p className="mt-1 text-sm text-[color:var(--slate)]">{subtitle}</p> : null}
        <dl className="mt-5 flex flex-col gap-2.5">
          {lines.map((l, i) => (
            <ReceiptRow
              key={`${l.label}-${i}`}
              line={l}
              index={i}
              fresh={feed && mounted.current}
            />
          ))}
        </dl>
        {details && details.length > 0 ? (
          <dl className="mt-4 flex flex-col gap-2 border-t border-[color:var(--rule)] pt-4">
            {details.map((d) => (
              <div key={d.label} className="flex items-baseline gap-2 text-[15px]">
                <dt className="flex min-w-0 flex-1 items-baseline gap-2 text-[color:var(--slate)]">
                  <span className="min-w-0">{d.label}</span>
                  <span
                    aria-hidden
                    className="mb-1 min-w-4 flex-1 self-end border-b border-dotted border-[color:var(--rule-2)]"
                  />
                </dt>
                <dd className="shrink-0 text-right text-[color:var(--ink)]">{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div
          className="reveal-item mt-5 flex items-baseline justify-between gap-4 border-t border-[color:var(--ink)] pt-3"
          style={{ ["--line-i" as string]: lines.length + 1 }}
        >
          <span className="text-base font-semibold text-[color:var(--ink)]">{total.label}</span>
          <span className="wide num shrink-0 text-[26px] font-semibold leading-none text-[color:var(--ink)]">
            {money(total.amount)}
          </span>
        </div>
        {footer ? <div className="mt-4 text-sm text-[color:var(--slate)]">{footer}</div> : null}
      </div>
    </div>
  );
}
