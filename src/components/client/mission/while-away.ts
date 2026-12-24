/**
 * "While you were away" (wave 5 · Overview). Pure rules, tested in node.
 *
 * Last visit
 *   Nothing on the server records when a client last looked at the Overview
 *   (auth's last_sign_in_at moves only on a fresh sign-in, notification read
 *   times only when the bell is opened, audit_events records changes, not
 *   visits). So the visit is kept in this browser, per user and workspace:
 *   written when the user leaves the Overview (or the tab), and frozen for
 *   the rest of the browser session so coming back to the Overview from a
 *   candidate does not wipe the list. A device that has no per-user record
 *   yet falls back to the Overview's older per-workspace record.
 *
 * What changed (every line is a stored record the page already loaded)
 *   - New on your shortlist: candidates shared with you after the last visit
 *     (delivered_at) that are still waiting at the shortlist / review stage,
 *     best score first, 🦄 for 95+. One shared since then that has already
 *     moved on (interview, offer, hired…) is said by its real stage instead,
 *     never as "new on your shortlist" (wave 5 live QA).
 *   - New messages: messages after the last visit that someone else sent,
 *     one line per conversation, always naming who sent them (a thread with
 *     no sender name on record gets no line).
 *   - Moved stage: stage changes recorded after the last visit by Deep Search
 *     Radar or a teammate (never your own), for candidates you can see,
 *     one line per candidate, read with today's stage and dated by the first
 *     recorded move into that stage (the date the Radar replay shows). A move
 *     into today's stage from before the last visit is not listed; a line
 *     with no recorded move shows no date rather than a wrong one.
 *   - Roles: a role approved or gone live after the last visit.
 *   At most five lines show; "Show all N" lists the rest in place. No line is a
 *   count we cannot show a record for.
 *
 * Nothing changed
 *   One calm line ("Nothing new since your last visit, 3 hours ago."), and
 *   only when that visit is at least an hour old: a few minutes away is not
 *   "away", and repeating the line on every click home would be noise.
 *
 * Got it
 *   Stores the moment; the card then hides until something newer happens.
 */

export const AWAY_MAX_LINES = 5;
/** Shorter absences than this get no "nothing new" line. */
export const AWAY_CALM_MIN_MS = 60 * 60 * 1000;

export type AwayCandidate = {
  match_id: string;
  delivered_at: string | null;
  published?: boolean;
  stage?: string | null;
  score: number | null;
  unicorn?: boolean;
  position: { id: string; title: string } | null;
  candidate: { display_name: string };
};

export type AwayEvent = {
  id: string | number;
  action: string;
  created_at: string;
  entity_id?: string | null;
  /** True when this user made the change (from the loader, never an id). */
  by_you?: boolean;
};

export type AwayMessage = {
  id: string | number;
  created_at: string;
  sender_name?: string | null;
  mine?: boolean;
  conversation_id?: string | null;
};

export type AwayLink =
  | { to: "/client/candidates/$id"; params: { id: string } }
  | { to: "/client/positions/$id"; params: { id: string } }
  | { to: "/client/conversations/$conversationId"; params: { conversationId: string } }
  | { to: "/client/conversations"; params?: undefined };

export type AwayLine = {
  id: string;
  kind: "candidate" | "message" | "stage" | "role";
  /** When it happened; null for a stage line whose move into the stage has no recorded date. */
  at: string | null;
  text: string;
  /** Small trailing context, usually the role. */
  context: string | null;
  score: number | null;
  unicorn: boolean;
  link: AwayLink;
};

export type AwayModel =
  | { state: "hidden"; lines: []; since: number | null }
  | { state: "nothing-new"; lines: []; since: number }
  | { state: "changes"; lines: AwayLine[]; since: number; newCandidates: number };

/** Moves we list as "moved stage". Your own and feedback-only events are not. */
const STAGE_ACTIONS = new Set([
  "candidate_match.stage_changed",
  "client.shortlist",
  "client.request_interview",
  "client.offer",
  "client.hire",
  "client.not_moving_forward",
]);
/** Stages at which a newly shared candidate is still "new on your shortlist". */
const SHORTLIST_STAGES = new Set(["delivered", "shortlisted", "in_review"]);
const onShortlist = (stage: string | null | undefined) => !stage || SHORTLIST_STAGES.has(stage);

/** A candidate's stage as one plain sentence: "Ana moved to Offer". */
export function awayStageText(name: string, stage: string, label: string): string {
  if (stage === "not_moving_forward") return `${name} is not moving forward`;
  if (stage === "hired") return `${name} was hired`;
  if (stage === "withdrawn") return `${name} withdrew`;
  return `${name} moved to ${label}`;
}

