/**
 * What each stakeholder in an enterprise hire looks for, and what they see.
 * Shared by the enterprise stakeholder selector and the /savings
 * "What each person on the hire gets." switcher, so the two never drift.
 */
export type StakeholderKey = "ta" | "hm" | "finance" | "procurement";

export type Stakeholder = {
  key: StakeholderKey;
  role: string;
  title: string;
  headline: string;
  priorities: string[];
  view: string; // "what they see in the workspace"
  proof: string[]; // 3 concise substantiated points
};

export const STAKEHOLDERS: readonly Stakeholder[] = [
  {
    key: "ta",
    role: "Talent Acquisition Leader",
    title: "One portfolio. Same standard across every requisition.",
    headline:
      "Every role runs the same intake, sourcing and evidence review, so standards travel across teams.",
    priorities: [
      "Consistent scoring rubric across role families",
      "Requisition portfolio at a glance",
      "Cycle-time signals in the workspace",
      "Oversight owners per role family",
    ],
    view: "Requisition portfolio · rollups by business unit · stage distribution · decision audit",
    proof: [
      "Same intake → same rubric → same evidence bar for every requisition.",
      "Agent capacity aligned to role families helps keep quality consistent as volume shifts.",
      "Every stage change is time-stamped and attributable.",
    ],
  },
  {
    key: "hm",
    role: "Hiring Manager",
    title: "The candidates you review are already defensible.",
    headline:
      "Nothing reaches your pipeline without recruiter-reviewed evidence per requirement. You spend time on interviews, not filtering CVs.",
    priorities: [
      "Ranked shortlist against the requirements you approved",
      "Evidence quotes from each CV",
      "Interview prompts drafted from the rubric",
      "A message thread with your TaaSFlow recruiter",
    ],
    view: "Role pipeline · candidate detail · evidence per requirement · fit summary · interview prompts",
    proof: [
      "Every score is anchored to a CV quote — no black-box rankings.",
      "Kanban stages with validation prevent silent drop-offs.",
      "Feedback in the workspace can trigger another sourcing round.",
    ],
  },
  {
    key: "finance",
    role: "Finance",
    title: "Fixed package prices. No contingency surprise.",
    headline:
      "Recruiting becomes a line item you can plan. No success fees and no percentage of salary.",
    priorities: [
      "Published package prices, one-time per package",
      "Pipeline and outcomes visible in the workspace",
      "Candidate records you can export at any time",
      "One vendor instead of a spreadsheet of agencies",
    ],
    view: "Package and billing summary · pipeline and outcomes · record export",
    proof: [
      "Pricing is published — no bespoke deal math needed to plan the quarter.",
      "The workspace is the report, not a stale month-end export.",
      "Above 100 positions we scope the package with you before anything starts.",
    ],
  },
  {
    key: "procurement",
    role: "Procurement",
    title: "One vendor. Clear scope. Auditable decisions.",
    headline:
      "One accountable vendor instead of an agency panel. Every decision recorded with its reason.",
    priorities: [
      "One agreement covering your searches, scoped with you",
      "Tenant isolation and role-based access",
      "Decision audit trail per candidate",
      "A recruiter reviews every shortlist",
    ],
    view: "Access controls · decision audit · export for reviews · scoped contract terms",
    proof: [
      "Every enterprise account is tenant-isolated — your candidates stay in your account.",
      "Every advance, hold, and pass is captured with a reason.",
      "Security documentation, integrations and service terms are scoped with you before you commit.",
    ],
  },
];

export function stakeholder(key: StakeholderKey): Stakeholder {
  const s = STAKEHOLDERS.find((x) => x.key === key);
  if (!s) throw new Error(`No stakeholder ${key}`);
  return s;
}
