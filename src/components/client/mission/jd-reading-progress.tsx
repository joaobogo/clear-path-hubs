import { useEffect, useState } from "react";
import { JD_READING_LINE_MS, jdReadingFraction, jdReadingStatusAt } from "@/lib/client/jd-reading-lines";

/**
 * Under the New role buttons while the job description is read (QA 18 Dec,
 * findings 8 and 5): a line that moves on every 2.5 s, says so when the read
 * is slow, and a thin bar against the read's time budget. No orb: the Radar
 * guide beside the form is this screen's one orb, and a 40 px orb here pushed
 * the buttons around. It sits in a slot the page reserves, so nothing moves
 * when it appears. Mounted only while reading, so each read starts afresh.
 */
export function JdReadingProgress({ budgetMs }: { budgetMs: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = window.setInterval(() => setElapsed(Date.now() - started), JD_READING_LINE_MS / 5);
    return () => window.clearInterval(t);
  }, []);
  const pct = Math.round(jdReadingFraction(elapsed, budgetMs) * 100);
  return (
    <span className="flex w-full min-w-0 flex-col gap-1.5" role="status" aria-live="polite" data-testid="jd-reading-progress">
      <span className="truncate text-sm font-medium" style={{ color: "var(--mc-text-2)" }}>
        {jdReadingStatusAt(elapsed)}
      </span>
      <span
        className="block h-1 w-full overflow-hidden rounded-full"
        style={{ background: "var(--mc-track)" }}
        aria-hidden
      >
        <span
          className="block h-full rounded-full"
          style={{
            width: `${pct}%`,
            background: "var(--mc-blue)",
            transition: "width 240ms cubic-bezier(.2,.8,.2,1)",
          }}
        />
      </span>
    </span>
  );
}
