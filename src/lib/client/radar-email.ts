/**
 * Phase 7 · Radar emails (build spec 9B). Pure wording and links.
 *
 * Rules (John's brief and spec Phase 7):
 *  - Who receives what, and when, does not change: these functions only
 *    reword an email that is already being sent.
 *  - Only workspaces with the client experience switch on get this voice;
 *    every other workspace keeps today's emails word for word.
 *  - Facts only from the record the email is already built from. No count is
 *    added that today's email does not already have.
 *  - One button, into Screen 7 (the scoring reveal).
 */
export const RADAR_EMAIL_EYEBROW = "Deep Search Radar";

/** Events whose client email becomes a Radar email (new candidates). */
export const RADAR_EMAIL_EVENTS: ReadonlySet<string> = new Set(["candidate_published", "shortlist_ready"]);

/**
 * Screen 7 link. `since` is when the reveal starts counting: for one new
 * candidate, an hour before the email goes out; for the digest, the start of
 * the week. Candidates the reader has already watched are skipped there.
 */
export function revealPath(orgId: string | null | undefined, sinceMs: number): string {
  const q = new URLSearchParams();
  if (orgId) q.set("org", orgId);
  if (Number.isFinite(sinceMs) && sinceMs > 0) q.set("since", String(Math.floor(sinceMs)));
  const s = q.toString();
  return `/client/candidates/reveal${s ? `?${s}` : ""}`;
}

export const NEW_CANDIDATE_LOOKBACK_MS = 60 * 60 * 1000;

export function radarNotificationEmail(n: {
  event_type: string;
  title: string;
  body: string | null;
  organization_id: string | null;
  nowMs: number;
}): { title: string; body: string; context: string; actionLabel: string; actionPath: string } | null {
  if (!RADAR_EMAIL_EVENTS.has(n.event_type)) return null;
  const shortlist = n.event_type === "shortlist_ready";
  return {
    title: shortlist ? "Deep Search Radar has your shortlist ready" : "Deep Search Radar found a new candidate for you",
    body: shortlist
      ? "Every candidate on it was checked against your must-haves. Watch how each one scored, with the evidence, then decide."
      : "I've scored them against your must-haves. Watch the assessment play back with the evidence, then decide.",
    // Today's notification wording stays in the email as the plain fact line.
    context: [n.title, n.body].filter((x) => x && x.trim()).join(" · "),
    actionLabel: "Watch the scoring reveal",
    actionPath: revealPath(n.organization_id, n.nowMs - NEW_CANDIDATE_LOOKBACK_MS),
  };
}

/** Digest headline and button, from the role lines the digest already has. */
export function digestRadar(
  roles: ReadonlyArray<{ title: string; newCandidates: number }>,
  orgId: string,
  weekStartMs: number,
): { headline: string; subject: string; buttonLabel: string; buttonPath: string } {
  const total = roles.reduce((s, r) => s + Math.max(0, r.newCandidates || 0), 0);
  const withNew = roles.filter((r) => r.newCandidates > 0).sort((a, b) => b.newCandidates - a.newCandidates);
  let headline: string;
  if (total === 0) {
    headline = "Deep Search Radar kept searching this week. No new candidates yet.";
  } else if (withNew.length === 1) {
    headline = `${total} new candidate${total === 1 ? "" : "s"} for ${withNew[0].title} this week.`;
  } else {
    const others = withNew.length - 1;
    headline = `${total} new candidates this week, led by ${withNew[0].title} and ${others} other role${others === 1 ? "" : "s"}.`;
  }
  return {
    headline,
    subject: total === 0 ? "Deep Search Radar · your week" : `Deep Search Radar · ${headline.replace(/\.$/, "")}`,
    buttonLabel: total === 0 ? "Open your workspace" : "Watch them in the scoring reveal",
    buttonPath: total === 0 ? `/client${orgId ? `?org=${encodeURIComponent(orgId)}` : ""}` : revealPath(orgId, weekStartMs),
  };
}

/**
 * Reads the switch for one workspace. Fails closed: a missing column (the
 * migration not yet applied) or any read error means today's emails.
 */
export async function orgUsesRadarVoice(
  admin: { from: (t: string) => any },
  orgId: string | null | undefined,
  cache?: Map<string, boolean>,
): Promise<boolean> {
  if (!orgId) return false;
  if (cache?.has(orgId)) return cache.get(orgId)!;
  let on = false;
  try {
    const { data, error } = await admin.from("organizations").select("client_experience_v2").eq("id", orgId).maybeSingle();
    on = !error && (data as { client_experience_v2?: unknown } | null)?.client_experience_v2 === true;
  } catch {
    on = false;
  }
  cache?.set(orgId, on);
  return on;
}
