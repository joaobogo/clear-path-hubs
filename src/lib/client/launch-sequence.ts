/**
 * Screen 4+ · Launch sequence (build spec section 9C). Pure, so every state is
 * testable from fixtures.
 *
 * The rule the whole screen follows: no step, log line or channel appears
 * without a record behind it.
 *  - Steps 1–4 read positions.blueprint_status (queued → analyzing_jd →
 *    researching_company → drafting_blueprint → ready).
 *  - Steps 5–6 read computeRoleLaunchState's "channels" and "quality" stages.
 *  - Log lines come from the role's stored timestamps (created_at,
 *    blueprint_generated_at, the launch stages' `at`, each channel's `at`)
 *    and from blueprint_status changes this page itself saw land while open
 *    (`observed`). A step the role is known to have passed but whose moment
 *    was not recorded gets a line with no time, never an invented one.
 *  - Channel nodes are launch.channels and nothing else.
 */
import type { ChannelState, LaunchChannel, LaunchStage, RoleLaunchState } from "@/lib/role-launch";
import { CHANNEL_STATE_LABEL } from "@/lib/role-launch";
import { formatShortDayMonth, formatTime, formatWeekday, getWorkspaceTimezone } from "@/lib/format/datetime";
import type { BlueprintSummary } from "@/lib/blueprint-summary";
import { REVIEW_SENTENCE } from "@/config/cta";
import { roleWorkArrangementLabel } from "@/lib/client/role-work-arrangement";
import { extraPlanChannels } from "@/lib/client/launch-orbit";

export const LAUNCH_STEPS = [
  "Role received",
  "Reading the job description",
  "Company research",
  "Role blueprint",
  "Channel mix",
  "Quality check",
] as const;

/**
 * The same six steps, short, for the labels under the progress bar: at most
 * two lines in a column, never running into the next one (QA 18 Dec round 2,
 * item 13: "CompanRole", "ChannelQuality", and "Reading the job description"
 * four lines high). The full names stay for screen readers and the tooltip.
 */
export const LAUNCH_STEPS_SHORT: Record<(typeof LAUNCH_STEPS)[number], string> = {
  "Role received": "Received",
  "Reading the job description": "Job description",
  "Company research": "Company",
  "Role blueprint": "Blueprint",
  "Channel mix": "Channels",
  "Quality check": "Quality check",
};

/** Short label for a step under the bar; unknown labels pass through. Pure. */
export function launchStepShortLabel(label: string): string {
  return (LAUNCH_STEPS_SHORT as Record<string, string>)[label] ?? label;
}

export const LAUNCH_EYEBROW = "DEEP SEARCH RADAR · LAUNCHING YOUR SEARCH";
export const LIVE_EYEBROW = "DEEP SEARCH RADAR · LIVE";
/**
 * A role under review (QA 18 Dec round 3, spec 1, John's copy): the page
 * says it was received, in one calm header. The headline says it, so the
 * eyebrow does not repeat "under review".
 */
export const REVIEW_EYEBROW = "DEEP SEARCH RADAR · RECEIVED";
/**
 * The one headline of a submitted role, whatever the blueprint is doing: it is
 * waiting for our review, not running (round 2, item 13; round 3, spec 1).
 */
export const UNDER_REVIEW_HEADLINE = "Well received.";
/** The one line under it. */
export const UNDER_REVIEW_SUB = "Your role is being reviewed — you'll hear from us as soon as it's done.";
/** positions.status values that mean the role is waiting for TaaSFlow's review. */
export const REVIEW_STATUSES: ReadonlySet<string> = new Set(["submitted", "under_review", "needs_clarification"]);
export const LOG_MAX_VISIBLE = 11;

/** How far along the blueprint is, in the order the pipeline moves. */
const BLUEPRINT_RANK: Record<string, number> = {
  queued: 0,
  not_started: 0,
  analyzing_jd: 1,
  researching_company: 2,
  drafting_blueprint: 3,
  ready: 4,
  confirmed: 4,
};

export type StepState = "done" | "active" | "pending" | "attention";
export type LogTone = "green" | "blue" | "grey" | "amber";

