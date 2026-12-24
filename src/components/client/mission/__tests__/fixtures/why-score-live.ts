/**
 * Real scoring records from the Northwind demo workspace, role "Senior
 * Full-Stack Engineer" (wave 5 live QA, Dec 2026), reduced to what the
 * "Why this score" card reads. Candidate names are replaced; the CV passages
 * are the engine's own snippets, byte for byte.
 */
import { completeFromCv } from "@/lib/evidence/cv-sentence-complete";

type Ev = [snippet: string, location: string, matchedTerm: string];
type Req = { id: string; text: string; status: string; evidence: Ev[] };

export const ROLE = {
  requirements: [
    "5+ years building production React and TypeScript applications",
    "Strong SQL and relational data modelling in Postgres, including migrations",
    "Experience owning features end to end, from schema design to shipped UI",
    "Practical experience with row-level security or another multi-tenant isolation model",
    "Comfortable writing and maintaining automated tests (unit and end-to-end)",
    "Fluent written and spoken English",
  ],
  preferred_requirements: [
    "Worked on multi-tenant SaaS with per-tenant data isolation",
    "Experience in an early-stage or founder-led team",
    "Exposure to AI/LLM product features in production",
    "Familiarity with TanStack Start, Remix or a similar full-stack React framework",
  ],
};

const TEXT: Record<string, string> = {
  "req-0": ROLE.requirements[0],
  "req-1": ROLE.requirements[1],
  "req-2": ROLE.requirements[2],
  "req-3": ROLE.requirements[3],
  "req-4": ROLE.requirements[4],
  "req-5": ROLE.requirements[5],
  "pref-0": ROLE.preferred_requirements[0],
  "pref-1": ROLE.preferred_requirements[1],
  "pref-2": ROLE.preferred_requirements[2],
  "pref-3": ROLE.preferred_requirements[3],
};

function coverage(rows: Array<[id: string, status: string, evidence: Ev[]]>) {
  const requirement_assessment: Req[] = rows.map(([id, status, evidence]) => ({
    id,
    text: TEXT[id],
    status,
    evidence,
  }));
  return {
    requirement_assessment: requirement_assessment.map((r) => ({
      ...r,
      evidence: r.evidence.map(([snippet, location, term]) => ({
        source: "cv",
        snippet,
        location,
        matched_terms: [term],
        requirement_id: r.id,
        requirement_text: r.text,
      })),
    })),
  };
}

/** Score 98 in production. */
export const CANDIDATE_A = coverage([
  ["req-0", "met", [
    ["SUMMARY Nine years building production React and TypeScript applications for paying customers.", "cv:93-263", "production"],
    ["SUMMARY Nine years building production React and TypeScript applications for paying customers.", "cv:104-269", "react"],
  ]],
  ["req-1", "met", [
    ["TORY Lead Full-Stack Engineer - Pluma HR, Lisbon Mar 2022 - Present - Wrote the SQL and relational data modelling for tenant billing in Postgres, shipping 40…", "cv:728-891", "sql"],
    ["Full-Stack Engineer - Pluma HR, Lisbon Mar 2022 - Present - Wrote the SQL and relational data modelling for tenant billing in Postgres, shipping 40 migrations without…", "cv:736-906", "relational"],
  ]],
  ["req-2", "met", [
    ["…billing in Postgres, shipping 40 migrations without a rollback.", "cv:849-1019", "experience"],
    ["Owned pricing and payroll features end to end, from schema design to shipped UI reviewed by finance.", "cv:186-354", "features"],
  ]],
  ["req-3", "met", [
    ["…tenant billing in Postgres, shipping 40 migrations without a rollback.", "cv:839-1008", "practical"],
    ["…billing in Postgres, shipping 40 migrations without a rollback.", "cv:849-1019", "experience"],
  ]],
  ["req-4", "met", [
    ["Comfortable being the most senior engineer in the room and still writing the difficult…", "cv:397-568", "comfortable"],
    ["Comfortable being the most senior engineer in the room and still writing the difficult parts myself.", "cv:462-629", "writing"],
  ]],
  ["req-5", "met", [
    ["NGUAGES - Portuguese - native speaker, born and educated in Lisbon. - English - fluent, written and spoken (C1/C2); working language since 2016.", "cv:3502-3668", "fluent"],
    ["Portuguese - native speaker, born and educated in Lisbon. - English - fluent, written and spoken (C1/C2); working language since 2016.", "cv:3510-3677", "written"],
  ]],
  ["pref-0", "met", [
    ["- Practical experience of the row-level security model that keeps 620 multi-tenant workspaces in strict isolation.", "cv:907-1079", "multi-tenant"],
    ["Vitest and end-to-end in Playwright, green on every merge. - Built multi-tenant SaaS for 620 payroll clients with per-tenant data isolation audited twice a year.", "cv:1074-1238", "saas"],
  ]],
  ["pref-1", "met", [
    ["…billing in Postgres, shipping 40 migrations without a rollback.", "cv:849-1019", "experience"],
    ["…clients with per-tenant data isolation audited twice a year. - Joined an early-stage, founder-led team as engineer number four and grew it to 22 people.", "cv:1168-1339", "early-stage"],
  ]],
  ["pref-2", "partial", [
    ["I work closest to the money in a product: billing, payroll and the guarantees a finance team needs before it trusts a…", "cv:294-461", "product"],
    ["Owned pricing and payroll features end to end, from schema design to shipped UI reviewed by finance.", "cv:186-354", "features"],
  ]],
  ["pref-3", "met", [
    ["Payroll approval console (Pluma HR) Built on TanStack Start, a full-stack React framework: a line-by-line review screen for payroll…", "cv:3086-3254", "tanstack"],
    ["Payroll approval console (Pluma HR) Built on TanStack Start, a full-stack React framework: a line-by-line review screen for payroll…", "cv:3095-3260", "start"],
  ]],
]);

