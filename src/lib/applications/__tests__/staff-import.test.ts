import { beforeEach, describe, expect, it, vi } from "vitest";

const submit = vi.fn();
vi.mock("@/lib/apply.server", () => ({ submitApplicationImpl: (...a: unknown[]) => submit(...a) }));
vi.mock("@/lib/notes/notes-access.server", () => ({
  addStructuredNote: vi.fn(async () => ({ note_id: "note-1", organization_id: "org-1" })),
  writeNoteAudit: vi.fn(async () => undefined),
}));

import { staffImportApplication } from "@/lib/applications/staff-import.server";

type Rows = Record<string, unknown[]>;
function fakeAdmin(rows: Rows, inserts: Array<{ table: string; row: unknown }>) {
  return {
    from(table: string) {
      const q: Record<string, unknown> = {};
      const result = () => ({ data: rows[table] ?? [] });
      for (const m of ["select", "ilike", "eq", "in", "order", "limit"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: (rows[table] ?? [])[0] ?? null });
      q.then = (res: (v: unknown) => unknown) => Promise.resolve(result()).then(res);
      q.insert = async (row: unknown) => {
        inserts.push({ table, row });
        return { error: null };
      };
      return q;
    },
  };
}

const application = {
  position_id: "a781288f-cf6f-45d6-b78f-5db5a846bc15",
  full_name: "Test Person",
  email: "Test@Example.org",
  phone: "+44 7000 000000",
  country: "United Kingdom",
  city: "London",
  cv: { filename: "cv.pdf", mime: "application/pdf", base64: "JVBERi0=" },
  consent_terms: true,
  idempotency_key: "import-test-0001",
  password: "should-not-pass",
};

describe("staffImportApplication", () => {
  beforeEach(() => submit.mockReset());

  it("runs the form's write path without the candidate email or an account", async () => {
    submit.mockResolvedValue({ ok: true, application_id: "app-1", match_id: "m-1", reference: "APP001" });
    const inserts: Array<{ table: string; row: unknown }> = [];
    const admin = fakeAdmin(
      {
        candidate_profiles: [],
        applications: [{ id: "app-1", candidate_profile_id: "cp-1", cv_file_id: "f-1" }],
        files: [{ id: "f-1", storage_path: "cp-1/cv.pdf" }],
        positions: [{ organization_id: "org-1" }],
      },
      inserts,
    );
    const out = await staffImportApplication(
      { application, source_label: "Manatal (Adzuna)", internal_note: "Source: Manatal" },
      "staff-1",
      { admin },
    );
    expect(out.ok).toBe(true);
    const [sent, opts] = submit.mock.calls[0] as [Record<string, unknown>, Record<string, unknown>];
    expect(opts).toEqual({ notifyCandidate: false });
    expect(sent.password).toBeUndefined();
    expect(sent.source).toBe("public_job_board");
    const audit = inserts.find((i) => i.table === "audit_events")?.row as { action: string; after_state: Record<string, unknown> };
    expect(audit.action).toBe("application.staff_import");
    expect(audit.after_state.source_label).toBe("Manatal (Adzuna)");
    expect(audit.after_state.candidate_email_sent).toBe(false);
  });

  it("refuses an email that already applied to the role", async () => {
    const admin = fakeAdmin({ candidate_profiles: [{ id: "cp-1" }], applications: [{ id: "app-0" }] }, []);
    const out = await staffImportApplication({ application, source_label: "Manatal (Adzuna)" }, "staff-1", { admin });
    expect(out.ok).toBe(false);
    expect(submit).not.toHaveBeenCalled();
  });
});

describe("staffImportApplication with a staged CV", () => {
  beforeEach(() => submit.mockReset());
  it("reads the staged file into the form's input and removes it", async () => {
    submit.mockResolvedValue({ ok: true, application_id: "app-1", match_id: null, reference: "APP001" });
    const removed: string[][] = [];
    const base = fakeAdmin({ candidate_profiles: [], applications: [], files: [], positions: [] }, []);
    const admin = {
      ...base,
      storage: {
        from: () => ({
          download: async () => ({ data: new Blob([new Uint8Array([37, 80, 68, 70])]), error: null }),
          remove: async (p: string[]) => {
            removed.push(p);
            return { error: null };
          },
        }),
      },
    };
    const staged = { ...application, cv: { filename: "cv.pdf", mime: "application/pdf", staging_path: "staff-imports/x.pdf" } };
    const out = await staffImportApplication({ application: staged, source_label: "Manatal (Adzuna)" }, "staff-1", { admin });
    expect(out.ok).toBe(true);
    const [sent] = submit.mock.calls[0] as [{ cv: { base64: string } }];
    expect(sent.cv.base64).toBe("JVBERg==");
    expect(removed).toEqual([["staff-imports/x.pdf"]]);
  });
});
