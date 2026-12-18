/**
 * The launch page's living orb (QA 18 Dec round 3, spec 1): every channel in
 * the role's sourcing plan orbits the orb as a chip. Pure, so the merge, the
 * de-duplication and the orbit maths are testable without a browser.
 *
 * The rule: a chip is a channel the role really has. Its state and count come
 * from the launch record (computeRoleLaunchState); a channel the blueprint's
 * sourcing plan names but that has no record yet is shown as Planned, with no
 * number. Nothing is invented, and no channel name appears twice.
 */
import type { ChannelState } from "@/lib/role-launch";

/** The three looks a chip can have: grey (planned), blue (active), amber (paused). */
export type OrbitTone = "planned" | "active" | "paused";

/** Chip look for a channel state. "Preparing" and "finished" read as planned (grey). */
export function orbitTone(state: ChannelState | string): OrbitTone {
  if (state === "active") return "active";
  if (state === "paused" || state === "attention") return "paused";
  return "planned";
}

/** The channels the blueprint's sourcing plan names, cleaned. Never throws. */
export function planChannelsFromBlueprint(blueprint: unknown): string[] {
  const bp = (blueprint ?? {}) as { sourcing_plan?: { channels?: unknown } };
  const raw = bp?.sourcing_plan?.channels;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is string => typeof c === "string")
    .map((c) => c.replace(/\s+/g, " ").trim())
    .filter((c) => c.length > 0 && c.length <= 80);
}

/**
 * Words that say which family a channel belongs to. Two names in the same
 * family are the same channel ("Internal talent database" and "TaaSFlow
 * talent database"), so only one chip is drawn.
 */
const FAMILIES: ReadonlyArray<{ id: string; re: RegExp }> = [
  { id: "database", re: /\b(database|talent pool|talent network|our network|existing candidates?)\b/i },
  { id: "job_board", re: /\b(job board|inbound|careers? page|job posting|job post|applications?)\b/i },
  { id: "referral", re: /\breferrals?\b/i },
];

function family(name: string): string | null {
  for (const f of FAMILIES) if (f.re.test(name)) return f.id;
  return null;
}

/** Lower case, no brand, punctuation or filler words: what two names are compared on. */
export function channelNameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/taasflow/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !["and", "the", "via", "on", "of", "a", "an", "our", "your"].includes(w))
    .join(" ")
    .trim();
}

function sameChannel(a: string, b: string): boolean {
  const ka = channelNameKey(a);
  const kb = channelNameKey(b);
  if (!ka || !kb) return false;
  if (ka === kb || ka.includes(kb) || kb.includes(ka)) return true;
  const fa = family(a);
  return fa !== null && fa === family(b);
}

/**
 * The plan's channels that are not already on screen as a launch channel (or
 * earlier in the plan), in the plan's order. Pure.
 */
export function extraPlanChannels(launchLabels: readonly string[], plan: readonly string[]): string[] {
  const seen: string[] = [...launchLabels];
  const out: string[] = [];
  for (const name of plan) {
    if (seen.some((s) => sameChannel(s, name))) continue;
    seen.push(name);
    out.push(name);
  }
  return out;
}

/**
 * Where chip `i` of `n` sits on the ellipse, as % of the stage, `turn` (0–1)
 * of the way round. The first chip starts at the top. Pure.
 */
export function orbitPoint(i: number, n: number, turn = 0, rx = 40, ry = 38): { left: number; top: number } {
  const angle = -Math.PI / 2 + 2 * Math.PI * (i / Math.max(1, n) + turn);
  const r = (v: number) => Math.round(v * 100) / 100;
  return { left: r(50 + rx * Math.cos(angle)), top: r(50 + ry * Math.sin(angle)) };
}

/** One full turn every 90 seconds (spec 1). */
export const ORBIT_PERIOD_MS = 90_000;

/**
 * Channels whose real count went up since the last reading: the only time a
 * pulse travels from the orb to a chip. A channel seen for the first time
 * does not pulse (its count was not "new" to this page). Pure.
 */
export function channelsWithNewResults(
  previous: Readonly<Record<string, number>>,
  next: ReadonlyArray<{ key: string; count?: number | null }>,
): string[] {
  const out: string[] = [];
  for (const c of next) {
    const before = previous[c.key];
    if (typeof c.count !== "number" || !Number.isFinite(c.count)) continue;
    if (typeof before === "number" && c.count > before) out.push(c.key);
  }
  return out;
}
