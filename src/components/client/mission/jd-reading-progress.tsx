import { useEffect, useState } from "react";
import { JD_READING_LINE_MS, jdReadingLineAt } from "@/lib/client/jd-reading-lines";
import { RadarOrb } from "./radar-orb";

/**
 * Beside the New role button while the job description is read (QA 18 Dec,
 * finding 8): a small working radar and a line that moves on every 2.5 s.
 * Mounted only while reading, so each read starts from the first line.
 */
export function JdReadingProgress() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = window.setInterval(() => setElapsed(Date.now() - started), JD_READING_LINE_MS / 5);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span className="mr-auto inline-flex min-w-0 items-center gap-2" role="status" aria-live="polite" data-testid="jd-reading-progress">
      <RadarOrb size="S" state="working" />
      <span className="text-sm font-medium" style={{ color: "var(--mc-text-2)" }}>
        {jdReadingLineAt(elapsed)}
      </span>
    </span>
  );
}