export type LaunchLogLine = {
  key: string;
  /** ISO time of the record behind the line; null when only the order is known. */
  at: string | null;
  /** "00:09" since the role was received; null when `at` is null. */
  elapsed: string | null;
  /**
   * What the log's time column shows: the clock time ("14:05", workspace
   * timezone) while the whole launch fits in an hour, otherwise the date of
   * every timed line ("27 Jul"), so the column never mixes kinds of time.
   * Null when no time was recorded.
   */
  stamp: string | null;
  text: string;
  tone: LogTone;
  /** Which progress step this line belongs to (0–5), for replay. */
  step: number;
  /** The channel this line lights up, for replay. */
  channelKey?: string;
};

export type LaunchNode = {
  key: string;
  label: string;
  state: ChannelState;
  stateLabel: string;
  evidence: string;
  beam: "blue" | "green" | null;
  /**
   * The channel's real count ("15 matched", "3 applications") when its
   * record has one; null otherwise, and nothing is shown (part F: a number
   * and a status dot on each chip, never an invented one).
   */
  countLine: string | null;
};

export type LaunchSequenceModel = {
  phase: "running" | "failed" | "done";
  eyebrow: string;
  headline: string;
  roleLine: string;
  /** One sentence under the headline (a role under review); null otherwise. */
  sub: string | null;
  /**
   * When the agents start, for a role waiting for our review (REVIEW_SENTENCE).
   * Null when the headline already says it (UNDER_REVIEW_HEADLINE) or the role
   * is not under review. Before this, a submitted role read "Reading your job
   * description…" and never said when the review happens (QA 18 Dec, finding 3).
   */
  reviewNote: string | null;
  orb: "working" | "attention" | "done";
  steps: Array<{ label: string; state: StepState }>;
  /** Every line, oldest first. The view shows the newest LOG_MAX_VISIBLE. */
  log: LaunchLogLine[];
  nodes: LaunchNode[];
  /** Once the quality check is done: "Open my workspace". */
  done: boolean;
  /** One main button at most (spec: one main button per screen). */
  action: { label: string; to: string; params?: Record<string, string> } | null;
  expected: string | null;
  /** Keep polling: false once the quality check is reached, or after a failure. */
  shouldPoll: boolean;
};

export type LaunchSequenceInput = {
  position: {
    id: string;
    title?: string | null;
    location?: string | null;
    work_model?: string | null;
    /** The client's own description: corrects a guessed "remote" (role-work-arrangement). */
    description?: string | null;
    created_at?: string | null;
    blueprint_status?: string | null;
    blueprint_generated_at?: string | null;
    /** positions.status; a submitted role is under review, not launching. */
    status?: string | null;
  };
  launch: Pick<RoleLaunchState, "stages" | "channels" | "firstCandidatesExpected" | "delayed"> | null;
  summary: BlueprintSummary | null;
  companyName?: string | null;
  /** blueprint_status values this page saw land, with the time it saw each. */
  observed?: Partial<Record<string, string>>;
  /**
   * The channels the role's sourcing plan names (blueprint.sourcing_plan.
   * channels). Each one not already a launch channel becomes a Planned node,
   * so every channel in the plan orbits the orb (spec 1), never twice.
   */
  planChannels?: readonly string[];
};

const WORK_MODEL: Record<string, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", on_site: "On-site" };

