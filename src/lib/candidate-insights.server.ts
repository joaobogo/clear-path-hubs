// LLM-driven candidate insights.
// Produces a rich, position-aware narrative, per-requirement verdicts with
// verbatim CV quotes, and a screening-answer analysis. Fails soft — a failure
// returns { ok:false, reason } so the pipeline can continue.
//
// Server-only. Uses the Lovable AI gateway (LOVABLE_API_KEY).

import { isProtectedAttributeText, sanitizeGeneratedText } from "./scoring/protected-attributes";
import { employmentIntervals } from "./cv/employment-dates";
export type Verdict = "met" | "partial" | "missing" | "contradicted";
export type CvSupport = "yes" | "no" | "unclear";
export type Recommendation = "advance" | "consider" | "reject";
// "principal" was missing, so a CV titled "Principal Full-Stack Engineer" had
// no correct token to land on and the model was pushed to a neighbouring band.
// The role-side list in src/lib/position-seniority.ts has carried "Principal"
// all along; these taxonomies had drifted apart. (src/lib/blueprint-engine
// .server.ts:258 carries a third copy of the old list — separate path, not
// touched here.)
export type Seniority =
  | "junior"
  | "mid"
  | "senior"
  | "principal"
  | "lead"
  | "executive"
  | "unknown";

export interface RequirementVerdict {
  requirement_id: string;
  requirement_text: string;
  required: boolean;
  verdict: Verdict;
  rationale: string;
  cv_quote: string | null;
}

export interface ScreeningInsight {
  question_id: string;
  question: string;
  candidate_answer: string;
  cv_supports: CvSupport;
  note: string;
}

export interface CandidateInsights {
  pitch_summary: string;
  pitch_tone: "sell" | "balanced" | "cautious";
  narrative: string;
  headline_suggested: string | null;
  seniority: Seniority;
  highlights: string[];
  strengths: Array<{ title: string; detail: string; cv_quote: string | null }>;
  concerns: Array<{ title: string; detail: string }>;
  requirement_verdicts: RequirementVerdict[];
  screening_analysis: ScreeningInsight[];
  overall_recommendation: Recommendation;
  confidence: number;
  parser_version: string;
  generated_at: string;
}

export const INSIGHTS_PARSER_VERSION = "candidate-insights@2026.07.23";

const MODEL = "google/gemini-2.5-flash";
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

const SYSTEM = `You are a senior recruiter analyst. Given a candidate's CV, the position brief, and the candidate's screening answers, produce a rigorous, evidence-first briefing for the hiring organization.

Non-negotiables:
- Never infer, use, or report nationality, ethnicity, race, citizenship or heritage from names, photos, education, phone numbers or languages. Ignore such hiring criteria. Assess explicit UAE work authorisation or relocation separately.
- Compare employment dates against the supplied assessment_date_utc, never a remembered current date. July 2025 is past when the assessment date is in October 2026.
- The hiring organization is explicitly named in the input as "hiring_organization_name". You MUST use this name when referring to the employer.
- NEVER name any company as the hiring entity other than "hiring_organization_name" — not the platform, not another client, not a company mentioned in the CV. Naming a different organisation as the employer is a data-contamination error, not a style issue.
- When the input names a RECRUITING FIRM, that firm is recruiting on the hiring organization's behalf. It is NOT the employer: never describe the role, the expansion or the business as the recruiting firm's, and never describe what the recruiting firm does.
- FIX THE POSSESSIVE: When referring to the hiring organization in a possessive context, use standard English grammar (e.g. "Northwind Talent's", not "Northwind Talent' technical").
- Ground every strength, concern, and verdict in the CV. When you cite the CV, quote it verbatim (short, <=200 chars) in "cv_quote".
- If the CV does not support a claim, mark the verdict "missing" or the support "no" or "unclear". Do NOT invent experience.
- "pitch_summary" is a punchy 3–5 sentence elevator pitch a recruiter could paste to a hiring manager. If the fit is strong, SELL the candidate with specific, verifiable proof from the CV. If the fit is weak, be honest and lead with the critical gaps in a professional, non-derogatory tone. Set "pitch_tone" to "sell" (strong fit), "balanced" (mixed), or "cautious" (weak fit).
- The narrative must be 2–3 short paragraphs (3–6 sentences each) describing the person's career story, seniority, and specific fit for THIS role — not a generic bio.
- Highlights are 3–6 concrete achievements from the CV (numbers/scope/impact where present).
- Strengths and concerns are ROLE-SPECIFIC: tie each one to something in the position brief.
- Return STRICT JSON matching the schema. Do not include prose outside JSON.`;

