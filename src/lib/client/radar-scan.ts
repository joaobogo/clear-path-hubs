/**
 * Screen 4 · "Deep Search Radar prepares your role" (build spec v3, section 6).
 *
 * A picture of the real preparation step and nothing else. Every value comes
 * from positions.blueprint_status, the blueprint summary the existing
 * blueprint-status endpoint returns (ready only) and the delivery commitment
 * row (only when one exists). Before ready, no number is ever shown.
 */
import type { OrbState } from "@/components/client/mission/radar-orb";
import { hasJobDescription } from "@/lib/positions/blueprint-review";

export const RADAR_SCAN_STEPS = [
  "Reading your job description",
  "Reviewing public information about your company",
  "Drafting your role blueprint",
  "Role blueprint ready",
] as const;

/** What Deep Search Radar reads, drawn around the radar, in light-up order. */
export const RADAR_SCAN_LABELS = [
  "Job description",
  "Must-haves",
  "Salary and location",
  "Your company",
  "Company website",
  "Screening questions",
  "Role blueprint",
] as const;

export type RadarScanSummary = { mustHaves: number; screeningQuestions: number; confidence: number };
export type RadarScanCommitment = { shortlist_size?: number | null; first_shortlist_days?: number | null };

export type RadarScanInput = {
  blueprintStatus: string | null | undefined;
  /** Only meaningful when ready (the endpoint returns it only then). */
  summary?: RadarScanSummary | null;
  /** Only when a commitment row exists for the role. */
  commitment?: RadarScanCommitment | null;
};

export type ScanStepState = "done" | "active" | "pending";

export type RadarScanModel = {
  phase: "preparing" | "ready" | "failed";
  eyebrow: string;
  title: string;
  orb: OrbState;
  /** Index into RADAR_SCAN_STEPS of the step in progress (3 when ready). */
  stepIndex: number;
  steps: Array<{ label: string; state: ScanStepState }>;
  /** How many of RADAR_SCAN_LABELS are lit. */
  lit: number;
  /** Blips on the radar: one per completed step. */
  blips: number;
  centre: string;
  tiles: Array<{ label: string; value: string; pending: boolean }>;
};

export const SCAN_PENDING = "…";

function stepFor(status: string): { index: number; lit: number; centre: string } {
  switch (status) {
    case "researching_company":
      return { index: 1, lit: 5, centre: "Reviewing" };
    case "drafting_blueprint":
      return { index: 2, lit: 7, centre: "Drafting" };
    case "analyzing_jd":
      return { index: 0, lit: 3, centre: "Reading" };
    // queued, not_started, anything new: the first step, nothing lit yet.
    default:
      return { index: 0, lit: 0, centre: "Reading" };
  }
}

export function radarScanModel(input: RadarScanInput): RadarScanModel {
  const status = String(input.blueprintStatus ?? "not_started") || "not_started";

  if (status === "failed") {
    return {
      phase: "failed",
      eyebrow: "DEEP SEARCH RADAR · PREPARING YOUR ROLE",
      // The existing hand-off copy from the confirmation page.
      title: "Handed to a TaaSFlow specialist",
      orb: "attention",
      stepIndex: -1,
      steps: RADAR_SCAN_STEPS.map((label) => ({ label, state: "pending" as const })),
      lit: 0,
      blips: 0,
      centre: "",
      tiles: [{ label: "Status", value: "With a specialist", pending: false }],
    };
  }

  const ready = status === "ready";
  const s = ready ? { index: 3, lit: RADAR_SCAN_LABELS.length, centre: "" } : stepFor(status);
  const steps = RADAR_SCAN_STEPS.map((label, i) => ({
    label,
    state: (ready || i < s.index ? "done" : i === s.index ? "active" : "pending") as ScanStepState,
  }));

  const tiles: RadarScanModel["tiles"] = [];
  const pending = (label: string) => tiles.push({ label, value: SCAN_PENDING, pending: true });
  if (!ready) {
    pending("Must-haves found");
    pending("Screening questions");
    pending("Blueprint confidence");
    pending("Shortlist size");
    pending("First shortlist");
  } else {
    const sum = input.summary ?? null;
    if (sum) {
      tiles.push({ label: "Must-haves found", value: String(sum.mustHaves), pending: false });
      tiles.push({ label: "Screening questions", value: String(sum.screeningQuestions), pending: false });
      if (sum.confidence > 0) {
        // 0–1 from the blueprint, shown exactly as the confirmation page does.
        const pct = Math.round(sum.confidence * 100);
        tiles.push({ label: "Blueprint confidence", value: `${pct}%`, pending: false });
      }
    }
    const c = input.commitment ?? null;
    if (c && c.shortlist_size != null) {
      tiles.push({ label: "Shortlist size", value: String(c.shortlist_size), pending: false });
    }
    if (c && c.first_shortlist_days != null) {
      tiles.push({
        label: "First shortlist",
        value: `${c.first_shortlist_days} ${c.first_shortlist_days === 1 ? "day" : "days"}`,
        pending: false,
      });
    }
  }
  tiles.push({ label: "Status", value: ready ? "Ready" : "Preparing", pending: false });

  return {
    phase: ready ? "ready" : "preparing",
    eyebrow: ready ? "BLUEPRINT READY" : "DEEP SEARCH RADAR · PREPARING YOUR ROLE",
    title: ready ? "Your role blueprint is ready." : "Deep Search Radar is preparing your role…",
    orb: ready ? "done" : "working",
    stepIndex: s.index,
    steps,
    lit: s.lit,
    blips: ready ? 3 : s.index,
    centre: ready
      ? input.summary
        ? `${input.summary.mustHaves} ${input.summary.mustHaves === 1 ? "must-have" : "must-haves"}`
        : "Ready"
      : s.centre,
    tiles,
  };
}

/**
 * Same condition as GeneratedBlueprintPanel's own "rendered" rule, so the
 * radar shows on the role page exactly while today's preparation panel does:
 * a role that is not closed, not live, whose analysis has started and is not
 * ready.
 */
export function isPreparingOnRolePage(position: {
  status?: string | null;
  blueprint_status?: string | null;
  description?: string | null;
  jd_file_name?: string | null;
  jd_source?: string | null;
} | null | undefined): boolean {
  const status = String(position?.blueprint_status ?? "none");
  const positionStatus = String(position?.status ?? "draft");
  const decisionReady = positionStatus === "active" || positionStatus === "closed" || positionStatus === "archived";
  // A draft with no job description has nothing to analyse (QA F-27): the
  // panel shows "Add a job description", so the radar must not claim to scan.
  const noJobDescription = status !== "ready" && !hasJobDescription(position);
  return positionStatus !== "closed" && status !== "ready" && status !== "none" && !!status && !decisionReady && !noJobDescription;
}
