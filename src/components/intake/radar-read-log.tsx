import { RadarOrb } from "@/components/client/mission/radar-orb";

/**
 * Activation look only: Deep Search Radar reading the job description. The
 * orb works while the read runs; each line is something the read actually
 * filled (radarReadLines), shown as it lands. The caller wraps it in the
 * mission-control scope.
 */
export function RadarReadLog({ reading, lines }: { reading: boolean; lines: string[] }) {
  if (!reading && lines.length === 0) return null;
  return (
      <section
        className="mc-card flex items-start gap-4 p-4 sm:p-5"
        aria-live="polite"
        data-testid="radar-read-log"
        data-reading={reading ? "true" : "false"}
      >
        <RadarOrb size="M" state={reading ? "working" : "done"} />
        <div className="min-w-0 flex-1">
          <p className="mc-eyebrow">Deep Search Radar</p>
          <p className="mt-0.5 text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
            {reading ? "Reading your job description…" : "Here's what I read. Check it on the next screen."}
          </p>
          {lines.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm" style={{ color: "var(--mc-muted)" }}>
              {lines.map((l) => (
                <li key={l} className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--brand-teal)]" />
                  {l}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
  );
}
