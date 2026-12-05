/**
 * Interview scorecard templates for /blog/interview-scorecard-template.
 *
 * Each criterion is job-related and observable: an interview question, a
 * weight, and what a 1, 3 and 5 answer sounds like. 2 and 4 sit between
 * their neighbours. No criterion may describe a protected characteristic or
 * a proxy for one ("culture fit", age, family plans, accent, appearance).
 */

export type ScoreAnchor = { 1: string; 3: string; 5: string };

export type ScorecardCriterion = {
  id: string;
  name: string;
  /** The question the interviewer asks. */
  question: string;
  /** 1 = useful, 2 = important, 3 = critical. */
  weight: 1 | 2 | 3;
  anchors: ScoreAnchor;
};

export type ScorecardTemplate = {
  id: string;
  label: string;
  role: string;
  criteria: ScorecardCriterion[];
};

export const WEIGHT_LABELS: Record<1 | 2 | 3, string> = {
  1: "Useful",
  2: "Important",
  3: "Critical",
};

/** What each point on the scale means, whatever the criterion. */
export const SCALE: readonly { score: 1 | 2 | 3 | 4 | 5; label: string; meaning: string }[] = [
  {
    score: 1,
    label: "No evidence",
    meaning: "No relevant example, or the example shows the opposite.",
  },
  { score: 2, label: "Weak", meaning: "A vague or second-hand example, with no result." },
  {
    score: 3,
    label: "Meets the bar",
    meaning: "A clear, first-hand example that matches the role's needs.",
  },
  {
    score: 4,
    label: "Strong",
    meaning: "Several first-hand examples, with results the candidate can explain.",
  },
  {
    score: 5,
    label: "Exceptional",
    meaning: "Specific, repeated results at or above the level of the role.",
  },
];

export const RECOMMENDATIONS = ["Strong yes", "Yes", "No", "Strong no"] as const;

