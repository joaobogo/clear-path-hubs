/**
 * Wave 1 paint for the notifications panel (review 3, 18 Dec 2026).
 *
 * The panel is portalled to <body>, outside the workspace's .tf-mc wrapper, so
 * it carries the scope itself (like the Compare drawer). Passed to the shell
 * only when the switch is on; with it off the bell renders exactly as before.
 * `collapseRuleDetails` keeps each card's "Affects / Why" lines behind a small
 * "Details" toggle so the cards read shorter.
 */
export const MISSION_BELL_PANEL = {
  className: "tf-mc mc-bell-panel",
  collapseRuleDetails: true,
} as const;