/** "00:09", "12:40", "2h 05m", "3d 4h" since the role was received. */
export function formatElapsed(fromIso: string | null | undefined, toIso: string | null | undefined): string | null {
  if (!fromIso || !toIso) return null;
  const a = Date.parse(fromIso);
  const b = Date.parse(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const s = Math.max(0, Math.floor((b - a) / 1000));
  if (s < 3600) return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
}

function stage(launch: LaunchSequenceInput["launch"], key: string): LaunchStage | undefined {
  return launch?.stages?.find((s) => s.key === key);
}

function toneFor(state: ChannelState): LogTone {
  if (state === "active") return "green";
  if (state === "preparing") return "blue";
  if (state === "paused" || state === "attention") return "amber";
  return "grey";
}

export function launchSequenceModel(input: LaunchSequenceInput): LaunchSequenceModel {
  const p = input.position;
  const status = String(p.blueprint_status ?? "not_started") || "not_started";
  const failed = status === "failed";
  const builtWithoutAnalysis = status === "none";
  const observed = input.observed ?? {};
  const observedRanks = Object.keys(observed).map((k) => BLUEPRINT_RANK[k] ?? -1);
  // A failed run: show the furthest step the page saw, else the first one.
  const rank = failed
    ? Math.max(1, ...observedRanks)
    : builtWithoutAnalysis
      ? 4
      : (BLUEPRINT_RANK[status] ?? 0);
  const blueprintDone = !failed && rank >= 4;

  const channelsStage = stage(input.launch, "channels");
  const briefStage = stage(input.launch, "brief");
  const qualityStage = stage(input.launch, "quality");
  const qualityDone = qualityStage?.state === "done";

  // ── Steps ────────────────────────────────────────────────────────────────
  const steps: LaunchSequenceModel["steps"] = LAUNCH_STEPS.map((label, i) => {
    if (i === 0) return { label, state: "done" as StepState };
    if (i <= 3) {
      const here: StepState = failed ? "attention" : "active";
      return { label, state: (i < rank ? "done" : i === rank ? here : "pending") as StepState };
    }
    if (failed || !blueprintDone) return { label, state: "pending" as StepState };
    const s = i === 4 ? channelsStage : qualityStage;
    return { label, state: (s?.state ?? "pending") as StepState };
  });

  // ── Channel nodes: launch.channels only ──────────────────────────────────
  const channels: LaunchChannel[] = input.launch?.channels ?? [];
  const nodes: LaunchNode[] = channels.map((c) => ({
    key: c.key,
    label: c.label,
    state: c.state,
    stateLabel: CHANNEL_STATE_LABEL[c.state] ?? c.state,
    evidence: c.evidence,
    beam: c.state === "active" ? "green" : c.state === "preparing" ? "blue" : null,
    countLine: channelCountLine(c),
  }));
  // Channels the plan names that have no record yet: Planned, no number.
  for (const label of extraPlanChannels(channels.map((c) => c.label), input.planChannels ?? [])) {
    nodes.push({
      key: `plan:${label.toLowerCase()}`,
      label,
      state: "planned",
      stateLabel: CHANNEL_STATE_LABEL.planned,
      evidence: "In your sourcing plan.",
      beam: null,
      countLine: null,
    });
  }
  const anyMoving = nodes.some((n) => n.beam !== null);

  // ── Mission log ──────────────────────────────────────────────────────────
  const created = p.created_at ?? null;
  const company = input.companyName?.trim() || "your company";
  const raw: Array<Omit<LaunchLogLine, "elapsed" | "stamp">> = [];
  raw.push({ key: "received", at: created, text: "Role received. Deep Search Radar is starting.", tone: "green", step: 0 });
  if (builtWithoutAnalysis) {
    raw.push({ key: "built", at: created, text: "Role blueprint built from the details you entered.", tone: "green", step: 3 });
  } else {
    if (rank >= 1) raw.push({ key: "analyzing_jd", at: observed.analyzing_jd ?? null, text: "Reading your job description", tone: "blue", step: 1 });
    if (rank >= 2)
      raw.push({
        key: "researching_company",
        at: observed.researching_company ?? null,
        text: `Reviewing public information about ${company}`,
        tone: "blue",
        step: 2,
      });
    if (rank >= 3)
      raw.push({
        key: "drafting_blueprint",
        at: observed.drafting_blueprint ?? null,
        text: "Drafting your role blueprint and screening questions",
        tone: "blue",
        step: 3,
      });
    if (blueprintDone) {
      const at = p.blueprint_generated_at ?? observed.ready ?? null;
      const sum = input.summary;
      if (sum && sum.mustHaves > 0) {
        const q = sum.screeningQuestions > 0
          ? ` and drafted ${sum.screeningQuestions} screening ${sum.screeningQuestions === 1 ? "question" : "questions"}`
          : "";
        raw.push({
          key: "found",
          at,
          text: `Found ${sum.mustHaves} ${sum.mustHaves === 1 ? "must-have" : "must-haves"}${q}`,
          tone: "green",
          step: 3,
        });
      }
      raw.push({ key: "ready", at, text: "Role blueprint ready.", tone: "green", step: 3 });
    }
  }
  if (failed) {
    raw.push({
      key: "failed",
      at: observed.failed ?? null,
      text: "Handed to a TaaSFlow specialist, who will finish preparing your role.",
      tone: "amber",
      step: Math.min(rank, 3),
    });
  }
  if (blueprintDone && briefStage?.state === "done") {
    raw.push({ key: "brief", at: briefStage.at, text: "Role blueprint confirmed.", tone: "green", step: 3 });
  }
  if (blueprintDone) {
    for (const c of channels) {
      if (c.state === "planned") continue;
      raw.push({ key: `channel:${c.key}`, at: c.at, text: `${c.label}: ${c.evidence}`, tone: toneFor(c.state), step: 4, channelKey: c.key });
    }
    // The chips already name every channel: the log counts them, so no
    // channel name appears twice on the page (spec 1).
    const planned = nodes.filter((n) => n.state === "planned").length;
    if (planned > 0) {
      raw.push({
        key: "planned",
        at: null,
        text: `${planned} ${planned === 1 ? "channel" : "channels"} added to the plan`,
        tone: "grey",
        step: 4,
      });
    }
    if (qualityDone) {
      raw.push({ key: "quality", at: qualityStage?.at ?? null, text: "Quality check passed.", tone: "green", step: 5 });
    }
  }

  // Keep the logical order, but let timed lines settle by time. An untimed
  // line sorts with the line before it.
  let last = created ?? "";
  const ordered = raw
    .map((l, i) => {
      if (l.at) last = l.at;
      return { l, i, sortAt: l.at ?? last };
    })
    .sort((a, b) => (a.sortAt < b.sortAt ? -1 : a.sortAt > b.sortAt ? 1 : a.i - b.i))
    .map(({ l }) => ({ ...l, elapsed: formatElapsed(created, l.at) }));
  const zoneForStamp = getWorkspaceTimezone();
  const createdMs = created ? Date.parse(created) : NaN;
  const longRun = ordered.some((l) => l.at && Number.isFinite(createdMs) && Date.parse(l.at) - createdMs >= 3600_000);
  const log: LaunchLogLine[] = ordered.map((l) => ({
    ...l,
    // A clock time like every other log ("14:05"), not seconds since the
    // start ("00:31" read as a timer; QA 18 Dec, finding 6).
    stamp: !l.at ? null : longRun ? formatShortDayMonth(l.at, "", zoneForStamp) || null : formatTime(l.at, "", zoneForStamp) || null,
  }));

  // ── Headline, action, expected ───────────────────────────────────────────
  const zone = getWorkspaceTimezone();
  const exp = input.launch?.firstCandidatesExpected ?? null;
  const expDay = exp ? `${formatWeekday(exp, "", zone)} ${formatShortDayMonth(exp, "", zone)}`.trim() : "";
  const firstStage = stage(input.launch, "first_expected");
  const deliveredFirst = firstStage?.state === "done";
  const expected = deliveredFirst
    ? firstStage?.at
      ? `First candidates delivered ${formatWeekday(firstStage.at, "", zone)} ${formatShortDayMonth(firstStage.at, "", zone)}.`.replace(/\s+/g, " ")
      : "First candidates delivered."
    : exp
    ? input.launch?.delayed
      ? `First candidates were expected ${expDay}.`
      : `First candidates expected ${expDay}.`
    : null;

  // A role already live (or closed) is not "deploying": say what is true now.
  const liveStage = stage(input.launch, "live");
  const isLive = liveStage?.state === "done" && liveStage.label === "Role live";
  const isClosed = liveStage?.state === "done" && liveStage.label === "Role closed";
  const liveDay = isLive && liveStage?.at ? `${formatShortDayMonth(liveStage.at, "", zone)}`.trim() : "";

  // A role still waiting for our review is not launching yet (F-30/F-31).
  const underReview = !isLive && !isClosed && REVIEW_STATUSES.has(String(p.status ?? ""));

  let headline: string;
  if (failed) headline = "Handed to a TaaSFlow specialist";
  else if (isClosed) headline = "This search is closed.";
  else if (isLive) headline = liveDay ? `Deep Search Radar has been running since ${liveDay}.` : "Deep Search Radar is running.";
  else if (underReview) headline = UNDER_REVIEW_HEADLINE;
  else if (qualityDone) headline = "Your agents are deploying.";
  else if (blueprintDone && anyMoving) headline = "Deploying your agents across every channel…";
  else if (blueprintDone && briefStage?.state !== "done") headline = "Your role blueprint is ready.";
  else if (blueprintDone) headline = "Planning your channel mix…";
  else if (rank === 3) headline = "Drafting your role blueprint…";
  else if (rank === 2) headline = `Reviewing public information about ${company}…`;
  else if (rank === 1) headline = "Reading your job description…";
  else headline = "Deep Search Radar is starting…";

  const action: LaunchSequenceModel["action"] = qualityDone
    ? { label: "Open my workspace", to: "/client" }
    : blueprintDone && briefStage?.state !== "done"
      ? { label: "Review your role blueprint", to: "/client/positions/$id", params: { id: p.id } }
      : null;

  const where = [
    p.location?.trim(),
    roleWorkArrangementLabel({ work_model: p.work_model, description: p.description }) || WORK_MODEL[String(p.work_model ?? "")],
  ]
    .filter(Boolean)
    .join(", ");
  const roleLine = [p.title?.trim(), where, input.companyName?.trim()].filter(Boolean).join(" · ");

  return {
    phase: failed ? "failed" : qualityDone ? "done" : "running",
    eyebrow: isLive || isClosed ? LIVE_EYEBROW : underReview ? REVIEW_EYEBROW : LAUNCH_EYEBROW,
    headline,
    roleLine,
    sub: underReview && !failed ? UNDER_REVIEW_SUB : null,
    reviewNote: underReview && !failed && headline !== UNDER_REVIEW_HEADLINE ? REVIEW_SENTENCE : null,
    orb: failed ? "attention" : qualityDone ? "done" : "working",
    steps,
    log,
    nodes,
    done: qualityDone,
    action,
    expected,
    shouldPoll: !failed && !qualityDone,
  };
}

/**
 * Replay timing: the gap before each line, from the records' own times.
 * `speed` 1 plays real gaps; the demo replay uses 10. Long gaps (a quality
 * check days later) are shortened to `maxMs` so a call never stalls, and
 * lines with no time get `untimedMs`.
 */
export function replayDelays(
  log: ReadonlyArray<Pick<LaunchLogLine, "at">>,
  opts: { speed: number; minMs?: number; maxMs?: number; untimedMs?: number },
): number[] {
  const { speed, minMs = 350, maxMs = 2500, untimedMs = 700 } = opts;
  let prev: number | null = null;
  return log.map((l) => {
    const t = l.at ? Date.parse(l.at) : NaN;
    let d = untimedMs;
    if (Number.isFinite(t) && prev != null) d = (t - prev) / Math.max(1, speed);
    if (Number.isFinite(t)) prev = t;
    return Math.round(Math.min(maxMs, Math.max(minMs, d)));
  });
}

/** "15 matched", "1 application"; null when the channel has no real count. Pure. */
export function channelCountLine(c: Pick<LaunchChannel, "count" | "countLabel">): string | null {
  const n = c.count;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  const label = (c.countLabel ?? "").trim();
  return label ? `${Math.floor(n).toLocaleString("en-GB")} ${label}` : Math.floor(n).toLocaleString("en-GB");
}

/** How long refinement takes, in the words the launch brief uses (part F). */
export const REFINEMENT_LINE = "Refinement — about 12 hours.";

/**
 * The calm card beside the mission log (QA 18 Dec round 3, part F): what
 * happens next and when, from the offer's own promise
 * (FIRST_SHORTLIST_BUSINESS_DAYS). Null once the search is live, closed or
 * handed to a specialist: then the log and the headline say what is true.
 * Pure.
 */
export function launchTimingLines(input: {
  model: Pick<LaunchSequenceModel, "phase" | "eyebrow">;
  briefApproved: boolean;
  shortlistBusinessDays: number;
}): string[] | null {
  if (input.model.phase === "failed" || input.model.eyebrow === LIVE_EYEBROW) return null;
  const days = Math.max(1, Math.floor(input.shortlistBusinessDays));
  return [
    REFINEMENT_LINE,
    `First shortlist within ${days} business ${days === 1 ? "day" : "days"} of an approved brief.`,
    input.briefApproved
      ? "Outreach is starting on the right channels."
      : "Outreach starts on the right channels after your brief is approved.",
  ];
}