export const SCORECARD_TEMPLATES: readonly ScorecardTemplate[] = [
  {
    id: "sales",
    label: "Sales",
    role: "Account Executive, B2B",
    criteria: [
      {
        id: "pipeline",
        name: "Pipeline generation",
        question:
          "Walk me through how you built your own pipeline last year. What share was self-sourced?",
        weight: 3,
        anchors: {
          1: "Relies on inbound or handed-over leads; no example of self-sourced pipeline.",
          3: "Describes a repeatable outbound routine and some meetings or deals it produced.",
          5: "Gives figures for self-sourced pipeline and explains how they chose and researched accounts.",
        },
      },
      {
        id: "discovery",
        name: "Discovery and qualification",
        question: "Tell me about a deal you walked away from. How did you know it was not a fit?",
        weight: 3,
        anchors: {
          1: "Pitches before understanding the buyer's problem; cannot name a deal they disqualified.",
          3: "Asks about budget and timing, but stays at the surface of the buyer's problem.",
          5: "Finds the business problem, who decides and the cost of doing nothing, and drops poor fits early.",
        },
      },
      {
        id: "closing",
        name: "Closing and negotiation",
        question:
          "Describe the hardest deal you closed in the last 12 months, from first call to signature.",
        weight: 2,
        anchors: {
          1: "Cannot describe a closed deal in detail.",
          3: "Walks through a closed deal; discount is the main lever used.",
          5: "Explains how they handled each objection and protected price, with the outcome.",
        },
      },
      {
        id: "forecast",
        name: "Forecast accuracy",
        question: "How did you forecast your quarter, and how close did you land?",
        weight: 2,
        anchors: {
          1: "No view of how their deals were forecast.",
          3: "Uses CRM stages, but forecasts mostly by feel.",
          5: "Explains a clear method, how close they landed and how they flagged slipping deals early.",
        },
      },
      {
        id: "coachability",
        name: "Learning from feedback",
        question: "What is the most useful feedback a manager gave you, and what did you change?",
        weight: 1,
        anchors: {
          1: "Attributes misses to other people or the market.",
          3: "Accepts feedback when given and names one change.",
          5: "Asked for feedback, changed something specific and can show the result.",
        },
      },
    ],
  },
  {
    id: "operations",
    label: "Operations / hospitality",
    role: "Front Office Manager",
    criteria: [
      {
        id: "recovery",
        name: "Guest recovery",
        question:
          "Tell me about a guest complaint you turned around. What did you do in the first ten minutes?",
        weight: 3,
        anchors: {
          1: "Escalates or blames the system; no example of resolving a complaint themselves.",
          3: "Resolved a complaint with a standard gesture and followed it up.",
          5: "Fixed the root cause as well as the guest's issue, and can say what changed afterwards.",
        },
      },
      {
        id: "labour",
        name: "Scheduling and labour control",
        question: "How did you build the rota for a week with a big occupancy swing?",
        weight: 3,
        anchors: {
          1: "Copies last week's rota; no link between staffing and demand.",
          3: "Adjusts shifts to forecasts and keeps within the labour budget most weeks.",
          5: "Plans from the forecast, flexes during the week and can quote the labour result.",
        },
      },
      {
        id: "leadership",
        name: "Leading a shift team",
        question:
          "Describe a time a team member was underperforming. What did you do and what happened?",
        weight: 2,
        anchors: {
          1: "Avoided the conversation or handed it to someone else.",
          3: "Had the conversation and set an expectation.",
          5: "Set clear expectations, coached, followed up and can describe the outcome either way.",
        },
      },
      {
        id: "standards",
        name: "Standards and safety",
        question: "Which standard operating procedure did you last change, and why?",
        weight: 2,
        anchors: {
          1: "Cannot name the procedures that apply to their area.",
          3: "Follows procedures and checks that the team does too.",
          5: "Spotted a gap in a procedure, fixed it and trained the team on the change.",
        },
      },
      {
        id: "pressure",
        name: "Prioritising under pressure",
        question:
          "Walk me through your busiest check-in hour. What did you do first, second and third?",
        weight: 2,
        anchors: {
          1: "Describes reacting to whatever came up first.",
          3: "Has a sensible order of priorities and sticks to it.",
          5: "Prepares before the peak, re-prioritises live and explains the trade-offs made.",
        },
      },
    ],
  },
  {
    id: "legal",
    label: "Legal",
    role: "Commercial Contracts Counsel",
    criteria: [
      {
        id: "drafting",
        name: "Contract drafting and review",
        question:
          "Take me through how you reviewed the last supplier agreement you negotiated. What did you change?",
        weight: 3,
        anchors: {
          1: "Describes reviewing for typos and format only.",
          3: "Identifies the main risk clauses and proposes standard fixes.",
          5: "Explains each change by the risk it addresses and what they traded to get it.",
        },
      },
      {
        id: "judgement",
        name: "Legal judgement",
        question: "Tell me about advice you gave where the law gave no clear answer.",
        weight: 3,
        anchors: {
          1: "Gives an answer without weighing alternatives or risk.",
          3: "Sets out the options and the main risk of each.",
          5: "Gives a clear recommendation, sized to the risk, and explains what would change it.",
        },
      },
      {
        id: "commercial",
        name: "Commercial awareness",
        question: "When did you help close a deal faster without taking on unacceptable risk?",
        weight: 2,
        anchors: {
          1: "Treats the business's goals as outside their job.",
          3: "Understands the deal's purpose and prioritises the clauses that matter to it.",
          5: "Shapes terms around the commercial goal and can show the deal outcome.",
        },
      },
      {
        id: "writing",
        name: "Writing for non-lawyers",
        question:
          "How would you explain a limitation of liability clause to a sales director in two sentences?",
        weight: 2,
        anchors: {
          1: "Answers in legal jargon or at great length.",
          3: "Clear, accurate explanation with some jargon.",
          5: "Plain, accurate and short, and says what the director needs to do.",
        },
      },
      {
        id: "matters",
        name: "Managing a workload",
        question: "How many matters did you carry at once, and how did you decide what came first?",
        weight: 2,
        anchors: {
          1: "No system; deadlines are tracked from memory.",
          3: "Tracks matters and deadlines and meets most of them.",
          5: "Runs a clear system, flags conflicts early and agrees priorities with stakeholders.",
        },
      },
    ],
  },
];

/** Weighted score out of 5, or null until every criterion is scored. */
export function weightedScore(
  criteria: readonly Pick<ScorecardCriterion, "id" | "weight">[],
  scores: Record<string, number | undefined>,
): number | null {
  let total = 0;
  let weights = 0;
  for (const c of criteria) {
    const s = scores[c.id];
    if (s === undefined) return null;
    total += s * c.weight;
    weights += c.weight;
  }
  return weights > 0 ? Math.round((total / weights) * 10) / 10 : null;
}
