import {
  ROLE_PROGRESS_LABELS,
  ROLE_PROGRESS_STAGES,
} from "@/lib/client-role-progress";

/**
 * Five-step role progress bar. Labels come from ROLE_PROGRESS_LABELS, the same
 * words today's role progress uses, and the whole bar is announced as text
 * ("Stage 3 of 5: Screening"), never by colour alone.
 *
 * `index` is the current stage, 0-based, as computeRoleProgress reports it.
 * `count` is the number of stages shown (5 today).
 */
export function StageBar(props: {
  index: number;
  count?: number;
  inactive?: boolean;
  tone: "green" | "cyan" | "amber";
}) {
  const stages = ROLE_PROGRESS_STAGES.slice(0, props.count ?? ROLE_PROGRESS_STAGES.length);
  const current = Math.max(0, Math.min(props.index, stages.length - 1));
  const label = `Stage ${current + 1} of ${stages.length}: ${ROLE_PROGRESS_LABELS[stages[current]]}`;
  // Each stage is one column holding its segment and its label, so a label
  // always sits under its own segment at any width (QA 18 Dec round 3,
  // items 11/13: labels drifted from the segments at 1440). The column count
  // follows the stages shown.
  return (
    <div role="img" aria-label={label} data-testid="stage-bar" className="mc-stagebar-wrap">
      <div
        className="mc-stagebar mc-stagebar--cells"
        data-inactive={props.inactive ? "true" : "false"}
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
      >
        {stages.map((s, i) => (
          <span key={s} className="mc-stagebar__cell" aria-hidden="true">
            <span
              className="mc-stagebar__seg"
              data-on={i <= current ? "true" : "false"}
              data-tone={props.tone}
            />
            {/* Labels never break inside a word (QA M5: "Briefe d"). In a
                narrow card only the current stage is named. */}
            <span
              className="mc-stagebar__label"
              data-on={i <= current ? "true" : "false"}
              data-current={i === current ? "true" : "false"}
            >
              {ROLE_PROGRESS_LABELS[s]}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