const SCHEMA_HINT = `{
  "pitch_summary": "3-5 sentence elevator pitch to a hiring manager (sell if strong, honest gaps if weak)",
  "pitch_tone": "sell|balanced|cautious",
  "narrative": "2-3 paragraphs",
  "headline_suggested": "one-line professional headline",
  "seniority": "junior|mid|senior|principal|lead|executive|unknown",
  "highlights": ["achievement 1", "achievement 2"],
  "strengths": [{"title": "short", "detail": "why this matters for the role", "cv_quote": "verbatim <=200 chars or null"}],
  "concerns": [{"title": "short", "detail": "specific gap vs the position"}],
  "requirement_verdicts": [{
    "requirement_id": "req-0",
    "requirement_text": "verbatim requirement",
    "required": true,
    "verdict": "met|partial|missing|contradicted",
    "rationale": "1 sentence tying evidence (or its absence) to the requirement",
    "cv_quote": "verbatim <=200 chars or null"
  }],
  "screening_analysis": [{
    "question_id": "id",
    "question": "verbatim question",
    "candidate_answer": "verbatim answer",
    "cv_supports": "yes|no|unclear",
    "note": "1 sentence — does the CV corroborate the answer?"
  }],
  "overall_recommendation": "advance|consider|reject",
  "confidence": 0.0
}`;

export interface InsightsInput {
  cv_text: string;
  position: {
    title: string;
    description?: string | null;
    hiring_organization_name: string;
    /** Set when the client is a recruiting firm hiring for hiring_organization_name. */
    recruiting_firm_name?: string | null;
    /** Staff context about the hiring organization, e.g. "Snowflake's migration partner". */
    hiring_organization_context?: string | null;
    requirements: Array<{ id: string; text: string; required: boolean }>;
  };
  screening: Array<{
    question_id: string;
    question: string;
    answer: string;
    answer_type: string;
    required: boolean;
  }>;
}

/**
 * Who the briefing names as the employer. With a confidential hiring company
 * on the role, that company is the employer and the client is the recruiting
 * firm; without one, the client is the employer, as before.
 */
export function briefingEmployer(
  clientName: string,
  hiringCompany: { hiring_company_name: string; context_note?: string | null } | null,
): Pick<
  InsightsInput["position"],
  "hiring_organization_name" | "recruiting_firm_name" | "hiring_organization_context"
> {
  const company = hiringCompany?.hiring_company_name?.trim();
  if (!company || company.toLowerCase() === clientName.trim().toLowerCase()) {
    return { hiring_organization_name: clientName };
  }
  return {
    hiring_organization_name: company,
    recruiting_firm_name: clientName,
    hiring_organization_context: hiringCompany?.context_note?.trim() || null,
  };
}

