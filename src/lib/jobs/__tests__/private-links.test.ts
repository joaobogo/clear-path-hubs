import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { generatePrivateLinkToken, resolvePrivatePositionId } from "../private-link.server";
import { submitApplicationImpl } from "@/lib/apply.server";
import { buildCandidatePosition } from "../position-builder.server";
import { isWorkspacePath, rb2bHeadScripts } from "@/lib/tracking/pixels";
import { lowerCasePathFor } from "@/lib/seo/request-redirects";
import { cleanUrl } from "@/lib/crm/attribution";
import { applySchema } from "@/lib/apply-schema";

const state = vi.hoisted(() => ({ rows: {} as Record<string, unknown>, inserts: [] as Array<{ table: string; values: Record<string, unknown> }>, selects: [] as string[], cvValid: true }));
const POSITION = "acbbe112-2222-4333-8444-000000000001";
const TOKEN = "a".repeat(64);
const OTHER = "acbbe112-2222-4333-8444-000000000002";
function admin() {
  return {
    from(table: string) {
      let cols = "";
      let token = "";
      let single = false;
      let writing = false;
      const result = () => {
        if (table === "position_private_links") return { data: token === TOKEN ? state.rows[table] : null, error: null };
        if (table === "positions" && cols.includes("headline:")) return { data: [{ id: POSITION, headline: "The role", confidentiality: "confidential", employer_label: "Confidential employer" }], error: null };
        if (table === "positions" && cols.startsWith("video_prompt:")) return { data: { video_prompt: null }, error: null };
        if (table === "positions" && cols.startsWith("application_deadline:")) return { data: { confidentiality: "confidential", benefits: "Private medical cover", internal_notes: "secret-notes" }, error: null };
        const row = state.rows[table] ?? (single ? null : []);
        return { data: writing && ["applications", "candidate_matches", "files"].includes(table) ? { id: OTHER } : row, error: null };
      };
      const q = {
        select(value: string) { cols = value; state.selects.push(value); return q; },
        eq(key: string, value: string) { if (key === "token") token = value; return q; },
        in: () => q, ilike: () => q, is: () => q, order: () => q, limit: () => q,
        update: () => q,
        insert(values: Record<string, unknown>) { writing = true; state.inserts.push({ table, values }); return q; },
        maybeSingle() { single = true; return Promise.resolve(result()); },
        single() { single = true; return Promise.resolve(result()); },
        then(resolve: (value: unknown) => unknown) { return Promise.resolve(result()).then(resolve); },
      };
      return q;
    },
    rpc: async () => ({ data: null, error: null }),
    storage: { from: () => ({ upload: async () => ({ error: null }) }) },
  } as unknown as SupabaseClient<Database>;
}
vi.mock("@/integrations/supabase/client.server", () => ({ get supabaseAdmin() { return admin(); } }));
vi.mock("@/lib/cv-validation", () => ({ CV_MESSAGES: {}, validateCv: async () => state.cvValid ? { ok: true } : { ok: false, code: "cv_invalid", message: "Invalid CV" }, sanitizeFilename: (s: string) => s }));
vi.mock("@/lib/screening/structured.server", () => ({ storeApplicationAnswers: async () => {}, loadStructuredScreening: async () => ({ enabled: false, questions: [] }) }));
vi.mock("@/lib/cv-extractor.server", () => ({ extractCvText: async () => ({ needs_ocr: false, text: "Employment experience", chars: 3000 }) }));
vi.mock("@/lib/notifications.functions", () => ({ emitEventFromServer: async () => {} }));
vi.mock("@/lib/leads/lead-pipeline.server", () => ({ processLeadEvent: async () => {} }));
vi.mock("@/lib/application-confirmation-email.server", () => ({ sendApplicationConfirmationEmail: async () => ({ status: "sent" }) }));
vi.mock("@/lib/pipeline-runner.server", () => ({ runPipelineForMatch: async () => {} }));
vi.mock("@/lib/incident-logger.server", () => ({ logApplicationIncident: async () => {} }));
vi.mock("@/lib/qa-guard", () => ({ assertNoQaContamination: async () => ({ ok: true }) }));
vi.mock("@/lib/auth/caller-identity.server", () => ({ getCallerEmail: async () => null }));
vi.mock("@/lib/candidate/existing-application.server", () => ({ loadExistingApplicationSummary: async () => ({}) }));

