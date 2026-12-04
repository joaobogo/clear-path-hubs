/**
 * How-it-works copy shared by /how-it-works and the RunFlow diagram.
 *
 * Moved out of the route file so components never import from a route (a
 * route module drags its loader, head and component into whatever imports it).
 */
import { INTAKE_STEPS, INTAKE_TOTAL_MINUTES } from "@/lib/express-intake-schema";
import { FIRST_SHORTLIST_TIMING, SEATS_NOTE } from "@/config/offer-facts";

/** What happens, and what the employer does, at each of the four steps. */
export const STEP_DETAIL: readonly { you: string; we: string }[] = [
  {
    you: `Complete the ${INTAKE_STEPS.length}-step intake, about ${INTAKE_TOTAL_MINUTES} minutes, or send a job description. Drafts are saved, so you can pause and resume.`,
    we: "We read the brief and ask for what is missing. Nothing is sourced until the scope is confirmed.",
  },
  {
    you: "Confirm the scoring rubric: must-haves, nice-to-haves and deal-breakers, with their weights.",
    we: `We turn your intake into a role-specific rubric and a search plan. Your workspace opens with the role and the rubric. ${SEATS_NOTE}`,
  },
  {
    you: "Nothing, unless we have a question. You can follow progress in the workspace.",
    we: "Agents source candidates, parse each application and extract evidence, and apply the rubric. A recruiter reviews the results before anyone reaches your shortlist.",
  },
  {
    you: "Review the ranked shortlist, then advance, hold or pass on each candidate with a reason. Run the interviews and make the hiring decision.",
    we: `${FIRST_SHORTLIST_TIMING} Every score arrives with its evidence, in the workspace.`,
  },
];

export const SCORING_POINTS: readonly string[] = [
  "Roles are split into requirements, and each requirement gets its own verdict and evidence quote.",
  "The 0 to 100 fit score is built from those verdicts, not the other way around.",
  "Each score shows its coverage, any contradiction flags and the rubric version it ran on.",
  "The same rubric is applied to every candidate on a role.",
  "Scoring uses the material a candidate submits, such as their CV and application answers. No external data-enrichment source is connected today.",
];
