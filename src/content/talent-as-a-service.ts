/**
 * /talent-as-a-service: the pillar page for the "talent as a service" query
 * cluster (SEO brief B1). Copy lives here so the route stays layout only and
 * the FAQ schema is built from the same array the page renders.
 *
 * Rules: prices come from pricing-core, process facts from offer-facts.
 * Every outside figure carries its source in SOURCES and is linked where it
 * is used. Nothing here is a guarantee.
 */
import { PRICE_PILOT_DISPLAY } from "@/config/pricing-core";
import {
  FIRST_SHORTLIST_BUSINESS_DAYS,
  SHORTLIST_SIZE,
  TIMING_FINE_PRINT,
} from "@/config/offer-facts";

export const TAAS_PATH = "/talent-as-a-service";
export const TAAS_PUBLISHED = "2026-12-05";
export const TAAS_REVIEWED = "2026-12-05";

export const TAAS_TITLE = "Talent as a Service (TaaS): How It Works and Costs";
export const TAAS_DESCRIPTION =
  "What talent as a service is, how a role runs from brief to shortlist, how it compares with agencies, RPO and in-house hiring, what it costs and when it fits.";
export const TAAS_H1 = "Talent as a Service (TaaS): how it works, what it costs and when to use it";

export const TAAS_DIRECT_ANSWER = `Talent as a Service (TaaS) is a way to hire where you buy recruiting as a service with a set price, instead of paying a percentage of salary each time someone is hired. A provider runs the search, screening and shortlisting for your open roles. You make the hiring decisions and keep the candidate records. At TaaSFlow, one role costs ${PRICE_PILOT_DISPLAY} as a pilot, and every package total is published.`;

export type TaasSource = { id: string; label: string; publisher: string; url: string };

export const SOURCES: readonly TaasSource[] = [
  {
    id: "shrm-2025",
    label: "2025 Benchmarking Reports: cost per hire",
    publisher: "SHRM, October 2025",
    url: "https://www.shrm.org/about/press-room/shrm-releases-2025-benchmarking-reports--how-does-your-organizat",
  },
  {
    id: "shrm-2026",
    label: "2026 Recruiting Executives Benchmarking: Attracting Critical Talent",
    publisher: "SHRM, June 2026",
    url: "https://www.shrm.org/topics-tools/research/recruiting-benchmarking",
  },
  {
    id: "shrm-fees",
    label: "How to work effectively with an executive search firm",
    publisher: "SHRM",
    url: "https://www.shrm.org/topics-tools/news/talent-acquisition/how-to-work-effectively-executive-search-firm",
  },
  {
    id: "gvr-rpo",
    label: "Recruitment Process Outsourcing Market Report, 2026–2033",
    publisher: "Grand View Research",
    url: "https://www.grandviewresearch.com/industry-analysis/recruitment-process-outsourcing-rpo-market",
  },
  {
    id: "linkedin-2025",
    label: "The Future of Recruiting 2025",
    publisher: "LinkedIn",
    url: "https://www.linkedin.com/business/talent/blog/talent-acquisition/future-of-recruiting-2025",
  },
] as const;

export function source(id: string): TaasSource {
  const s = SOURCES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown source ${id}`);
  return s;
}

export const HOW_IT_WORKS = {
  h2: "How does talent as a service work?",
  answer: `A role moves through five stages: an intake that becomes an approved brief, agents that search many channels against that brief, scoring that ties each requirement to evidence, a recruiter's review, and a ranked shortlist of up to ${SHORTLIST_SIZE}. The first shortlist usually arrives within ${FIRST_SHORTLIST_BUSINESS_DAYS} business days of an approved brief.`,
  after: [
    "The difference from a traditional search is where the work is visible. The brief, the scoring rules and the evidence behind each score are in a shared workspace from day one, so you can see why a candidate is ranked where they are, not only that they were sent.",
    TIMING_FINE_PRINT,
  ],
} as const;

export type ModelRow = {
  model: string;
  cost: string;
  speed: string;
  control: string;
  ownership: string;
  highlight?: boolean;
};

