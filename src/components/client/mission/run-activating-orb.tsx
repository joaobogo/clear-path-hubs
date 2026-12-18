import { RadarOrb } from "./radar-orb";

/**
 * The small Radar ball inside the homepage "Run this role" button while the
 * hand-over to /start runs (18 Dec). It carries the view-transition name
 * "tf-radar", the same as the big ball on /start, so the browser grows one
 * into the other. Sized and animated in mission-control.css (.tf-run-orb).
 */
export function RunActivatingOrb() {
  return (
    <span
      className="tf-mc tf-run-orb inline-flex"
      data-motion="on"
      style={{ viewTransitionName: "tf-radar" }}
    >
      <RadarOrb size="S" state="working" />
    </span>
  );
}