/** Score 48 in production. */
export const CANDIDATE_B = coverage([
  ["req-0", "partial", [
    ["I care about how a page behaves on a slow phone and about wording that…", "cv:143-303", "react"],
  ]],
  ["req-1", "contradicted", [
    ["Lisbon Apr 2023 - Present - No hands-on relational data modelling or SQL migrations of my own yet, that work sits with a senior colleague.", "cv:629-781", "sql"],
    ["Developer - Chiado Interactive, Lisbon Apr 2023 - Present - No hands-on relational data modelling or SQL migrations of my own yet, that work sits with a…", "cv:593-756", "relational"],
  ]],
  ["req-2", "partial", [
    ["CORE SKILLS Core skills: CSS architecture, design systems, Figma handover, accessibility, image optimisation, content…", "cv:399-558", "design"],
    ["…to almost none. - Paired weekly with an intern for three months; she shipped two pages on her own by the end.", "cv:1868-2031", "shipped"],
  ]],
  ["req-3", "contradicted", [
    ["…of my own yet, that work sits with a senior colleague.", "cv:702-866", "row-level"],
    ["…own yet, that work sits with a senior colleague.", "cv:712-875", "security"],
  ]],
  ["req-4", "partial", [
    ["…model work so far; every client site is separate. - Added a couple of automated tests around the editor, nothing broader than that.", "cv:817-983", "automated"],
    ["…work so far; every client site is separate. - Added a couple of automated tests around the editor, nothing broader than that.", "cv:827-990", "tests"],
  ]],
  ["req-5", "met", [
    ["Portuguese - native speaker, born and educated in Lisbon. - English - fluent, written and spoken (C1/C2); working language since 2023.", "cv:3374-3508", "fluent"],
    ["Portuguese - native speaker, born and educated in Lisbon. - English - fluent, written and spoken (C1/C2); working language since 2023.", "cv:3372-3508", "written"],
  ]],
  ["pref-0", "contradicted", [
    ["…work sits with a senior colleague. - No hands-on row-level security or multi-tenant isolation model work so far; every client site is separate.", "cv:728-896", "multi-tenant"],
    ["Chiado Interactive, Lisbon Apr 2023 - Present - No hands-on relational data modelling or SQL migrations of my own yet, that work sits with a…", "cv:609-756", "data"],
  ]],
  ["pref-1", "missing", []],
  ["pref-2", "missing", []],
  ["pref-3", "partial", [
    ["I care about how a page behaves on a slow phone and about wording that…", "cv:143-303", "react"],
  ]],
]);

