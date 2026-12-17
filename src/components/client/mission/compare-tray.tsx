import type { ReactNode } from "react";
import { UnicornMarker } from "@/components/unicorn-marker";

/**
 * Screen 8 compare tray (spec 9D): sticky and navy, the selected candidates
 * with their scores, and the page's own "Compare side by side" and
 * "Download CVs (ZIP)" controls passed in unchanged (same limits, same
 * reasons, same bulk download component).
 */
export function MissionCompareTray(props: {
  selected: ReadonlyArray<{ match_id: string; score: number | null; unicorn?: boolean; candidate: { display_name: string } }>;
  onClear: () => void;
  children: ReactNode;
}) {
  if (props.selected.length === 0) return null;
  return (
    <div className="mc-compare-tray" role="region" aria-label="Compare tray" data-consent-offset="">
      <ul className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {props.selected.map((c) => (
          <li key={c.match_id} className="mc-compare-tray__item">
            <span className="truncate">{c.candidate.display_name}</span>
            <UnicornMarker unicorn={c.unicorn} />
            {typeof c.score === "number" ? <span className="mc-num font-semibold">{Math.round(c.score)}</span> : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {props.children}
        <button type="button" className="mc-compare-tray__clear" onClick={props.onClear}>
          Clear
        </button>
      </div>
    </div>
  );
}