function stripJsonFences(s: string): string {
  return s
    .replace(/^\uFEFF/, "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

export async function generateCandidateInsights(
  input: InsightsInput,
): Promise<{ ok: true; data: CandidateInsights } | { ok: false; reason: string }> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { ok: false, reason: "no_lovable_api_key" };
  const trimmedCv = (input.cv_text ?? "").slice(0, 20_000);
  if (trimmedCv.trim().length < 60) return { ok: false, reason: "cv_too_short" };
  if (!employmentIntervals(trimmedCv).length)
    return { ok: false, reason: "cv_employment_history_missing" };

  const positionBlock = [
    `HIRING ORGANIZATION: ${input.position.hiring_organization_name}`,
    input.position.hiring_organization_context
      ? `ABOUT THE HIRING ORGANIZATION: ${input.position.hiring_organization_context}`
      : "",
    input.position.recruiting_firm_name
      ? `RECRUITING FIRM (not the employer): ${input.position.recruiting_firm_name}`
      : "",
    `TITLE: ${input.position.title || "(untitled)"}`,
    input.position.description
      ? `\nDESCRIPTION:\n${input.position.description.slice(0, 2000)}`
      : "",
    `\nREQUIREMENTS (must-have marked required=true):`,
    ...input.position.requirements.map(
      (r) => `- [${r.id}] ${r.required ? "MUST" : "NICE"}: ${r.text}`,
    ),
  ]
    .filter((line, i) => i === 0 || line !== "")
    .join("\n");

  const screeningBlock = input.screening.length
    ? [
        "SCREENING ANSWERS:",
        ...input.screening.map(
          (s) =>
            `- [${s.question_id}] Q: ${s.question}\n  A (${s.answer_type}${s.required ? ", required" : ""}): ${s.answer || "(no answer)"}`,
        ),
      ].join("\n")
    : "SCREENING ANSWERS: (none captured)";

  const userMsg = [
    `assessment_date_utc: ${new Date().toISOString().slice(0, 10)}`,
    "Analyse the candidate against the position and screening below.",
    "",
    "POSITION:",
    positionBlock,
    "",
    screeningBlock,
    "",
    "CV TEXT:",
    trimmedCv,
    "",
    "Return ONLY JSON matching the schema — no prose, no markdown fences.",
    `Schema:\n${SCHEMA_HINT}`,
  ].join("\n");

  try {
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userMsg },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { ok: false, reason: `gateway_${res.status}:${body.slice(0, 160)}` };
    }
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = j.choices?.[0]?.message?.content ?? "";
    if (!content) return { ok: false, reason: "empty_completion" };
    const stripped = stripJsonFences(content);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(stripped);
    } catch {
      const first = stripped.indexOf("{");
      const last = stripped.lastIndexOf("}");
      if (first < 0 || last <= first) return { ok: false, reason: "non_json_completion" };
      try {
        parsed = JSON.parse(stripped.slice(first, last + 1));
      } catch {
        return { ok: false, reason: "non_json_completion" };
      }
    }

    const clampStr = (v: unknown, max = 400) => (typeof v === "string" ? v.slice(0, max) : "");
    const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
    const clean: CandidateInsights = {
      pitch_summary: clampStr(parsed.pitch_summary, 1200),
      pitch_tone: ["sell", "balanced", "cautious"].includes(String(parsed.pitch_tone))
        ? (parsed.pitch_tone as "sell" | "balanced" | "cautious")
        : "balanced",
      narrative: clampStr(parsed.narrative, 2400),
      headline_suggested:
        typeof parsed.headline_suggested === "string"
          ? parsed.headline_suggested.slice(0, 160)
          : null,
      seniority: ["junior", "mid", "senior", "principal", "lead", "executive"].includes(
        String(parsed.seniority),
      )
        ? (parsed.seniority as Seniority)
        : "unknown",
      highlights: arr(parsed.highlights)
        .map((x) => clampStr(x, 280))
        .filter(Boolean)
        .slice(0, 8),
      strengths: arr(parsed.strengths)
        .map((x) => {
          const r = x as Record<string, unknown>;
          return {
            title: clampStr(r.title, 120),
            detail: clampStr(r.detail, 400),
            cv_quote:
              typeof r.cv_quote === "string" && r.cv_quote.trim() ? r.cv_quote.slice(0, 220) : null,
          };
        })
        .filter((x) => x.title || x.detail)
        .slice(0, 8),
      concerns: arr(parsed.concerns)
        .map((x) => {
          const r = x as Record<string, unknown>;
          return { title: clampStr(r.title, 120), detail: clampStr(r.detail, 400) };
        })
        .filter((x) => x.title || x.detail)
        .slice(0, 8),
      requirement_verdicts: arr(parsed.requirement_verdicts)
        .map((x) => {
          const r = x as Record<string, unknown>;
          const verdict = String(r.verdict ?? "missing");
          return {
            requirement_id: clampStr(r.requirement_id, 64) || "req",
            requirement_text: clampStr(r.requirement_text, 400),
            required: r.required === true,
            verdict: (["met", "partial", "missing", "contradicted"].includes(verdict)
              ? verdict
              : "missing") as Verdict,
            rationale: clampStr(r.rationale, 400),
            cv_quote:
              typeof r.cv_quote === "string" && r.cv_quote.trim() ? r.cv_quote.slice(0, 220) : null,
          };
        })
        .slice(0, 40),
      screening_analysis: arr(parsed.screening_analysis)
        .map((x) => {
          const r = x as Record<string, unknown>;
          const cv_supports = String(r.cv_supports ?? "unclear");
          return {
            question_id: clampStr(r.question_id, 64),
            question: clampStr(r.question, 300),
            candidate_answer: clampStr(r.candidate_answer, 400),
            cv_supports: (["yes", "no", "unclear"].includes(cv_supports)
              ? cv_supports
              : "unclear") as CvSupport,
            note: clampStr(r.note, 300),
          };
        })
        .slice(0, 20),
      overall_recommendation: ["advance", "consider", "reject"].includes(
        String(parsed.overall_recommendation),
      )
        ? (parsed.overall_recommendation as Recommendation)
        : "consider",
      confidence:
        typeof parsed.confidence === "number" ? Math.max(0, Math.min(1, parsed.confidence)) : 0.5,
      parser_version: INSIGHTS_PARSER_VERSION,
      generated_at: new Date().toISOString(),
    };

    if (isProtectedAttributeText(JSON.stringify(parsed))) {
      clean.overall_recommendation = "consider";
      clean.confidence = Math.min(clean.confidence, 0.5);
    }
    return { ok: true, data: sanitizeGeneratedText(clean) };
  } catch (e) {
    return { ok: false, reason: `fetch_failed:${(e as Error).message?.slice(0, 120)}` };
  }
}
