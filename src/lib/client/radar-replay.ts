/**
 * Radar replay (wave 5): how a live role's search unfolded, played back in
 * about ten seconds on the role page's Radar card.
 *
 * Every event here is a stored record with its own stored timestamp: the
 * role's own dates, each search channel's start, applications, the approved
 * assessment of each candidate the client can see, and their stage moves.
 * Nothing is estimated, interpolated or counted from anything else. A record
 * without a timestamp is left out rather than given one.
 */
import { UNICORN_SCORE } from "@/lib/scoring/bands";
import { formatDate, formatDateTime, formatShortDayMonth, getWorkspaceTimezone } from "@/lib/format/datetime";

export type ReplayKind =
  | "submitted"
  | "approved"
  | "live"
  | "channel"
  | "applicants"
  | "scored"
  | "shortlisted"
  | "interview"
  | "offer"
  | "hired";

export type ReplayEvent = {
  key: string;
  kind: ReplayKind;
  /** The stored timestamp, as recorded. */
  at: string;
  atMs: number;
  text: string;
  /** Published score of the candidate (shortlist and later moves only). */
  score?: number | null;
  unicorn?: boolean;
};

export type ReplayInput = {
  position: {
    created_at?: string | null;
    submitted_at?: string | null;
    approved_at?: string | null;
    published_at?: string | null;
  };
  /** Search channels as the launch panel lists them (only those with a time count). */
  channels?: Array<{ key: string; label: string; at: string | null; state?: string | null }>;
  /** created_at of each real application for the role. */
  applications?: Array<string | null | undefined>;
  /**
   * Candidates the client can see, with their published score and the stage
   * (pipeline lane) they hold TODAY. A stage move past today's stage was
   * reversed later, so it is not replayed (see `stageCap`).
   */
  candidates?: Array<{ matchId: string; name: string | null; score: number | null; stage?: string | null }>;
  /** When each visible candidate's approved assessment finished. */
  scored?: Array<{ matchId: string; at: string | null | undefined }>;
  /** Stage moves of visible candidates. */
  stages?: Array<{ matchId: string; toStage: string; at: string | null | undefined }>;
};

/** Fewer real events than this and there is nothing worth replaying. */
export const REPLAY_MIN_EVENTS = 3;

/** Order for records that share one timestamp (the role before its channels…). */
const KIND_ORDER: Record<ReplayKind, number> = {
  submitted: 0,
  approved: 1,
  live: 2,
  channel: 3,
  applicants: 4,
  scored: 5,
  shortlisted: 6,
  interview: 7,
  offer: 8,
  hired: 9,
};

/** The rim labels, in the order a search reaches them. */
export const REPLAY_LABELS: Array<{ label: string; kinds: ReplayKind[] }> = [
  { label: "Role live", kinds: ["approved", "live"] },
  { label: "Channels", kinds: ["channel"] },
  { label: "Applicants", kinds: ["applicants"] },
  { label: "Scored", kinds: ["scored"] },
  { label: "Shortlist", kinds: ["shortlisted"] },
  { label: "Interviews", kinds: ["interview", "offer", "hired"] },
];