/** Ana's record in production. */
export const CANDIDATE_C = coverage([
  ["req-0", "met", [
    ["SUMMARY Eight years building production React and TypeScript applications before moving into management.", "cv:80-252", "applications"],
  ]],
  ["req-1", "met", [
    ["CORE SKILLS Core skills: Node.js, SQL, Redis, Airflow, AWS, hiring and interviewing, incident review, mentoring.", "cv:424-587", "sql"],
    ["Engineer - Marfim Software, Lisbon Mar 2018 - May 2024 - Led the SQL and relational data modelling of the metrics warehouse in Postgres, with 50 migrations…", "cv:1606-1776", "relational"],
  ]],
  ["req-2", "met", [
    ["Owning the reporting features end to end, from schema design to shipped UI used by…", "cv:124-290", "owning"],
    ["Owning the reporting features end to end, from schema design to shipped UI used by 200 analysts.", "cv:145-313", "features"],
  ]],
  ["req-3", "partial", [
    ["…since 2023 - our QA engineer owns those suites. - Beacon Analytics is multi-tenant SaaS for 140 client accounts with per-tenant data isolation.", "cv:711-883", "multi-tenant"],
    ["Analytics is multi-tenant SaaS for 140 client accounts with per-tenant data isolation.", "cv:774-943", "isolation"],
  ]],
  ["req-4", "contradicted", [
    ["Engineering Manager - Beacon Analytics, Lisbon Jun 2024 - Present - No hands-on automated tests, unit or end-to-end, since 2023 - our QA engineer owns those suites.", "cv:604-773", "automated"],
    ["Manager - Beacon Analytics, Lisbon Jun 2024 - Present - No hands-on automated tests, unit or end-to-end, since 2023 - our QA engineer owns those suites.", "cv:614-779", "tests"],
  ]],
  ["req-5", "met", [
    ["NGUAGES - Portuguese - native speaker, born and educated in Aveiro. - English - fluent, written and spoken (C1/C2); working language since 2014.", "cv:3244-3410", "fluent"],
    ["Portuguese - native speaker, born and educated in Aveiro. - English - fluent, written and spoken (C1/C2); working language since 2014.", "cv:3252-3419", "written"],
  ]],
  ["pref-0", "met", [
    ["…since 2023 - our QA engineer owns those suites. - Beacon Analytics is multi-tenant SaaS for 140 client accounts with per-tenant data isolation.", "cv:711-883", "multi-tenant"],
    ["2023 - our QA engineer owns those suites. - Beacon Analytics is multi-tenant SaaS for 140 client accounts with per-tenant data isolation.", "cv:724-888", "saas"],
  ]],
  ["pref-1", "met", [
    ["Postgres, with 50 migrations delivered on schedule. - Second engineer in an early-stage, founder-led team, later its engineering manager.", "cv:1736-1907", "early-stage"],
    ["50 migrations delivered on schedule. - Second engineer in an early-stage, founder-led team, later its engineering manager.", "cv:1749-1920", "founder-led"],
  ]],
  ["pref-2", "partial", [
    ["I still review designs and read every migration my team writes.", "cv:306-473", "product"],
    ["Owning the reporting features end to end, from schema design to shipped UI used by 200 analysts.", "cv:145-313", "features"],
  ]],
  ["pref-3", "partial", []],
]);

/** Joao's record in production. */
export const CANDIDATE_D = coverage([
  ["req-0", "met", [
    ["SUMMARY Principal full-stack engineer with eleven years building production React and TypeScript applications for paying customers.", "cv:129-290", "building"],
    ["SUMMARY Principal full-stack engineer with eleven years building production React and TypeScript applications for paying customers.", "cv:145-306", "production"],
  ]],
  ["req-1", "met", [
    ["I write the SQL and the relational data modelling myself, and I keep multi-tenant…", "cv:344-500", "sql"],
    ["I write the SQL and the relational data modelling myself, and I keep multi-tenant products honest with…", "cv:354-522", "relational"],
  ]],
  ["req-2", "met", [
    ["…on a React and TypeScript application used daily by 4,100 finance staff, owning each feature from the data model through to the screen a controller approves.", "cv:1006-1172", "owning"],
    ["I own features end to end, from Postgres schema design and migrations through to the…", "cv:218-377", "features"],
  ]],
  ["req-3", "met", [
    ["…data modelling myself, and I keep multi-tenant products honest with row-level security that is tested policy by policy.", "cv:433-600", "row-level"],
    ["…modelling myself, and I keep multi-tenant products honest with row-level security that is tested policy by policy.", "cv:445-608", "security"],
  ]],
  ["req-4", "met", [
    ["Language-model narrative for the monthly close Finance teams spent hours writing the commentary that accompanies a monthly close.", "cv:3311-3465", "writing"],
    ["I maintain the automated tests that protect that work - unit and end-to-end - and I have…", "cv:500-661", "automated"],
  ]],
  ["req-5", "met", [
    ["Architect - Associate (2023) LANGUAGES - Portuguese - native.", "cv:4560-4720", "fluent"],
    ["Associate (2023) LANGUAGES - Portuguese - native.", "cv:4572-4726", "written"],
  ]],
  ["pref-0", "partial", [
    ["I write the SQL and the relational data modelling myself, and I keep multi-tenant products honest with row-level security that is tested policy by policy.", "cv:402-566", "multi-tenant"],
    ["…security database migrations Vitest Playwright multi-tenant SaaS LLM product features EXPERIENCE Principal Engineer - Vantage Ledger,…", "cv:794-956", "saas"],
  ]],
  ["pref-1", "met", [
    ["Full-Stack Engineer - Corvo Payments, Lisbon Aug 2017 - Jan 2021 - Joined an early-stage, founder-led team as engineer number three and grew the engineering group to…", "cv:1880-2048", "early-stage"],
    ["Engineer - Corvo Payments, Lisbon Aug 2017 - Jan 2021 - Joined an early-stage, founder-led team as engineer number three and grew the engineering group to 26 people…", "cv:1890-2061", "founder-led"],
  ]],
  ["pref-2", "met", [
    ["…green on every merge and required before any deploy.", "cv:1629-1782", "ai"],
    ["…database migrations Vitest Playwright multi-tenant SaaS LLM product features EXPERIENCE Principal Engineer - Vantage Ledger, Lisbon…", "cv:806-960", "llm"],
  ]],
  ["pref-3", "partial", [
    ["CORE SKILLS TypeScript React Remix Node.js Postgres row-level security database migrations…", "cv:689-845", "remix"],
    ["SUMMARY Principal full-stack engineer with eleven years building production React and TypeScript applications for paying customers.", "cv:153-310", "react"],
  ]],
]);