beforeEach(() => {
  state.rows = {
    position_private_links: { position_id: POSITION, enabled: true },
    positions: { id: POSITION, organization_id: OTHER, title: "Counsel", status: "active", visibility: "private", is_test_record: false,
      organizations: { name: "Private Client", logo_url: "https://example.org/logo.png", is_test_record: false, is_demo: false },
      description: "Review legal contracts and work with the commercial team. ".repeat(3), requirements: ["Contract experience"],
      compensation: { currency: "USD", min: 100000, max: 150000 }, compensation_visibility: "internal", published_at: null,
    },
    candidate_profiles: { id: OTHER, user_id: OTHER, full_name: "Candidate", email: "candidate@example.org" },
    profiles: { id: OTHER, auth_user_id: OTHER },
    screening_questions: [], position_locations: [],
    applications: [{ id: OTHER, status: "submitted", applied_at: new Date().toISOString() }],
  };
  state.inserts = []; state.selects = []; state.cvValid = true;
});
const input = () => applySchema.parse({ position_id: POSITION, private_link_token: TOKEN, full_name: "Candidate Person", email: "candidate@example.org", phone: "+441234567890", country: "United Kingdom", city: "London", cv: { filename: "cv.pdf", mime: "application/pdf", base64: "YQ==" }, consent_terms: true, idempotency_key: "private-test-key" });

