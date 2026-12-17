/**
 * Phase 5 · Screens 1 and 3 (build spec section 9). Pure rules.
 *
 * Screen 1 (activation) is public: new visitors have no workspace, so the
 * per-workspace switch cannot apply (section 10, question 3). John chose to
 * keep today's activation page live (17 Dec 2026) and to see the new look
 * only on the Lovable preview. So the new look needs BOTH:
 *   - a preview host: Lovable's editor preview (id-preview--<uuid>.lovable.app,
 *     preview--*.lovable.app), *.lovableproject.com, or localhost; and
 *   - ?look=v2 in the link.
 * The published *.lovable.app address (e.g. clear-path-hubs.lovable.app) and
 * the custom domain are NOT preview hosts, so the live site never shows it.
 *
 * Screen 3 (new role for signed-in clients) follows the workspace switch like
 * every other v2 screen.
 */
export const ACTIVATION_LOOK_PARAM = "v2";

const PREVIEW_HOST = [
  /^id-preview(?:-[a-z0-9]+)?--[0-9a-f-]{36}\.lovable\.app$/,
  /^preview--[a-z0-9-]+\.lovable\.app$/,
  /(^|\.)lovableproject(?:-dev)?\.com$/,
  /^localhost$/,
  /^127\.0\.0\.1$/,
];

export function isActivationPreviewHost(hostname: string | null | undefined): boolean {
  if (!hostname) return false;
  const h = hostname.trim().toLowerCase().replace(/\.$/, "");
  return PREVIEW_HOST.some((re) => re.test(h));
}

export function activationLookOn(hostname: string | null | undefined, look: string | null | undefined): boolean {
  return look === ACTIVATION_LOOK_PARAM && isActivationPreviewHost(hostname);
}

export const ACTIVATION_HEADLINE = "Activate the future of recruitment.";
export const ACTIVATION_LINE =
  "Deep Search Radar reads your role, deploys sourcing agents on every channel and scores every applicant against your must-haves.";
export const ACTIVATION_INTRO =
  "Hi, I'm Deep Search Radar. Tell me who you are and share the job description. I'll take it from there.";

/** One sentence per step of the public intake (INTAKE_STEPS keys). */
export const INTAKE_RADAR_LINES: Record<string, string> = {
  company:
    "Tell me who you are and drop in the job description. Company size and revenue help keep strong candidates interested.",
  role: "Here's what I read from your description. Change anything that isn't right, then keep or drop each must-have.",
  details: "Salary up front, place, timing and process. Only visa sponsorship is required here; the rest can wait.",
};

/** One sentence per step of the role wizard (PositionEditWizard STEPS ids). */
export const WIZARD_RADAR_LINES: Record<number, string> = {
  1: "Start with the role itself. Drop in the job description and I'll fill in what I can.",
  2: "Who do you need? Keep must-haves to the few that truly decide the shortlist.",
  3: "Salary range, location and working pattern. Being clear here keeps strong candidates interested.",
  4: "Confirm the process, then deploy the agents. I'll prepare the blueprint and start the search.",
};

export const NEW_ROLE_RADAR_LINE = "Paste the job description below and I'll fill in the rest.";

/** First-Time Flow report (A6): the deploy button says what it does. */
export const DEPLOY_LABEL = "Deploy sourcing agents";

/** Progress while the role is saved and submitted (F-31). */
export const DEPLOY_PROGRESS = {
  saving: "Saving your role…",
  deploying: "Deploying… sending your brief to Deep Search Radar",
} as const;

/** One honest sentence about review (decision 1, until John decides otherwise). */
export const REVIEW_LINE = "We review every new role within 1 business day, then the agents start.";

export function radarLine(lines: Record<string | number, string>, key: string | number): string | null {
  return lines[key] ?? null;
}

/* ------------------------------------------------ the read, said back -- */

/**
 * What the reader filled, as the client experience shows it back while the
 * job description is read (activation look only). Every value here is one the
 * page already applied to its form and still marks as read; nothing is
 * inferred, so a line only appears for something the description stated.
 */
export type RadarRead = {
  roleTitle?: string;
  seniority?: string;
  employmentType?: string;
  workModel?: string;
  location?: string;
  salaryMin?: number | string;
  salaryMax?: number | string;
  currency?: string;
  compensationPeriod?: string;
  mustHaves: string[];
  niceToHaves: string[];
  trainable: string[];
};

const WORDS: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
  year: "a year",
  month: "a month",
  hour: "an hour",
};

function money(v: number | string | undefined): string {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 1000 && n % 1000 === 0 ? `${n / 1000}k` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n);
}

export function salaryLine(r: Pick<RadarRead, "salaryMin" | "salaryMax" | "currency" | "compensationPeriod">): string {
  const lo = money(r.salaryMin);
  const hi = money(r.salaryMax);
  if (!lo || !hi) return "";
  const per = r.compensationPeriod ? WORDS[r.compensationPeriod] ?? "" : "";
  return `${(r.currency ?? "").trim()} ${lo}–${hi}${per ? ` ${per}` : ""}`.trim();
}

export function wordFor(v: string | undefined): string {
  if (!v) return "";
  return WORDS[v] ?? v;
}

/** Short log lines, in reading order: title, must-haves, pay, place, level. */
export function radarReadLines(r: RadarRead): string[] {
  const out: string[] = [];
  if (r.roleTitle?.trim()) out.push(`Role: ${r.roleTitle.trim()}`);
  const must = r.mustHaves.filter((t) => t.trim()).length;
  if (must > 0) out.push(`Found ${must} must-have${must === 1 ? "" : "s"}`);
  const nice = r.niceToHaves.filter((t) => t.trim()).length;
  if (nice > 0) out.push(`Found ${nice} nice-to-have${nice === 1 ? "" : "s"}`);
  const pay = salaryLine(r);
  if (pay) out.push(`Salary band ${pay}`);
  const place = [wordFor(r.workModel), r.location?.trim() ?? ""].filter(Boolean).join(" · ");
  if (place) out.push(place);
  const level = [r.seniority?.trim() ?? "", wordFor(r.employmentType)].filter(Boolean).join(" · ");
  if (level) out.push(level);
  return out;
}
