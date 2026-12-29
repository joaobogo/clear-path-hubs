import { decideScreeningEligibility } from "@/lib/scoring/screening-eligibility";
import type { Json } from "@/integrations/supabase/types";
// Application submission implementation (server-only).
//
// Extracted verbatim from the submitApplication server function so that both the
// public server function and the demo seeder run the exact same write path.
// Behaviour is unchanged: the server function still applies its public-rate
// guard before delegating here.
import { applySchema, composeLocation, type ApplyInput } from "./apply-schema";
import { normalizeCompletionSeconds } from "./jobs/apply-effort";
import { logApplicationIncident } from "./incident-logger.server";
import { assertNoQaContamination } from "@/lib/qa-guard";
import type { SubmitApplicationResult } from "./apply-types";
import { mergeReapplyConsent } from "./apply-consent";

export { applySchema };

function b64ToBytes(b64: string): Uint8Array {
  // Strip data-url prefix if present.
  const clean = b64.includes(",") ? b64.split(",", 2)[1] : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function ref6(id: string): string {
  return id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

export type SubmitApplicationOptions = {
  /**
   * False only for a staff import of someone who applied on another board
   * (staff-import.server.ts): the candidate is not sent the application-received
   * email, and the application records why. Every other step is unchanged.
   */
  notifyCandidate?: boolean;
};

export async function submitApplicationImpl(
  data: ApplyInput,
  options: SubmitApplicationOptions = {},
): Promise<SubmitApplicationResult> {
    const notifyCandidate = options.notifyCandidate !== false;
    const trace_id = crypto.randomUUID();
    // Set the moment the candidate's document is stored. Its presence in the
    // catch below is what separates "nothing reached us" from "we have their CV
    // and lost the rest", which are two completely different things to say.
    let orphanUpload: {
      fileId: string;
      candidateProfileId: string;
      filename: string;
      email: string;
      fullName: string;
    } | null = null;
    try {

      // Validate CV bytes first — cheap fail-fast.
      const bytes = b64ToBytes(data.cv.base64);
      const { validateCv, CV_MESSAGES } = await import("./cv-validation");
      const v = await validateCv(bytes, data.cv.filename, data.cv.mime);
      if (!v.ok) {
        return {
          ok: false,
          trace_id,
          code: v.code ?? "unknown",
          message: v.message ?? CV_MESSAGES.unknown,
        };
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      // Recheck the capability in the write path too (never trust a browser flag).
      const { resolvePrivatePositionId } = await import("./jobs/private-link.server");
      const privateAccess = data.private_link_token
        ? (await resolvePrivatePositionId(data.private_link_token, supabaseAdmin)) === data.position_id
        : false;
      if (data.private_link_token && !privateAccess) {
        return { ok: false, trace_id, code: "position_unavailable", message: "This role is no longer accepting applications." };
      }
      if (privateAccess) data = { ...data, source: "private_link" };
      // 1. Confirm the position is still active + complete, with authorized visibility.
      const { data: pos, error: posErr } = await supabaseAdmin
        .from("positions")
        .select("id,organization_id,title,status,visibility,description,requirements")
        .eq("id", data.position_id)
        .maybeSingle();
      if (posErr) throw posErr;
      if (
        !pos ||
        pos.status !== "active" ||
        (pos.visibility !== "public" && !(pos.visibility === "private" && privateAccess)) ||
        (pos.description ?? "").trim().length < 40 ||
        !Array.isArray(pos.requirements) ||
        (pos.requirements as unknown[]).length === 0
      ) {
        return {
          ok: false,
          trace_id,
          code: "position_unavailable",
          message: "This role is no longer accepting applications.",
        };
      }

      // 1b. Structured screening pilot (screening/structured.ts): a job with
      // its switch on asks its own structured questions instead of the
      // standard ones. Every other job reads nothing here and is unchanged.
      const { loadStructuredScreening, storeApplicationAnswers } = await import(
        "./screening/structured.server"
      );
      const structured = await loadStructuredScreening(data.position_id, supabaseAdmin);
      let structuredAnswers: Array<{ key: string; value: import("./screening/structured").StructuredValue }> = [];
      if (structured.enabled) {
        const { validateAnswers } = await import("./screening/structured");
        if (!data.linkedin_url || !/^https?:\/\/\S+\.\S+/.test(data.linkedin_url)) {
          return {
            ok: false,
            trace_id,
            code: "answer_required",
            message: "Please add your LinkedIn profile link, starting with https://",
          };
        }
        const checked = validateAnswers(structured.questions, data.structured_answers ?? []);
        if (!checked.ok) {
          return { ok: false, trace_id, code: "answer_required", message: checked.message };
        }
        structuredAnswers = checked.answers;
      }

      // 2. Validate screening answers reference this position's questions and cover all required.
      // A pilot job does not show its standard questions, so none is checked
      // or stored, and no standard dealbreaker can reject the application.
      const { data: standardQuestions, error: qErr } = await supabaseAdmin
        .from("screening_questions")
        .select("id,question,required,answer_type,dealbreaker,preferred_answer,updated_at")
        .eq("position_id", data.position_id);
      if (qErr) throw qErr;
      const questions = structured.enabled ? [] : standardQuestions;

      // Stamp which revision of the question set the candidate actually answered.
      const questionVersion = Math.max(
        1,
        ...(questions ?? []).map((q) =>
          Math.floor(new Date(q.updated_at as string).getTime() / 1000),
        ),
      );
      const qMap = new Map((questions ?? []).map((q) => [q.id, q]));
      const disqualifyingReasons: string[] = [];

      for (const q of questions ?? []) {
        const a = data.answers.find((x) => x.question_id === q.id);
        const empty =
          a == null ||
          a.value == null ||
          (typeof a.value === "string" && a.value.trim() === "") ||
          (Array.isArray(a.value) && a.value.length === 0);

        if (q.required && empty) {
          return {
            ok: false,
            trace_id,
            code: "answer_required",
            message: `Please answer the required screening question: "${q.question}"`,
          };
        }

      }
      // F-008: only dealbreaker = true questions can disqualify (shared rule).
      const screeningEligibility = decideScreeningEligibility(
        (questions ?? []).map((q) => ({
          question_id: q.id,
          question: q.question,
          dealbreaker: q.dealbreaker,
          answer_type: q.answer_type,
          preferred_answer: q.preferred_answer,
          value: data.answers.find((x) => x.question_id === q.id)?.value ?? null,
        })),
      );
      for (const c of screeningEligibility.checks) disqualifyingReasons.push(c.evidence.question);
      // Drop answers that don't match a question on this position.
      const cleanAnswers = data.answers.filter((a) => qMap.has(a.question_id));
      const isDisqualified = disqualifyingReasons.length > 0;


      // 3. Find or create candidate profile by lower(email).
      const emailLower = data.email.trim().toLowerCase();

      const qa = await assertNoQaContamination(supabaseAdmin, pos.organization_id, [
        data.full_name,
        emailLower,
      ]);
      if (!qa.ok) {
        return {
          ok: false,
          trace_id,
          code: "qa_fixture_blocked",
          message: qa.reason ?? "Invalid input",
        };
      }

      const { data: existingCp, error: cpFindErr } = await supabaseAdmin
        .from("candidate_profiles")
        .select(
          "id,current_cv_file_id,user_id,full_name,phone,location,country,region,city,linkedin_url,portfolio_url,website_url,consent",
        )
        .ilike("email", emailLower)
        .maybeSingle();
      if (cpFindErr) throw cpFindErr;

      // An anonymous submission proves nothing about who owns this address, so
      // it must never overwrite an existing profile's personal details. Only a
      // signed-in caller with a confirmed matching address is the owner.
      const { getCallerEmail } = await import("@/lib/auth/caller-identity.server");
      const callerEmail = await getCallerEmail();
      const isProfileOwner = !!existingCp && callerEmail === emailLower;

      const locationText = composeLocation({
        city: data.city,
        region: data.region,
        country: data.country,
      });
      const locationFields = {
        location: locationText || null,
        country: data.country || null,
        region: data.region || null,
        city: data.city || null,
        linkedin_url: data.linkedin_url || null,
        portfolio_url: data.portfolio_url || null,
        website_url: data.website_url || null,
      };

      let candidateProfileId: string;
      if (existingCp) {
        candidateProfileId = existingCp.id;
        const proposed: Record<string, unknown> = {
          full_name: data.full_name,
          phone: data.phone || null,
          ...locationFields,
        };
        let patch: Record<string, unknown>;
        if (isProfileOwner) {
          // Verified owner: a returning candidate may update their own details.
          // Consent is merged, not replaced: it also holds the parsed CV facts,
          // their provenance and the fields a person locked.
          patch = {
            ...proposed,
            consent: mergeReapplyConsent(
              (existingCp as { consent?: unknown }).consent,
              data.network_opt_in,
            ),
          };
        } else {
          // Unverified submitter: fill blanks only, never replace stored values.
          const row = existingCp as unknown as Record<string, unknown>;
          patch = {};
          for (const [key, value] of Object.entries(proposed)) {
            const current = row[key];
            const isBlank =
              current === null ||
              current === undefined ||
              (typeof current === "string" && current.trim() === "");
            if (isBlank && value !== null && value !== undefined && value !== "") {
              patch[key] = value;
            }
          }
        }
        if (Object.keys(patch).length > 0) {
          await supabaseAdmin
            .from("candidate_profiles")
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .update(patch as any)
            .eq("id", candidateProfileId);
        }
      } else {
        const { data: cpNew, error: cpErr } = await supabaseAdmin
          .from("candidate_profiles")
          .insert({
            full_name: data.full_name,
            email: emailLower,
            phone: data.phone || null,
            ...locationFields,
            consent: {
              terms: true,
              network_opt_in: data.network_opt_in,
              created_at: new Date().toISOString(),
            },
          })
          .select("id")
          .single();
        if (cpErr) throw cpErr;
        candidateProfileId = cpNew.id;
      }
      const profileIsNew = !existingCp;


      // 3b. Candidate account. An applicant who is not signed in may set a
      // password here so they can track this application in their portal.
      // Never overwrite an existing account's password.
      let accountOutcome: "created" | "existing" | "none" = "none";
      let authUserId: string | null = existingCp?.user_id ?? null;

      if (!authUserId) {
        // Someone may already have an auth account with this email even if the
        // candidate profile is not linked yet — reuse it instead of creating.
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("auth_user_id")
          .ilike("email", emailLower)
          .maybeSingle();
        if (existingProfile?.auth_user_id) {
          authUserId = existingProfile.auth_user_id as string;
          accountOutcome = "existing";
        }
      } else {
        accountOutcome = "existing";
      }

      // Creating a login is only offered when this submission is not touching
      // someone else's stored profile: either the profile is brand new, or the
      // caller is the verified owner. Otherwise a stranger could claim it.
      const mayTouchAccount = profileIsNew || isProfileOwner;

      if (!authUserId && data.password && mayTouchAccount) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const admin = supabaseAdmin as any;
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email: emailLower,
          password: data.password,
          // Applicants sign in straight away to track their application; the
          // application-received email they get serves as the record of the
          // account. Confirmation is not required.
          email_confirm: true,
          user_metadata: { full_name: data.full_name, role: "candidate" },
        });
        if (createErr) {
          // Most likely the address is already registered — find and reuse it.
          const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const found = list?.users?.find(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (u: any) => (u.email ?? "").toLowerCase() === emailLower,
          );
          if (found) {
            authUserId = found.id as string;
            accountOutcome = "existing";
          } else {
            console.error("[submitApplication] account create failed", trace_id, createErr);
          }
        } else if (created?.user?.id) {
          authUserId = created.user.id as string;
          accountOutcome = "created";
        }
      }

      if (authUserId) {
        // Only link an account to this profile when the profile is new to this
        // submission, the caller is its verified owner, or it is already linked.
        const mayLink =
          profileIsNew || isProfileOwner || existingCp?.user_id === authUserId;
        if (mayLink) {
          await supabaseAdmin
            .from("candidate_profiles")
            .update({ user_id: authUserId })
            .eq("id", candidateProfileId)
            .is("user_id", null);
        }
        const { data: prof } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("auth_user_id", authUserId)
          .maybeSingle();
        if (!prof) {
          await supabaseAdmin.from("profiles").insert({
            auth_user_id: authUserId,
            email: emailLower,
            full_name: data.full_name,
            status: "active",
          });
        }
      }



      // 4. Idempotency short-circuit: an existing non-withdrawn application for this
      // (candidate, position) IS this submission. Rapid double taps, a retried request
      // or a reload all resolve to the original reference — never an error, and never a
      // second confirmation email (we return before any notification is emitted).
      // A withdrawn, rejected or archived earlier application is closed: it does
      // not block a fresh submission, and we say so on the confirmation.
      const CLOSED_STATUSES = ["withdrawn", "rejected", "archived"] as const;
      const { data: allPrior, error: appFindErr } = await supabaseAdmin
        .from("applications")
        .select("id,created_at,status,applied_at")
        .eq("candidate_profile_id", candidateProfileId)
        .eq("position_id", data.position_id)
        .order("created_at", { ascending: true });
      if (appFindErr) throw appFindErr;
      const existingApp = (allPrior ?? []).find(
        (a) => !CLOSED_STATUSES.includes(a.status as (typeof CLOSED_STATUSES)[number]),
      );
      const priorClosed = (allPrior ?? []).some((a) =>
        CLOSED_STATUSES.includes(a.status as (typeof CLOSED_STATUSES)[number]),
      );

      if (existingApp) {
        // If the duplicate application was submitted very recently (within 5 minutes),
        // we assume it's a double-click or accidental refresh and return the existing record.
        const submittedAt = new Date(existingApp.applied_at || (existingApp as any).created_at).getTime();
        const now = Date.now();
        const diffMinutes = (now - submittedAt) / 1000 / 60;

        if (diffMinutes < 5) {
          const { loadExistingApplicationSummary } = await import(
            "./candidate/existing-application.server"
          );
          return {
            ok: true,
            application_id: existingApp.id,
            reference: ref6(existingApp.id),
            tracking_path: `/apply/received/${existingApp.id}`,
            deduped: true,
            existing: await loadExistingApplicationSummary(existingApp.id),
            account: accountOutcome,
          };
        }

        // If it's an older application, we reject the submission with a clear message.
        return {
          ok: false,
          trace_id,
          code: "already_applied",
          message: `You have already applied for the ${pos.title} role. You can check your application status or update your details in your candidate portal.`,
        };
      }


      // 5. Upload CV to private storage. The storage key is fully server-generated;
      //    the sanitised original name is only a trailing, path-free label.
      //
      //    Before uploading, look for a document this same candidate already sent
      //    that never got attached to an application. That is the signature of an
      //    earlier submit that failed after the upload: without this check, every
      //    retry stores another copy of the identical file and the person shows up
      //    as several evidence-less uploads instead of one person trying twice.
      const { sanitizeFilename } = await import("./cv-validation");
      const cleanName = sanitizeFilename(data.cv.filename);

      let reusedFileId: string | null = null;
      if (v.sha256) {
        const { data: priorUpload } = await supabaseAdmin
          .from("files")
          .select("id")
          .eq("candidate_profile_id", candidateProfileId)
          .eq("checksum", v.sha256)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (priorUpload?.id) {
          const { data: attached } = await supabaseAdmin
            .from("applications")
            .select("id")
            .eq("cv_file_id", priorUpload.id)
            .limit(1)
            .maybeSingle();
          if (!attached) reusedFileId = priorUpload.id as string;
        }
      }

      let fileId: string;
      if (reusedFileId) {
        fileId = reusedFileId;
      } else {
        const storagePath = `candidate/${candidateProfileId}/${crypto.randomUUID()}-${cleanName}`;
        const upload = await supabaseAdmin.storage
          .from("cvs")
          .upload(storagePath, bytes, {
            contentType: "application/pdf",
            upsert: false,
          });
        if (upload.error) throw upload.error;

        // 6. Insert files row — canonical original PDF, queued for parsing.
        const { data: fileRow, error: fileErr } = await supabaseAdmin
          .from("files")
          .insert({
            owner_user_id: authUserId,
            candidate_profile_id: candidateProfileId,
            storage_bucket: "cvs",
            storage_path: storagePath,
            filename: cleanName,
            mime_type: "application/pdf",
            size: bytes.length,
            checksum: v.sha256 ?? null,
            file_status: "ready",
            parse_state: "queued",
            page_count: v.page_count ?? null,
            upload_source: "candidate_application",
          })
          .select("id")
          .single();
        if (fileErr) throw fileErr;
        fileId = fileRow.id as string;
      }
      // From here on the candidate's document is in our hands. If anything below
      // fails, the catch must say so honestly rather than implying nothing arrived.
      orphanUpload = { fileId, candidateProfileId, filename: cleanName, email: emailLower, fullName: data.full_name };
      const fileRow = { id: fileId };

      // Step 6b: Detect image-only/unreadable PDF immediately.
      const { extractCvText } = await import("./cv-extractor.server");
      const ext = await extractCvText(bytes, "application/pdf", cleanName);
      if (ext.needs_ocr) {
        await supabaseAdmin
          .from("files")
          .update({
            parse_state: "review_required",
            parse_error_code: ext.reason === "cv_unreadable" || ext.chars === 0 ? "cv_unreadable" : "text_layer_missing",
            parse_error: ext.reason ?? "Unreadable CV — OCR needed.",
            extracted_text: ext.text || null,
          })
          .eq("id", fileId);

        // Notify staff of unreadable CV immediately.
        try {
          const { processLeadEvent } = await import("./leads/lead-pipeline.server");
          await processLeadEvent({
            leadType: "candidate_application",
            sourceId: fileId,
            source: "unreadable_cv_on_submit",
            sourcePage: privateAccess ? "/private-role" : `/jobs/${data.position_id}/apply`,
            fullName: data.full_name,
            email: emailLower,
            facts: [
              { label: "Issue", value: "Unreadable PDF/Scanned Image" },
              { label: "Reason", value: ext.reason ?? "unknown" },
              { label: "Characters extracted", value: String(ext.chars) },
              { label: "Trace", value: trace_id },
            ],
            recordTable: "files",
            recordId: fileId,
            positionId: data.position_id,
            linkPath: "/admin/candidates",
            priority: "standard",
          });
        } catch (notifyErr) {
          console.error("[submitApplication] unreadable CV lead failed", trace_id, notifyErr);
        }
      }



      // Point candidate profile at latest CV — but never replace a stored CV on
      // an existing profile unless the caller is its verified owner. The CV is
      // always pinned to this application below either way.
      if (profileIsNew || isProfileOwner || !existingCp?.current_cv_file_id) {
        await supabaseAdmin
          .from("candidate_profiles")
          .update({ current_cv_file_id: fileId })
          .eq("id", candidateProfileId);
      }


      // 7. Create application (unique active constraint protects against races).
      const { data: appRow, error: appErr } = await supabaseAdmin
        .from("applications")
        .insert({
          candidate_profile_id: candidateProfileId,
          position_id: data.position_id,
          // Pin the exact CV version submitted with this application so a later
          // CV replacement never rewrites this application's history.
          cv_file_id: fileRow.id,
          source: privateAccess ? "private_link" : `${data.source}:${data.idempotency_key}`,

          source_channel: data.source,
          // Outreach campaign id from the link's utm_campaign (e.g. "E135").
          source_campaign: data.attribution?.utm_campaign || null,
          status: "submitted",
          // Honest input for the "how long does this take" line on the job
          // page. Out-of-range values are dropped, not clamped into the median.
          completion_seconds: normalizeCompletionSeconds(data.elapsed_seconds),

          cover_letter: data.cover_letter || null,
          portfolio_url: data.portfolio_url || null,
          accommodation_request: data.accommodation_request || null,
          question_version: questionVersion,
          consent: {
            terms: true,
            network_opt_in: data.network_opt_in,
            source: data.source,
            question_version: questionVersion,
            accepted_at: new Date().toISOString(),
            ...(data.attribution ? { attribution: data.attribution } : {}),
          },
        })
        .select("id")
        .single();

      if (appErr) {
        // Unique-index race → the concurrent request won; return its reference.
        const { data: raceRows } = await supabaseAdmin
          .from("applications")
          .select("id,created_at")
          .eq("candidate_profile_id", candidateProfileId)
          .eq("position_id", data.position_id)
          .not("status", "in", "(withdrawn,rejected,archived)")
          .order("created_at", { ascending: true })
          .limit(1);
        const race = raceRows?.[0];
        if (race) {
          const { loadExistingApplicationSummary } = await import(
            "./candidate/existing-application.server"
          );
          return {
            ok: true,
            application_id: race.id,
            reference: ref6(race.id),
            tracking_path: `/apply/received/${race.id}`,
            deduped: true,
            existing: await loadExistingApplicationSummary(race.id),
            account: accountOutcome,
          };
        }
        throw appErr;
      }


      // 8. Store screening answers (idempotent by unique (application_id, question_id)).
      if (cleanAnswers.length > 0) {
        const rows = cleanAnswers.map((a) => ({
          application_id: appRow.id,
          question_id: a.question_id,
          answer: { value: a.value },
        }));
        const { error: aaErr } = await supabaseAdmin
          .from("application_answers")
          .upsert(rows, { onConflict: "application_id,question_id" });
        if (aaErr) throw aaErr;
      }

      // 8b. Structured screening pilot answers, beside the application.
      if (structured.enabled) {
        await storeApplicationAnswers(supabaseAdmin, {
          applicationId: appRow.id,
          positionId: data.position_id,
          answers: structuredAnswers,
          linkedinUrl: data.linkedin_url ?? null,
          basedIn: composeLocation({ city: data.city, country: data.country }) || null,
          questions: structured.questions,
        });
      }

      // 9. Create candidate_match (unique on application_id).
      // A Loom link in the application becomes the match's intro video. The
      // schema already rejected non-Loom input; canonicalise before storing so
      // the row-level CHECK (https://www.loom.com/share/<id>) always passes.
      let introVideoUrl: string | null = null;
      if (data.loom_url) {
        const { parseLoomLink } = await import("./media/loom-link");
        introVideoUrl = parseLoomLink(data.loom_url)?.url ?? null;
      }
      const { data: matchRow, error: cmErr } = await supabaseAdmin
        .from("candidate_matches")
        .insert({
          application_id: appRow.id,
          candidate_profile_id: candidateProfileId,
          position_id: data.position_id,
          organization_id: pos.organization_id,
          intro_video_url: introVideoUrl,
          intro_video_added_by: introVideoUrl ? authUserId : null,
          intro_video_added_at: introVideoUrl ? new Date().toISOString() : null,
          stage: isDisqualified ? "not_moving_forward" : "new",
          admin_status: isDisqualified ? "rejected" : "pending",
          client_visibility: "hidden",
          eligibility_status: isDisqualified ? "not_eligible" : "eligible",
          processing_state: "queued",
        })


        .select("id")
        .maybeSingle();
      if (cmErr && !String(cmErr.message).toLowerCase().includes("duplicate")) throw cmErr;
      let matchId = matchRow?.id as string | undefined;
      if (!matchId) {
        const { data: existingMatch } = await supabaseAdmin
          .from("candidate_matches")
          .select("id")
          .eq("application_id", appRow.id)
          .maybeSingle();
        matchId = existingMatch?.id;
      }

      // F-008: Record eligibility checks for disqualified candidates.
      if (matchId && isDisqualified) {
        const checkRows = screeningEligibility.checks.map((c) => ({
          ...c,
          candidate_match_id: matchId,
          position_id: data.position_id,
          organization_id: pos.organization_id,
          evidence: c.evidence as unknown as NonNullable<Json>,
        }));
        await supabaseAdmin
          .from("eligibility_checks")
          .upsert(checkRows, { onConflict: "candidate_match_id,qualifier_key" });

      }


      // 10. Enqueue processing job (drain fallback).
      await supabaseAdmin.from("processing_jobs").insert({
        entity_type: "application",
        entity_id: appRow.id,
        job_type: "parse_and_score",
        status: "queued",
        trace_id,
      });

      // 10b. Automatic pipeline — fire-and-forget. Do NOT await; the applicant
      // must not wait for LLM hydration. If the runner is interrupted, the
      // pg_cron drain endpoint picks up the queued/stuck row within minutes.
      if (matchId) {
        try {
          const { runPipelineForMatch } = await import("./pipeline-runner.server");
          void runPipelineForMatch(matchId).catch((e) => {
            console.error("[submitApplication] pipeline error", trace_id, e);
          });
        } catch (kickErr) {
          console.error("[submitApplication] pipeline kick failed", trace_id, kickErr);
        }
      }


      // Emit canonical lifecycle events (idempotent).
      try {
        const { emitEventFromServer } = await import("./notifications.functions");
        // 1) admin queue: new application received
        await emitEventFromServer({
          event: "application_received",
          scope: appRow.id,
          organization_id: pos.organization_id,
          position_id: data.position_id,
          application_id: appRow.id,
          candidate_profile_id: candidateProfileId,
          link_path: `/admin/candidates`,
        });
        // 2) candidate confirmation (only if this candidate is signed in / has an auth user)
        const { data: cp } = await supabaseAdmin
          .from("candidate_profiles")
          .select("user_id")
          .eq("id", candidateProfileId)
          .maybeSingle();
        if (cp?.user_id && notifyCandidate) {
          await emitEventFromServer({
            event: "application_received",
            scope: `candidate:${appRow.id}`,
            application_id: appRow.id,
            candidate_profile_id: candidateProfileId,
            recipients: [{ user_id: cp.user_id, audience: "candidate", link_path: `/me/applications/${appRow.id}` }],
          });
        }
      } catch (emitErr) {
        console.error("[submitApplication] emit failed", trace_id, emitErr);
      }

      // Unified lead notification: Teams + internal email + delivery record.
      // Candidate contact details stay inside the internal channel only.
      try {
        const { processLeadEvent } = await import("./leads/lead-pipeline.server");
        await processLeadEvent({
          leadType: "candidate_application",
          sourceId: appRow.id,
          source: privateAccess ? "private_link" : "job_board_application",
          sourcePage: privateAccess ? "/private-role" : `/jobs/${data.position_id}/apply`,
          fullName: data.full_name,
          email: data.email ?? null,
          facts: [
            { label: "Role", value: pos.title },
            { label: "Reference", value: ref6(appRow.id) },
            // Structured screening pilot: the answers in one line, with any
            // flags, so the reviewer sees them before opening the candidate.
            ...(structured.enabled
              ? [
                  {
                    label: "Screening",
                    value: await (async () => {
                      const m = await import("./screening/structured");
                      const stored = structuredAnswers.map((a) => ({
                        key: a.key,
                        value: a.value,
                        status: "answered" as const,
                        source: "candidate" as const,
                      }));
                      return m.summaryLine(
                        structured.questions,
                        stored,
                        m.answerFlags(structured.questions, stored),
                      );
                    })(),
                  },
                ]
              : []),
          ],
          recordTable: "applications",
          recordId: appRow.id,
          organizationId: pos.organization_id,
          positionId: data.position_id,
          linkPath: "/admin/candidates",
        });
      } catch (notifyErr) {
        console.error("[submitApplication] lead notification failed", trace_id, notifyErr);
      }

      // Candidate confirmation — non-critical, but recorded on the application
      // so staff can see and retry genuine delivery failures. A staff import
      // sends none and leaves the fields empty: it is not a failed delivery,
      // and the import's own audit record says why no email went.
      if (notifyCandidate) try {
        const { sendApplicationConfirmationEmail } = await import("./application-confirmation-email.server");
        const result = await sendApplicationConfirmationEmail(supabaseAdmin, appRow.id);
        if (result.status !== "sent" && result.status !== "already_sent") {
          console.warn(
            "[submitApplication] confirmation not sent",
            trace_id,
            appRow.id,
            result.reason ?? "unknown",
          );
        }
      } catch (mailErr) {
        console.error("[submitApplication] confirmation email failed", trace_id, mailErr);
      }




      const result: SubmitApplicationResult = {
        ok: true,
        application_id: appRow.id,
        match_id: matchId,
        reference: ref6(appRow.id),
        tracking_path: `/apply/received/${appRow.id}`,
        deduped: false,
        prior_closed: priorClosed,
        account: accountOutcome,
      };

      if (ext.needs_ocr) {
        (result as any).warning = "unreadable_file";
        (result as any).message =
          ext.reason === "cv_unreadable" || ext.chars === 0
            ? "Your application was received, but we couldn't read the text in your PDF. Please ensure it's not a scanned image, or our team will review it manually."
            : "Your application was received, but we couldn't extract enough text from your PDF. Our team will review it manually.";
      }

      return result;
    } catch (err: any) {
      console.error("[submitApplication]", trace_id, err);

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await logApplicationIncident(supabaseAdmin, {
        email: data.email,
        role_id: data.position_id,
        trace: err.stack || err.message,
        context: { trace_id, input: { email: data.email, position_id: data.position_id } },
      });

      if (orphanUpload) {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          // Terminal on purpose. No application row exists behind this file, so
          // no worker can ever consume it — writing it `queued` would leave a
          // phantom job sitting in the queue forever. It is recorded as a
          // failure with a reason so the exception board and the evidence-gaps
          // alert below are the (human) path back.
          await supabaseAdmin.from("processing_jobs").insert({
            entity_type: "file",
            entity_id: orphanUpload.fileId,
            job_type: "parse",
            status: "failed",
            attempts: 1,
            error_code: "orphan_upload_no_application",
            error_message:
              "CV stored but the application row was never created, so there is nothing to parse against. Needs manual recovery.",
            trace_id,
            started_at: new Date().toISOString(),
            completed_at: new Date().toISOString(),
          });

        } catch (jobErr) {
          console.error("[submitApplication] orphan parse enqueue failed", trace_id, jobErr);
        }
        try {
          const { processLeadEvent } = await import("./leads/lead-pipeline.server");
          await processLeadEvent({
            leadType: "candidate_application",
            sourceId: orphanUpload.fileId,
            source: "application_submit_incomplete",
            sourcePage: data.private_link_token ? "/private-role" : `/jobs/${data.position_id}/apply`,
            fullName: orphanUpload.fullName,
            email: orphanUpload.email,
            facts: [
              { label: "What happened", value: "CV stored, application record not created" },
              { label: "Document", value: orphanUpload.filename },
              { label: "Trace", value: trace_id },
            ],
            recordTable: "files",
            recordId: orphanUpload.fileId,
            positionId: data.position_id,
            linkPath: "/admin/evidence-gaps",
            priority: "high",
          });
        } catch (notifyErr) {
          console.error("[submitApplication] orphan alert failed", trace_id, notifyErr);
        }
        return {
          ok: false,
          trace_id,
          code: "submit_incomplete",
          message:
            "Your CV was received, but we could not finish creating your application. Our team has been alerted and will process it manually — you do not need to upload it again. Reference: " +
            trace_id.slice(0, 8).toUpperCase() +
            ".",
        };
      }

      return {
        ok: false,
        trace_id,
        code: "internal_error",
        message: "Something went wrong on our end. Please try again in a moment.",
      };
    }

}
