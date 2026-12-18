/**
 * Wave 1 paint for the notifications panel (review 3, 18 Dec 2026).
 *
 * The panel is portalled to <body>, outside the workspace's .tf-mc wrapper, so
 * it carries the scope itself (like the Compare drawer). Passed to the shell
 * only when the switch is on; with it off the bell renders exactly as before.
 * `collapseRuleDetails` keeps each card's "Affects / Why" lines behind a small
 * "Details" toggle so the cards read shorter.
 *
 * Round 3 (review 18 Dec, item 7): `rows: "radar"` swaps the cards for compact
 * rows (bell-row.tsx): role avatar, unread dot before the title, time on the
 * right, a hover "Mark done", and only the All / Unread filters.
 */
export const MISSION_BELL_PANEL = {
  className: "tf-mc mc-bell-panel",
  collapseRuleDetails: true,
  rows: "radar",
} as const;
