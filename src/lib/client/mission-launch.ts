/**
 * Screen 5 · Role setup and search channels (build spec v3, section 7).
 *
 * Every word and number comes from computeRoleLaunchState (the `launch`
 * object getClientPositionDetail already returns). This only arranges it.
 */
import type { OrbState } from "@/components/client/mission/radar-orb";
import { formatExpected, type RoleLaunchState } from "@/lib/role-launch";

export const LAUNCH_METRICS = [
  ["identified", "Identified"],
  ["contacted", "Contacted"],
  ["engaged", "Engaged"],
  ["replied", "Replied"],
  ["applicants", "Applicants"],
  ["qualified", "Qualified"],
] as const;

export type MissionLaunchModel = {
  headline: string;
  stages: RoleLaunchState["stages"];
  channels: RoleLaunchState["channels"];
  /** null → "No verified data yet". Zero only when the backend says zero. */
  metrics: Array<{ key: string; label: string; value: number | null }>;
  nextAction: string | null;
  expectedLine: string | null;
  delayed: boolean;
  orb: OrbState;
  seeCandidates: boolean;
  /**
   * False when only one funnel stage carries a figure (QA 18 Dec, finding 9:
   * a lone "Qualified" tile reads as a broken funnel). The tiles then hide.
   */
  showFunnel: boolean;
};

/** A funnel needs at least two stages with a figure; none at all still says "No verified data yet". */
export function funnelWorthShowing(metrics: ReadonlyArray<{ value: number | null }>): boolean {
  return metrics.filter((x) => x.value !== null && x.value !== undefined).length !== 1;
}

export function missionLaunchModel(
  launch: RoleLaunchState,
  opts: { positionStatus: string | null | undefined; hasCandidates: boolean },
): MissionLaunchModel {
  const status = String(opts.positionStatus ?? "").toLowerCase();
  const closed = ["closed", "archived", "filled", "cancelled"].includes(status);
  const paused = status === "paused" || status === "on_hold";
  const m = launch.metrics;
  const expected = launch.firstCandidatesExpected;
  const firstStage = launch.stages?.find((s) => s.key === "first_expected");
  const deliveredAt = firstStage?.state === "done" ? (firstStage.at ?? null) : null;
  const delivered = firstStage?.state === "done";
  const metrics = LAUNCH_METRICS.map(([key, label]) => ({
    key,
    label,
    value: m ? ((m[key] as number | null | undefined) ?? null) : null,
  }));
  // Candidates came from somewhere the funnel doesn't record (our database,
  // a specialist): zeros beside "Qualified 15" read as a contradiction, so
  // show only the figures that carry data.
  const qualified = metrics.find((x) => x.key === "qualified")?.value ?? null;
  const upstreamEmpty = metrics.filter((x) => x.key !== "qualified").every((x) => !x.value);
  const shownMetrics = qualified && qualified > 0 && upstreamEmpty ? metrics.filter((x) => x.key === "qualified") : metrics;
  return {
    headline: launch.headline,
    stages: launch.stages,
    channels: launch.channels,
    metrics: shownMetrics,
    nextAction: m?.nextAction?.trim() ? m.nextAction : null,
    expectedLine: delivered
      ? deliveredAt
        ? `First candidates delivered ${formatExpected(deliveredAt)}. Deep Search Radar keeps scoring every candidate who comes in.`
        : null
      : expected
      ? launch.delayed
        ? `First candidates were expected ${formatExpected(expected)}.`
        : `First candidates expected ${formatExpected(expected)}. Deep Search Radar scores every candidate who comes in, and a senior recruiter reviews each one before it reaches you.`
      : null,
    delayed: !!launch.delayed,
    orb: closed ? "idle" : paused || launch.delayed ? "attention" : "working",
    seeCandidates: opts.hasCandidates,
    showFunnel: funnelWorthShowing(shownMetrics),
  };
}