function ms(v: string | null | undefined): number | null {
  if (typeof v !== "string" || v === "") return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** UTC calendar day, so grouping does not depend on where the code runs. */
function dayKey(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

/** "Ana Silva · 96 🦄", "Ana Silva · 82", or just the name. */
export function candidateLabel(name: string | null, score: number | null | undefined): string {
  const who = name && name.trim() ? name.trim() : "A candidate";
  if (score == null || !Number.isFinite(score)) return who;
  const s = Math.round(score);
  return `${who} · ${s}${s >= UNICORN_SCORE ? " 🦄" : ""}`;
}

/**
 * Many records of one kind on one day read as one line with the real count
 * ("3 new applicants"), stamped with the first of them.
 */
function groupByDay(
  times: number[],
  kind: ReplayKind,
  text: (n: number, first: boolean) => string,
): ReplayEvent[] {
  const sorted = [...times].sort((a, b) => a - b);
  const groups = new Map<string, number[]>();
  for (const t of sorted) {
    const k = dayKey(t);
    const g = groups.get(k);
    if (g) g.push(t);
    else groups.set(k, [t]);
  }
  let first = true;
  const out: ReplayEvent[] = [];
  for (const [day, g] of groups) {
    out.push({
      key: `${kind}:${day}`,
      kind,
      at: new Date(g[0]).toISOString(),
      atMs: g[0],
      text: text(g.length, first),
    });
    first = false;
  }
  return out;
}

const STAGE_KIND: Record<string, ReplayKind> = {
  shortlisted: "shortlisted",
  interview_process: "interview",
  offer: "offer",
  hired: "hired",
};

/** How far along the pipeline each stage is (only the forward stages). */
const STAGE_RANK: Record<string, number> = {
  new: 0,
  sourced: 0,
  screening: 0,
  in_review: 0,
  delivered: 0,
  shortlisted: 1,
  interview_process: 2,
  offer: 3,
  hired: 4,
};

/**
 * The furthest stage milestone the replay may play for a candidate, from the
 * stage they hold today. The replay never claims what is not true now: a hire
 * later taken back to Offer plays up to Offer only, and someone moved back to
 * the delivered list plays no shortlist.
 *
 * A candidate who left the pipeline (not moving forward, withdrawn, on hold)
 * really did reach the stages they reached, so those still play, but never
 * "Hired": a hire is only claimed for someone who is hired today. With no
 * current stage known nothing is capped.
 */
export function stageCap(currentStage: string | null | undefined): number {
  if (currentStage == null || currentStage === "") return STAGE_RANK.hired;
  const rank = STAGE_RANK[currentStage];
  return rank != null ? rank : STAGE_RANK.offer;
}

/** The role's real history, oldest first. */
export function buildReplayTimeline(input: ReplayInput): ReplayEvent[] {
  const events: ReplayEvent[] = [];
  const push = (e: Omit<ReplayEvent, "atMs" | "at"> & { at: string | null | undefined }) => {
    const t = ms(e.at);
    if (t == null) return;
    events.push({ ...e, at: e.at as string, atMs: t });
  };

  const p = input.position;
  push({ key: "submitted", kind: "submitted", at: p.submitted_at ?? p.created_at, text: "Role sent to TaaSFlow" });
  push({ key: "approved", kind: "approved", at: p.approved_at, text: "Role approved" });
  // The same moment recorded twice is one event, not two.
  if (!(p.published_at && p.approved_at && ms(p.published_at) === ms(p.approved_at))) {
    push({ key: "live", kind: "live", at: p.published_at, text: "Role went live" });
  } else {
    const approved = events.find((e) => e.kind === "approved");
    if (approved) approved.text = "Role approved and live";
  }

  for (const c of input.channels ?? []) {
    if (c.state === "planned") continue;
    push({ key: `channel:${c.key}`, kind: "channel", at: c.at, text: `Channel opened: ${c.label}` });
  }

  const appTimes = (input.applications ?? []).map(ms).filter((t): t is number => t != null);
  events.push(
    ...groupByDay(appTimes, "applicants", (n, first) =>
      first && n === 1 ? "First applicant arrived" : plural(n, "new applicant", "new applicants"),
    ),
  );

  // Only candidates the client can see: a record for anyone else is dropped.
  const visible = new Map((input.candidates ?? []).map((c) => [c.matchId, c]));
  const scoredTimes = (input.scored ?? [])
    .filter((s) => visible.has(s.matchId))
    .map((s) => ms(s.at))
    .filter((t): t is number => t != null);
  events.push(...groupByDay(scoredTimes, "scored", (n) => `${plural(n, "candidate", "candidates")} scored`));

  // One line per candidate per stage: the first time they reached it.
  // Only up to the stage each candidate holds today: a later move that was
  // reversed (a hire taken back to Offer) is not replayed as if it stood.
  const firstMove = new Map<string, { matchId: string; kind: ReplayKind; t: number; at: string }>();
  for (const s of input.stages ?? []) {
    const kind = STAGE_KIND[s.toStage];
    const t = ms(s.at);
    if (!kind || t == null || !visible.has(s.matchId)) continue;
    if (STAGE_RANK[s.toStage] > stageCap(visible.get(s.matchId)!.stage)) continue;
    const k = `${kind}:${s.matchId}`;
    const prev = firstMove.get(k);
    if (!prev || t < prev.t) firstMove.set(k, { matchId: s.matchId, kind, t, at: s.at as string });
  }
  for (const [k, m] of firstMove) {
    const c = visible.get(m.matchId)!;
    const who = candidateLabel(c.name, c.score);
    const text =
      m.kind === "shortlisted"
        ? `Shortlisted: ${who}`
        : m.kind === "interview"
          ? `Interview: ${who}`
          : m.kind === "offer"
            ? `Offer: ${who}`
            : `Hired: ${who}`;
    events.push({
      key: k,
      kind: m.kind,
      at: m.at,
      atMs: m.t,
      text,
      score: c.score,
      unicorn: c.score != null && Math.round(c.score) >= UNICORN_SCORE,
    });
  }

  return events.sort((a, b) => a.atMs - b.atMs || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.key.localeCompare(b.key));
}

export type ReplayAvailability = "none" | "too_little" | "ready";

export function replayAvailability(events: ReplayEvent[]): ReplayAvailability {
  if (events.length === 0) return "none";
  if (events.length < REPLAY_MIN_EVENTS) return "too_little";
  // Everything at one instant is not a story either.
  if (events[events.length - 1].atMs === events[0].atMs) return "too_little";
  return "ready";
}

/** 8 s for a short history, up to 12 s for a long one. */
export function playbackDuration(count: number): number {
  return Math.min(12_000, Math.max(8_000, 8_000 + Math.max(0, count - 5) * 200));
}

export const PLAYBACK_LEAD_MS = 400;
export const PLAYBACK_TAIL_MS = 800;

/**
 * Where each event lands in playback (ms from the start). Half real time,
 * half order: a quiet month still reads as a gap, and ten things on one
 * afternoon still play one after another. Never decreasing.
 */
export function playbackOffsets(atMs: number[], durationMs: number): number[] {
  const n = atMs.length;
  if (n === 0) return [];
  const usable = Math.max(0, durationMs - PLAYBACK_LEAD_MS - PLAYBACK_TAIL_MS);
  if (n === 1) return [PLAYBACK_LEAD_MS];
  const t0 = atMs[0];
  const span = atMs[n - 1] - t0;
  return atMs.map((t, i) => {
    const byTime = span > 0 ? (t - t0) / span : i / (n - 1);
    const byOrder = i / (n - 1);
    return Math.round(PLAYBACK_LEAD_MS + usable * (0.5 * byTime + 0.5 * byOrder));
  });
}

/** How many events have played by playback time t. */
export function shownAt(offsets: number[], t: number): number {
  let k = 0;
  while (k < offsets.length && offsets[k] <= t) k += 1;
  return k;
}

/**
 * The real moment playback time t stands for, read between the two events
 * around it (for the date in the radar's centre).
 */
export function realTimeAt(atMs: number[], offsets: number[], t: number): number | null {
  const n = atMs.length;
  if (n === 0) return null;
  if (t <= offsets[0]) return atMs[0];
  if (t >= offsets[n - 1]) return atMs[n - 1];
  for (let i = 1; i < n; i += 1) {
    if (t <= offsets[i]) {
      const a = offsets[i - 1];
      const b = offsets[i];
      const f = b > a ? (t - a) / (b - a) : 1;
      return Math.round(atMs[i - 1] + f * (atMs[i] - atMs[i - 1]));
    }
  }
  return atMs[n - 1];
}

/** Ring for each kind: later in a search sits closer to the centre. */
const RING: Record<ReplayKind, number> = {
  submitted: 40,
  approved: 40,
  live: 40,
  channel: 38,
  applicants: 32,
  scored: 25,
  shortlisted: 17,
  interview: 11,
  offer: 8,
  hired: 6,
};

/**
 * Where each rim label sits, in degrees clockwise from 3 o'clock (same order
 * as REPLAY_LABELS; the panel's label spots are drawn at these angles).
 */
export const REPLAY_LABEL_ANGLES = [-90, -32, 32, 90, 148, 212];

/** The rim label a kind of event belongs to (the role being sent sits with "Role live"). */
export function replayLabelIndex(kind: ReplayKind): number {
  const i = REPLAY_LABELS.findIndex((l) => l.kinds.includes(kind));
  return i >= 0 ? i : 0;
}

/** Half the width of a label's sector, in degrees: blips stay well clear of the next label. */
export const BLIP_SECTOR_HALF = 24;

/**
 * A blip's fixed spot on the radar (% of the disc), from its order alone, in
 * the sector of its own rim label: a blip only ever lights beside the label
 * whose event just played, never beside one that has not played yet.
 */
export function blipPosition(index: number, kind: ReplayKind): { top: string; left: string } {
  // Golden-ratio steps spread the blips of one sector without stacking them.
  const f = (index * 0.6180339887) % 1;
  const g = (index * 0.7548776662) % 1;
  const deg = REPLAY_LABEL_ANGLES[replayLabelIndex(kind)] + (f * 2 - 1) * BLIP_SECTOR_HALF;
  const angle = (deg * Math.PI) / 180;
  const r = Math.max(4, RING[kind] + (g * 2 - 1) * (RING[kind] >= 25 ? 5 : 2));
  const left = 50 + r * Math.cos(angle);
  const top = 50 + r * Math.sin(angle);
  return { top: `${top.toFixed(1)}%`, left: `${left.toFixed(1)}%` };
}

/** "4 Sep 2026": the app's standard date, in the workspace's time zone. */
export function formatReplayStamp(atMs: number, timeZone: string = getWorkspaceTimezone()): string {
  return formatDate(atMs, "", timeZone);
}

/** "4 Sep 2026, 00:20 UTC": the full moment, for the line's tooltip and the scrubber. */
export function formatReplayMoment(atMs: number, timeZone: string = getWorkspaceTimezone()): string {
  return formatDateTime(atMs, "", timeZone);
}

/** "4 Sep" for the radar's centre. */
export function formatReplayDay(atMs: number, timeZone: string = getWorkspaceTimezone()): string {
  return formatShortDayMonth(atMs, "", timeZone);
}