export const COMPARISON = {
  h2: "How is TaaS different from an agency, RPO, staffing or in-house hiring?",
  answer:
    "The models differ in what you pay for and what you keep. An agency is paid per hire and keeps its network. RPO takes over the whole process under a long contract. Staffing supplies workers by the hour. In-house means you employ the team. TaaS sells search capacity at a set price and leaves the pipeline and the decisions with you.",
  columns: ["Model", "Cost model", "Speed", "Your control", "Who owns the pipeline"],
  rows: [
    {
      model: "Contingency agency",
      cost: "A percentage of first-year pay, charged per hire",
      speed: "Fast when the agency already knows candidates; slow when it does not",
      control: "Low. You see the CVs it chooses to send",
      ownership: "The agency keeps its network and notes",
    },
    {
      model: "Retained search",
      cost: "A fee paid in stages, usually for senior roles",
      speed: "Weeks to months, by design",
      control: "Medium. Regular reports from the search firm",
      ownership: "Mostly the search firm",
    },
    {
      model: "RPO",
      cost: "A management fee plus per-hire or per-recruiter charges, over a long contract",
      speed: "Slow to set up, steady once running",
      control: "Shared, through service-level agreements",
      ownership: "Usually yours, by contract",
    },
    {
      model: "Staffing agency",
      cost: "A markup on an hourly bill rate",
      speed: "Fast for temporary workers",
      control: "Low. The agency is the employer",
      ownership: "The agency",
    },
    {
      model: "In-house team",
      cost: "Salaries plus tools and job ads",
      speed: "As fast as the team's capacity",
      control: "Full",
      ownership: "Yours",
    },
    {
      model: "Talent as a Service (TaaSFlow)",
      cost: `A set price per package; ${PRICE_PILOT_DISPLAY} for a one-role pilot`,
      speed: `Usually a ranked shortlist within ${FIRST_SHORTLIST_BUSINESS_DAYS} business days of an approved brief`,
      control: "High. You approve the brief and see the evidence behind every score",
      ownership: "Yours. Records can be exported at any time",
      highlight: true,
    },
  ] satisfies ModelRow[],
} as const;

export const COST = {
  h2: "What does talent as a service cost?",
  answer: `TaaS providers charge in one of three ways: a monthly subscription, a flat fee per role, or a package that covers a number of roles. None of them scale with the candidate's salary. At TaaSFlow, a one-role pilot is ${PRICE_PILOT_DISPLAY}, and package totals for more roles are on the pricing page.`,
  paragraphs: [
    "The useful comparison is what the same search would cost another way. SHRM reports that contingency recruiters usually charge 20 to 25% of first-year cash pay. On an $85,000 salary, that is $17,000 to $21,250 for one hire. SHRM's 2025 benchmarks put the average cost per non-executive hire at $5,475, all recruiting costs included.",
    "The figures measure different things, so read them carefully. An agency fee buys one hire. A TaaS price buys the search and the shortlist for a role; it does not promise a hire. The hire still depends on your interviews, your offer and the candidate saying yes.",
  ],
  chartTitle: "Cost of filling one $85,000 role, by route",
  chart: [
    {
      label: "Agency fee at 25%",
      value: 21250,
      note: "SHRM range, upper end",
      sourceId: "shrm-fees",
    },
    {
      label: "Agency fee at 20%",
      value: 17000,
      note: "SHRM range, lower end",
      sourceId: "shrm-fees",
    },
    {
      label: "Average cost per hire, all routes",
      value: 5475,
      note: "SHRM 2025, non-executive",
      sourceId: "shrm-2025",
    },
    {
      label: "TaaSFlow pilot, one role",
      value: 699,
      note: "Search and shortlist, not a hire",
      highlight: true,
    },
  ],
  models: [
    {
      title: "Monthly subscription",
      body: "A recurring fee for ongoing search capacity. Suits companies that hire every month.",
    },
    {
      title: "Flat fee per role",
      body: "One price per role, whatever the salary. Suits occasional hiring and first trials.",
    },
    {
      title: "Role packages",
      body: "A set number of roles for one total, billed once or monthly. Suits planned hiring.",
    },
  ],
} as const;

export const FIT = {
  h2: "When is TaaS the right fit, and when is it not?",
  answer:
    "TaaS fits companies that hire several roles a year without a full recruiting team, and want to see why each candidate was put forward. It is the wrong tool for temporary staffing, confidential board-level search, or a role you can fill from your own network this week.",
  good: [
    "You have several open roles and no in-house recruiter, or a recruiter who is stretched",
    "Agency fees have become a large share of your hiring budget",
    "You want each recommendation to come with its reasons, so you can defend the decision",
    "You want to keep the candidate pipeline when the search ends",
    "You want to try one role before you commit to more",
  ],
  poor: [
    "You need temporary or hourly workers on someone else's payroll: use a staffing agency",
    "You are hiring a board member or CEO in confidence: use a retained search firm",
    "You already know who you want to hire",
    "You need the shortlist pushed straight into an external ATS today: direct sync is planned, not built",
    "Your sector needs licences or credentials checked: your team still verifies those",
  ],
} as const;

