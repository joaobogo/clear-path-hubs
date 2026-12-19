import { RADAR_SCAN_LABELS, type RadarScanModel } from "@/lib/client/radar-scan";
import { Card } from "./card";
import { RadarOrb } from "./radar-orb";
import { ButtonLink } from "./buttons";

/** Where each label sits around the radar, clockwise from the top. */
const LABEL_POS: Array<{ top: string; left: string }> = [
  { top: "4%", left: "50%" },
  { top: "18%", left: "88%" },
  { top: "52%", left: "97%" },
  { top: "86%", left: "80%" },
  { top: "86%", left: "20%" },
  { top: "52%", left: "3%" },
  { top: "18%", left: "12%" },
];
/** Fixed blip spots, one per completed step. */
const BLIP_POS: Array<{ top: string; left: string }> = [
  { top: "34%", left: "62%" },
  { top: "60%", left: "38%" },
  { top: "40%", left: "30%" },
];

/**
 * Screen 4 (spec section 6). Everything shown comes from radarScanModel,
 * which reads only blueprint_status, the ready summary and the commitment.
 * The sweep is a picture of "working", never a progress bar: blips and lit
 * labels follow the real step. Under reduced motion it is a still radar and
 * the step list does the work.
 */
export function RadarScan(props: {
  model: RadarScanModel;
  /** Shown only once ready (e.g. "See your search channels"). */
  readyAction?: { label: string; to: string; params?: Record<string, string>; hash?: string };
  /** One line of what happens next, under the title (a role under review). */
  note?: string | null;
}) {
  const m = props.model;
  return (
    <Card emphasis="hero" className="mc-scan p-5 sm:p-8" aria-labelledby="radar-scan-title" data-radar-scan={m.phase}>
      <p className="mc-eyebrow">{m.eyebrow}</p>
      <h2 id="radar-scan-title" className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl" aria-live="polite">
        {m.title}
      </h2>
      {props.note ? (
        <p className="mt-2 text-sm font-medium" style={{ color: "var(--mc-text-2)" }} data-testid="radar-scan-note">
          {props.note}
        </p>
      ) : null}

      {/* Two columns only when the card itself is wide enough (a container
          query, not the viewport): beside a sidebar at 1150px the tiles used
          to get ~200px and broke "Must-haves" one letter per line (QA H2). */}
      <div className="mc-scan__layout mt-6">
        {m.phase === "failed" ? (
          <div className="grid place-items-center py-6">
            <RadarOrb size="L" state="attention" />
          </div>
        ) : (
          <RadarDisc
            phase={m.phase}
            blips={BLIP_POS.slice(0, m.blips).map((p, i) => ({ key: String(i), ...p }))}
            labels={RADAR_SCAN_LABELS.map((label, i) => ({ label, lit: i < m.lit, ...LABEL_POS[i] }))}
            centre={m.centre}
          />
        )}
        {m.phase !== "failed" ? (
          // Phones: the same labels, under the radar instead of on its rim.
          <ul className="mc-radar-legend" aria-hidden="true">
            {RADAR_SCAN_LABELS.map((label, i) => (
              <li key={label} className="mc-radar__label" data-lit={i < m.lit ? "true" : "false"}>
                {label}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mc-scan__side space-y-5">
          {m.tiles.length > 0 ? (
          <div className="mc-scan__tiles">
            {m.tiles.map((t) => (
              <div key={t.label} className="mc-stat" data-kind={/^[\d…]/.test(t.value) ? "number" : "text"}>
                <div className="mc-stat__label">{t.label}</div>
                {t.pending ? (
                  <div className="mc-stat__value mc-num" style={{ color: "var(--mc-faint)" }}>
                    <span aria-hidden="true">{t.value}</span>
                    <span className="sr-only">Shown when your blueprint is ready</span>
                  </div>
                ) : (
                  <div className="mc-stat__value mc-num">{t.value}</div>
                )}
              </div>
            ))}
          </div>
          ) : null}

          {m.phase !== "failed" && (
          <ol className="space-y-2" aria-label="Preparation steps">
            {m.steps.map((s) => (
              <li key={s.label} className="flex items-center gap-3 text-sm" data-state={s.state}>
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-semibold"
                  style={{
                    borderColor: s.state === "pending" ? "var(--mc-border-2)" : s.state === "done" ? "var(--mc-green-ink)" : "var(--mc-link)",
                    color: s.state === "done" ? "var(--mc-green-ink)" : s.state === "active" ? "var(--mc-link)" : "var(--mc-muted)",
                  }}
                >
                  {s.state === "done" ? "✓" : s.state === "active" ? "•" : ""}
                </span>
                <span style={{ color: s.state === "pending" ? "var(--mc-muted)" : "var(--mc-text)" }}>{s.label}</span>
                <span className="sr-only">
                  {s.state === "done" ? "(done)" : s.state === "active" ? "(in progress)" : "(not started)"}
                </span>
              </li>
            ))}
          </ol>
          )}

          {m.phase === "ready" && props.readyAction ? (
            <ButtonLink variant="primary" to={props.readyAction.to} params={props.readyAction.params}>
              {props.readyAction.label}
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

/**
 * The radar itself: rings, the sweep, blips and rim labels. Shared by the
 * preparation scan and the live role's replay, so both read as one picture.
 * "preparing" spins the sweep (motion on only); "ready" holds it still.
 */
export function RadarDisc(props: {
  phase: "preparing" | "ready";
  blips: Array<{ key: string; top: string; left: string; tone?: "unicorn" | "default" }>;
  labels: Array<{ label: string; lit: boolean; top: string; left: string }>;
  centre: string;
  className?: string;
}) {
  return (
    <div className={props.className ? `mc-radar ${props.className}` : "mc-radar"} data-phase={props.phase} aria-hidden="true">
      <span className="mc-radar__ring" style={{ inset: "8%" }} />
      <span className="mc-radar__ring" style={{ inset: "22%" }} />
      <span className="mc-radar__ring" style={{ inset: "36%" }} />
      <span className="mc-radar__cross mc-radar__cross--h" />
      <span className="mc-radar__cross mc-radar__cross--v" />
      <span className="mc-radar__sweep" />
      {props.blips.map((b) => (
        <span
          key={b.key}
          className="mc-radar__blip mc-rise"
          data-tone={b.tone && b.tone !== "default" ? b.tone : undefined}
          style={{ top: b.top, left: b.left }}
        />
      ))}
      {props.labels.map((l) => (
        <span key={l.label} className="mc-radar__label" data-lit={l.lit ? "true" : "false"} style={{ top: l.top, left: l.left }}>
          {l.label}
        </span>
      ))}
      <span className="mc-radar__centre">{props.centre}</span>
    </div>
  );
}
