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
 *     (delivered_at), best score first, 🦄 for 95+.
 *   - New messages: messages after the last visit that someone else sent,
 *     one line per conversation.
 *   - Moved stage: stage changes recorded after the last visit by Deep Search
 *     Radar or a teammate (never your own), for candidates you can see,
 *     one line per candidate, read with today's stage.
 *   - Roles: a role approved or gone live after the last visit.
 *   At most five lines show; "See all activity" lists the rest. No line is a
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
  at: string;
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
}): AwayModel {
  const { since } = input;
  if (since == null || !Number.isFinite(since)) return { state: "hidden", lines: [], since: null };
  const dismissed = input.dismissedAt != null && Number.isFinite(input.dismissedAt) ? input.dismissedAt : null;
  const cutoff = dismissed != null && dismissed > since ? dismissed : since;

  const visible = input.candidates.filter((c) => c.published !== false);
  const byMatch = new Map(visible.map((c) => [c.match_id, c]));

  // 1. New on your shortlist: 🦄 first, then best score, then newest.
  const fresh = visible
    .filter((c) => after(c.delivered_at, cutoff))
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
  const messageLines: AwayLine[] = [...byThread.entries()].map(([key, list]) => {
    const senders = [...new Set(list.map((m) => m.sender_name?.trim()).filter((s): s is string => !!s))];
    const from = senders.length === 1 ? ` from ${senders[0]}` : "";
    return {
      id: `m:${key}`,
      kind: "message",
      at: list[0].created_at,
      text: `${list.length === 1 ? "New message" : "New messages"}${from}`,
      context: null,
      score: null,
      unicorn: false,
      link: list[0].conversation_id
        ? { to: "/client/conversations/$conversationId", params: { conversationId: list[0].conversation_id } }
        : { to: "/client/conversations" },
    };
  });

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
      seen.add(id);
      stageLines.push({
        id: `s:${id}`,
        kind: "stage",
        at: e.created_at,
        text:
          c.stage === "not_moving_forward"
            ? `${c.candidate.display_name} is not moving forward`
            : `${c.candidate.display_name} moved to ${input.stageLabel(c.stage)}`,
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