export const MARKET = {
  h2: "What is happening in the TaaS market?",
  answer:
    "Hiring is getting more expensive, recruiters are carrying more roles, and companies are moving towards outside help they can scale up and down. There is no reliable market-size figure for TaaS on its own. Analysts count it within recruitment process outsourcing and on-demand recruiting, where the flexible segment is growing fastest.",
  trends: [
    {
      title: "Cost per hire keeps rising",
      body: "SHRM's 2025 benchmarks put the average cost per hire at $5,475 for non-executive roles and $35,879 for executive roles.",
      sourceId: "shrm-2025",
    },
    {
      title: "Recruiters are stretched",
      body: "In SHRM's 2026 data, median requisitions per recruiter rose 67% at extra-large organisations, and more than two in three organisations said they struggled to fill open roles.",
      sourceId: "shrm-2026",
    },
    {
      title: "Outsourced recruiting is growing, flexible models fastest",
      body: "Grand View Research values the recruitment process outsourcing market at $12.8 billion in 2025 and expects $31.5 billion by 2033. It names the on-demand segment as the fastest-growing.",
      sourceId: "gvr-rpo",
    },
    {
      title: "AI is taking on routine work",
      body: "LinkedIn's Future of Recruiting 2025 reports that recruiting teams using generative AI saw their workload fall by about 20% on average.",
      sourceId: "linkedin-2025",
    },
  ],
} as const;

export const HOW_TAASFLOW = {
  h2: "How does TaaSFlow run talent as a service?",
  answer:
    "TaaSFlow is a recruiting platform with managed execution. Agents source and score candidates. A recruiter reviews every shortlist before you see it. You make every hiring decision.",
  points: [
    {
      title: "Evidence on every score",
      body: "Each requirement gets its own verdict and the quote that supports it. The 0 to 100 score is built from those verdicts.",
    },
    {
      title: "A person before the shortlist",
      body: "No candidate is rejected or advanced by software alone. Scores support a person's decision; they do not make it.",
    },
    {
      title: "Your records stay yours",
      body: "You can export candidate records at any time. Nothing lives in a private inbox.",
    },
    {
      title: "Published prices",
      body: `${PRICE_PILOT_DISPLAY} for a one-role pilot, one time per company. Every package total is on the pricing page.`,
    },
  ],
} as const;

export const TAAS_FAQ: readonly { q: string; a: string }[] = [
  {
    q: "What does TaaS stand for in recruiting?",
    a: "TaaS stands for Talent as a Service. You buy recruiting as an ongoing service with a set price, instead of paying a fee each time someone is hired. Outside hiring, TaaS can also mean Transportation or Trust as a Service.",
  },
  {
    q: "Is talent as a service the same as RPO?",
    a: "No. RPO usually takes over your whole recruiting process under a multi-year contract, and suits large companies hiring in volume. TaaS is smaller and shorter, can start with one role, and leaves the hiring decisions with you.",
  },
  {
    q: "Is talent as a service the same as recruiting as a service?",
    a: "The two terms are often used for the same model. This page explains the model. The recruiting as a service page shows how a role runs at TaaSFlow and what it costs.",
  },
  {
    q: "How much does talent as a service cost?",
    a: `Providers charge a monthly subscription, a flat fee per role or a package of roles. At TaaSFlow, a one-role pilot is ${PRICE_PILOT_DISPLAY}, and package totals for more roles are on the pricing page. The price covers the search and the shortlist, not a guaranteed hire.`,
  },
  {
    q: "How fast does talent as a service deliver candidates?",
    a: `At TaaSFlow, the first ranked shortlist usually arrives within ${FIRST_SHORTLIST_BUSINESS_DAYS} business days of an approved brief. ${TIMING_FINE_PRINT}`,
  },
  {
    q: "Who makes the hiring decision?",
    a: "You do. Agents search and score, and a recruiter reviews every shortlist. You decide who to interview and who to hire. No candidate is rejected or advanced by software alone.",
  },
  {
    q: "Do I keep the candidate data?",
    a: "Yes. You can export your candidate records at any time. Workspace access for a one-off package lasts three months; records are deleted after that unless you renew.",
  },
  {
    q: "Can I try talent as a service on one role first?",
    a: `Yes. The TaaSFlow pilot covers one role, one time per company, for ${PRICE_PILOT_DISPLAY}. It is a paid evaluation, not a free trial.`,
  },
];

export const TAAS_RELATED: readonly { to: string; label: string; desc: string }[] = [
  {
    to: "/recruiting-as-a-service",
    label: "Recruiting as a service",
    desc: "How a role runs at TaaSFlow and what it costs.",
  },
  {
    to: "/flat-fee-recruiting",
    label: "Flat-fee recruiting",
    desc: "One price per role, whatever the salary.",
  },
  { to: "/pricing", label: "Pricing", desc: "The pilot and every package total." },
  { to: "/how-it-works", label: "How it works", desc: "The four steps from brief to shortlist." },
  {
    to: "/blog/what-is-talent-as-a-service",
    label: "TaaS models in depth",
    desc: "Pod-based and subscription TaaS compared.",
  },
  {
    to: "/compare/recruiting-agencies",
    label: "TaaSFlow vs agencies",
    desc: "Side by side, on cost and control.",
  },
] as const;