/** "Maria", "Maria and João", "Maria, João and 2 others". */
export function sendersText(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} and ${rest === 1 ? "1 other" : `${rest} others`}`;
}

/** The expand control under the first five lines. */
export function awayMoreLabel(total: number, expanded: boolean): string {
  return expanded ? "Show fewer" : `Show all ${total}`;
}

const ROLE_ACTIONS: Record<string, (title: string) => string> = {
  "position.approved": (t) => `${t} was approved`,
  "position.activated": (t) => `${t} is live: the search has started`,
};

const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);
const after = (iso: string | null | undefined, cutoff: number) => {
  const t = ms(iso);
  return Number.isFinite(t) && t > cutoff;
};

export function whileAwayModel(input: {
  /** The previous visit (ms), or null when this device has never recorded one. */
  since: number | null;
  /** When the user last pressed "Got it" (ms), or null. */
  dismissedAt: number | null;
  now: number;
  candidates: readonly AwayCandidate[];
  events: readonly AwayEvent[];
  messages: readonly AwayMessage[];
  /** Role id → title, for role lines (roles the page loaded). */
  roleTitles: ReadonlyMap<string, string>;
  /** Today's stage wording for a candidate line. */
  stageLabel: (stage: string) => string;
  /**
   * Match id → the first recorded move into the stage the candidate holds
   * today (the Radar replay's moment, src/lib/client/stage-entry.ts).
   */
  stageEntered?: Readonly<Record<string, string>> | null;
}): AwayModel {
  const { since } = input;
  if (since == null || !Number.isFinite(since)) return { state: "hidden", lines: [], since: null };
  const dismissed = input.dismissedAt != null && Number.isFinite(input.dismissedAt) ? input.dismissedAt : null;
  const cutoff = dismissed != null && dismissed > since ? dismissed : since;

  const visible = input.candidates.filter((c) => c.published !== false);
  const byMatch = new Map(visible.map((c) => [c.match_id, c]));

  // 1. New on your shortlist: 🦄 first, then best score, then newest.
  const sharedSince = visible.filter((c) => after(c.delivered_at, cutoff));
  // Shared since the last visit but already past the shortlist: said by
  // their real stage below, never as "new on your shortlist".
  const movedOn = sharedSince.filter((c) => !onShortlist(c.stage));
  const fresh = sharedSince
    .filter((c) => onShortlist(c.stage))
    .sort(
      (a, b) =>
        Number(b.unicorn === true) - Number(a.unicorn === true) ||
        (b.score ?? -1) - (a.score ?? -1) ||
        ms(b.delivered_at) - ms(a.delivered_at),
    );
  const candidateLines: AwayLine[] = fresh.map((c) => {
    const score = typeof c.score === "number" && Number.isFinite(c.score) ? Math.round(c.score) : null;
    return {
      id: `c:${c.match_id}`,
      kind: "candidate",
      at: c.delivered_at!,
      text: `New on your shortlist: ${c.candidate.display_name}`,
      context: c.position?.title ?? null,
      score,
      unicorn: c.unicorn === true || (score != null && score >= 95),
      link: { to: "/client/candidates/$id", params: { id: c.match_id } },
    };
  });
  const listed = new Set(fresh.map((c) => c.match_id));

  // 2. Messages from someone else, one line per conversation (newest first).
  const byThread = new Map<string, AwayMessage[]>();
  for (const m of [...input.messages].sort((a, b) => ms(b.created_at) - ms(a.created_at))) {
    if (m.mine || !after(m.created_at, cutoff)) continue;
    const key = m.conversation_id ?? "general";
    byThread.set(key, [...(byThread.get(key) ?? []), m]);
  }
  const messageLines: AwayLine[] = [...byThread.entries()].flatMap(([key, list]): AwayLine[] => {
    const senders = [...new Set(list.map((m) => m.sender_name?.trim()).filter((s): s is string => !!s))];
    // Always say who wrote; a thread with no sender on record is left out.
    if (senders.length === 0) return [];
    return [{
      id: `m:${key}`,
      kind: "message",
      at: list[0].created_at,
      text: `${list.length === 1 ? "New message" : "New messages"} from ${sendersText(senders)}`,
      context: null,
      score: null,
      unicorn: false,
      link: list[0].conversation_id
        ? { to: "/client/conversations/$conversationId", params: { conversationId: list[0].conversation_id } }
        : { to: "/client/conversations" },
    }];
  });

  // A stage line is dated by the move INTO today's stage (wave 5 live QA:
  // "Helena was hired — 31 Jul" carried her shared date, "Tomás moved to
  // Offer — 4 Sep" a later, unrelated event). That move must be after the
  // last visit; with no recorded move the line carries no date at all.
  const enteredAt = (id: string): { known: boolean; at: string | null } => {
    const at = input.stageEntered?.[id];
    return at && Number.isFinite(ms(at)) ? { known: true, at } : { known: false, at: null };
  };

  // 3 and 4. Recorded changes, newest first, one line per candidate or role.
  const stageLines: AwayLine[] = [];
  const roleLines: AwayLine[] = [];
  const seen = new Set<string>();
  for (const e of [...input.events].sort((a, b) => ms(b.created_at) - ms(a.created_at))) {
    if (e.by_you || !after(e.created_at, cutoff) || !e.entity_id) continue;
    const id = String(e.entity_id);
    if (seen.has(id)) continue;
    if (STAGE_ACTIONS.has(e.action)) {
      // Only candidates this user can open; new ones are already listed above.
      const c = byMatch.get(id);
      if (!c || listed.has(id) || !c.stage) continue;
      const entered = enteredAt(id);
      // Moved into today's stage before the last visit: nothing new to say.
      if (entered.known && !after(entered.at, cutoff)) continue;
      seen.add(id);
      stageLines.push({
        id: `s:${id}`,
        kind: "stage",
        at: entered.at,
        text: awayStageText(c.candidate.display_name, c.stage, input.stageLabel(c.stage)),
        context: c.position?.title ?? null,
        score: null,
        unicorn: false,
        link: { to: "/client/candidates/$id", params: { id } },
      });
    } else if (ROLE_ACTIONS[e.action]) {
      const title = input.roleTitles.get(id);
      if (!title) continue;
      seen.add(id);
      roleLines.push({
        id: `r:${id}`,
        kind: "role",
        at: e.created_at,
        text: ROLE_ACTIONS[e.action](title),
        context: null,
        score: null,
        unicorn: false,
        link: { to: "/client/positions/$id", params: { id } },
      });
    }
  }

  // Shared since the last visit and already moved on, with no recorded move
  // listed above: one line with today's stage, dated by the move into it.
  for (const c of movedOn) {
    if (seen.has(c.match_id) || !c.stage) continue;
    const entered = enteredAt(c.match_id);
    if (entered.known && !after(entered.at, cutoff)) continue;
    seen.add(c.match_id);
    stageLines.push({
      id: `s:${c.match_id}`,
      kind: "stage",
      at: entered.at,
      text: awayStageText(c.candidate.display_name, c.stage, input.stageLabel(c.stage)),
      context: c.position?.title ?? null,
      score: null,
      unicorn: false,
      link: { to: "/client/candidates/$id", params: { id: c.match_id } },
    });
  }

  const lines = [...candidateLines, ...messageLines, ...stageLines, ...roleLines];
  if (lines.length > 0) return { state: "changes", lines, since, newCandidates: candidateLines.length };
  // Nothing new: one calm line, unless the visit was moments ago or the user
  // already said "Got it" since then.
  if (dismissed != null && dismissed > since) return { state: "hidden", lines: [], since };
  if (input.now - since < AWAY_CALM_MIN_MS) return { state: "hidden", lines: [], since };
  return { state: "nothing-new", lines: [], since };
}

/** The line shown when nothing changed. `ago` is "3 hours ago". */
export function nothingNewLine(ago: string): string {
  return `Nothing new since your last visit, ${ago}.`;
}

/**
 * No count here on purpose: the loader reads the latest few messages and
 * changes, so a total could undercount. The lines themselves are the record.
 */
export function awayHeadline(ago: string): string {
  return `Since your last visit, ${ago}`;
}

// ── Storage (per user and workspace, in this browser) ─────────────────────

type ReadStore = Pick<Storage, "getItem">;
type WriteStore = Pick<Storage, "getItem" | "setItem">;

export const lastVisitKey = (userId: string, orgId: string) => `client:lastVisit:${userId}:${orgId}`;
export const awayBaselineKey = (userId: string, orgId: string) => `client:awayBaseline:${userId}:${orgId}`;
export const awayDismissedKey = (userId: string, orgId: string) => `client:awayDismissed:${userId}:${orgId}`;

/** A stored ms timestamp, or null when missing, unreadable or nonsense. */
export function readStamp(store: ReadStore | null | undefined, key: string): number | null {
  try {
    const raw = store?.getItem(key);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function writeStamp(store: WriteStore | null | undefined, key: string, value: number): boolean {
  try {
    if (!store) return false;
    store.setItem(key, String(Math.round(value)));
    return true;
  } catch {
    return false;
  }
}

/**
 * The "since" for this browser session: the one already chosen this session,
 * else this user's last recorded visit, else the workspace's older record.
 * Never a time in the future.
 */
export function resolveSince(input: {
  sessionBaseline: number | null;
  lastVisit: number | null;
  legacyOrgLastSeen: number | null;
  now: number;
}): number | null {
  const pick = input.sessionBaseline ?? input.lastVisit ?? input.legacyOrgLastSeen;
  if (pick == null || !Number.isFinite(pick) || pick <= 0 || pick > input.now) return null;
  return pick;
}
