/**
 * Round 3 · score ring (Candidates list rows and the profile's score hero).
 * The number is always printed inside; the arc only repeats it. A missing
 * score draws an empty track with a dash, never a zero.
 */
export function ScoreRing({
  score,
  size = 44,
  tone = "blue",
  label,
}: {
  score: number | null | undefined;
  size?: number;
  tone?: "green" | "blue" | "amber" | "neutral";
  /** Accessible text; defaults to "Fit score N out of 100". */
  label?: string;
}) {
  const has = typeof score === "number" && Number.isFinite(score);
  const value = has ? Math.max(0, Math.min(100, Math.round(score as number))) : 0;
  const stroke = size >= 80 ? 7 : 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      className="mc-score-ring"
      data-tone={tone}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? (has ? `Fit score ${value} out of 100` : "No fit score yet")}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="mc-score-ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        {has ? (
          <circle
            className="mc-score-ring__arc"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${(c * value) / 100} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </svg>
      <span className="mc-score-ring__num mc-num" aria-hidden="true" style={{ fontSize: Math.round(size * 0.34) }}>
        {has ? value : "–"}
      </span>
    </span>
  );
}

/** Ring tone from the band accent the fit presentation already chose. */
export function ringTone(accent: string | null | undefined): "green" | "blue" | "amber" | "neutral" {
  if (accent === "emerald") return "green";
  if (accent === "sky") return "blue";
  if (accent === "amber") return "amber";
  return "neutral";
}