/**
 * The evidence list getClientCandidate hands to buildRequirementRows for an
 * engine run (mirrors assessmentEvidenceItems in src/lib/client-kpi.server.ts).
 */
export function engineEvidenceItems(cov: ReturnType<typeof coverage>, cvText?: string | null) {
  return cov.requirement_assessment.flatMap((req) =>
    req.evidence.map((e) => ({
      requirement_id: req.id,
      requirement: req.text,
      label: req.text,
      snippet: cvText ? completeFromCv(e.snippet, e.location, cvText) : e.snippet,
      source: e.source,
      source_location: e.location,
      result: req.status,
      matched_terms: e.matched_terms,
    })),
  );
}

/**
 * The parsed CV text (files.extracted_text) behind candidates A, B and D, from
 * the SUMMARY heading on (the contact header is left out), byte for byte.
 */
export const CV_A =
  "SUMMARY Nine years building production React and TypeScript applications for paying customers. Owned pricing and payroll features end to end, from schema design to shipped UI reviewed by finance. I work closest to the money in a product: billing, payroll and the guarantees a finance team needs before it trusts a number on screen. Comfortable being the most senior engineer in the room and still writing the difficult parts myself. CORE SKILLS Core skills: Node.js, GraphQL, Redis, Docker, GitHub Actions, AWS, OpenTelemetry, incident response, technical mentoring. PROFESSIONAL HISTORY Lead Full-Stack Engineer - Pluma HR, Lisbon Mar 2022 - Present - Wrote the SQL and relational data modelling for tenant billing in Postgres, shipping 40 migrations without a rollback. - Practical experience of the row-level security model that keeps 620 multi-tenant workspaces in strict isolation. - Maintain 1,900 automated tests, unit in Vitest and end-to-end in Playwright, green on every merge. - Built multi-tenant SaaS for 620 payroll clients with per-tenant data isolation audited twice a year. - Joined an early-stage, founder-led team as engineer number four and grew it to 22 people. - Reviewed an internal conversational assistant pilot for the support team over two weeks of prototyping.";

export const CV_B =
  "SUMMARY Three years of interface work at Lisbon agencies, mostly marketing sites and small internal editors built with React. I care about how a page behaves on a slow phone and about wording that does not confuse people. I am looking for my first in-house engineering role, where I can stay with something longer than a campaign. CORE SKILLS Core skills: CSS architecture, design systems, Figma handover, accessibility, image optimisation, content editing tools. PROFESSIONAL HISTORY Front-end Developer - Chiado Interactive, Lisbon Apr 2023 - Present - No hands-on relational data modelling or SQL migrations of my own yet, that work sits with a senior colleague. - No hands-on row-level security or multi-tenant isolation model work so far; every client site is separate. - Added a couple of automated tests around the editor, nothing broader than that. - Built the landing page editor that now produces about 20 pages a month without a developer. - Rewrote the form error messages that support quoted most, which cut those emails to almost none. - Paired weekly with an intern for three months; she shipped two pages on her own by the end. - Rebuilt a client's newsletter sign-up, which doubled monthly subscriptions.";

export const CV_D =
  "SUMMARY Principal full-stack engineer with 11 years of professional experience building production React and TypeScript applications for paying customers. I own features end to end, from Postgres schema design and migrations through to the shipped UI a finance team signs off on. I write the SQL and the relational data modelling myself, and I keep multi-tenant products honest with row-level security that is tested policy by policy. I maintain the automated tests that protect that work - unit and end-to-end - and I have shipped language-model features to production as a working part of the product. CORE SKILLS TypeScript · React · Remix · Node.js · Postgres · row-level security · database migrations · Vitest · Playwright · multi-tenant SaaS · LLM product features EXPERIENCE Principal Engineer - Vantage Ledger, Lisbon Feb 2021 - Present - Lead the product engineering group on a React and TypeScript application used daily by 4,100 finance staff, owning each feature from the data model through to the screen a controller approves. - Wrote the SQL and the relational data modelling for the billing and ledger schema in Postgres, shipping 63 migrations that every one of them held in production.";
