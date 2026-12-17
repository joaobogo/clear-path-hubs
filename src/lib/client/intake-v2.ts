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

export const NEW_ROLE_RADAR_LINE =
  "What's the role called? I'll open its brief, and you can drop in the job description on the next screen.";

export const DEPLOY_LABEL = "Deploy the agents";

export function radarLine(lines: Record<string | number, string>, key: string | number): string | null {
  return lines[key] ?? null;
}