function pos() { return state.rows.positions as Record<string, unknown>; }
describe("private capability authorization", () => {
  it("generates URL-safe unpredictable tokens with at least 32 characters", () => {
    const first = generatePrivateLinkToken();
    expect(first).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    expect(generatePrivateLinkToken()).not.toBe(first);
  });
  it("admits an enabled link for an active private production role", async () => { expect(await resolvePrivatePositionId(TOKEN, admin())).toBe(POSITION); });
  it("refuses a wrong token", async () => { expect(await resolvePrivatePositionId("b".repeat(64), admin())).toBeNull(); });
  it("refuses a disabled link", async () => { state.rows.position_private_links = { position_id: POSITION, enabled: false }; expect(await resolvePrivatePositionId(TOKEN, admin())).toBeNull(); });
  it("refuses the previous token after replacement", async () => { expect(await resolvePrivatePositionId("c".repeat(64), admin())).toBeNull(); });
  it.each(["draft", "paused", "closed", "archived", "filled"])("refuses a %s role", async (status) => { pos().status = status; expect(await resolvePrivatePositionId(TOKEN, admin())).toBeNull(); });
  it("refuses a test role", async () => { pos().is_test_record = true; expect(await resolvePrivatePositionId(TOKEN, admin())).toBeNull(); });
  it("refuses a test organization", async () => { (pos().organizations as Record<string, unknown>).is_test_record = true; expect(await resolvePrivatePositionId(TOKEN, admin())).toBeNull(); });
  it("refuses a demo organization", async () => { (pos().organizations as Record<string, unknown>).is_demo = true; expect(await resolvePrivatePositionId(TOKEN, admin())).toBeNull(); });
  it("fails closed on database failure", async () => { expect(await resolvePrivatePositionId(TOKEN, { from: () => { throw new Error("failure"); } } as unknown as SupabaseClient<Database>)).toBeNull(); });
});
describe("the unchanged application pipeline with private authorization", () => {
  it("accepts a valid private application through the existing duplicate check", async () => { expect(await submitApplicationImpl(input())).toMatchObject({ ok: true, deduped: true }); });
  it("creates an application with private_link source and queues the unchanged review pipeline", async () => {
    state.rows.applications = [];
    const result = await submitApplicationImpl({ ...input(), source: "browser-untrusted" });
    expect(result).toMatchObject({ ok: true, deduped: false, tracking_path: `/apply/received/${OTHER}` });
    expect(state.inserts.find((r) => r.table === "applications")?.values).toMatchObject({ source: "private_link", source_channel: "private_link", position_id: POSITION });
    expect(state.inserts.find((r) => r.table === "candidate_matches")?.values).toMatchObject({ client_visibility: "hidden", admin_status: "pending" });
    expect(state.inserts.find((r) => r.table === "processing_jobs")?.values).toMatchObject({ job_type: "parse_and_score", status: "queued" });
    expect(JSON.stringify(state.inserts)).not.toContain(TOKEN);
  });
  it("cannot use a link to apply to another role", async () => { expect(await submitApplicationImpl({ ...input(), position_id: OTHER })).toMatchObject({ ok: false, code: "position_unavailable" }); expect(state.inserts).toEqual([]); });
  it("rejects a private application without a token", async () => { const { private_link_token: _, ...data } = input(); expect(await submitApplicationImpl(data)).toMatchObject({ ok: false, code: "position_unavailable" }); });
  it("rejects a token disabled between opening and submission", async () => { state.rows.position_private_links = { position_id: POSITION, enabled: false }; expect(await submitApplicationImpl(input())).toMatchObject({ ok: false, code: "position_unavailable" }); });
  it("keeps CV validation", async () => { state.cvValid = false; expect(await submitApplicationImpl(input())).toMatchObject({ ok: false, code: "cv_invalid" }); });
  it("keeps required questions", async () => { state.rows.screening_questions = [{ id: OTHER, question: "Experience?", required: true, answer_type: "text", dealbreaker: false }]; expect(await submitApplicationImpl(input())).toMatchObject({ ok: false, code: "answer_required" }); });
  it("creates a new public application with its original source and review gates", async () => {
    pos().visibility = "public"; state.rows.applications = [];
    const { private_link_token: _, ...data } = input();
    expect(await submitApplicationImpl(data)).toMatchObject({ ok: true, deduped: false });
    expect(state.inserts.find((r) => r.table === "applications")?.values).toMatchObject({ source: "public_job_board:private-test-key", source_channel: "public_job_board" });
    expect(state.inserts.find((r) => r.table === "candidate_matches")?.values).toMatchObject({ client_visibility: "hidden", admin_status: "pending" });
  });
  it("still accepts public applications without a token", async () => { pos().visibility = "public"; const { private_link_token: _, ...data } = input(); expect(await submitApplicationImpl(data)).toMatchObject({ ok: true }); });
});
describe("candidate-safe projection and URL privacy", () => {
  it("masks confidential identity and internal compensation and returns no notes", async () => {
    const result = await buildCandidatePosition(admin(), pos() as unknown as Parameters<typeof buildCandidatePosition>[1], true);
    expect(result).toMatchObject({ confidential: true, organization_name: "Confidential employer", organization_logo_url: null, compensation_public: null, syndicate: false });
    expect(JSON.stringify(result)).not.toContain("secret-notes");
    expect(JSON.stringify(result)).not.toContain("Private Client");
    expect(state.selects.some((s) => s === "intake_context" || s === "*")).toBe(false);
  });
  it("does not load analytics tags on private URLs", () => { expect(isWorkspacePath(`/private-role/${TOKEN}`)).toBe(true); expect(rb2bHeadScripts(`/private-role/${TOKEN}`)).toEqual([]); });
  it("never lowercases a secret token", () => { expect(lowerCasePathFor(`/private-role/${TOKEN.toUpperCase()}`)).toBeNull(); });
  it("strips tokens from attribution URLs", () => { expect(cleanUrl(`https://taasflow.com/private-role/${TOKEN}`)).toBe("https://taasflow.com/private-role"); });
});
