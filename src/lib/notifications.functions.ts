import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  EVENT_TYPES,
  RETIRED_SCHEDULING_EVENTS,
  type Audience,
  type EventType,
  copyFor,
  eventKey,
} from "./events";
import { subjectBody } from "./notifications/subject-body";

/**
 * emitEventFromServer
 * -------------------
 * Server-only helper. Import from a *.server.ts or dynamically from a server-fn
 * handler. Idempotent by construction: (event_type, scope) -> single event row,
 * and (event, recipient) -> at most one notification per recipient.
 */
export async function emitEventFromServer(args: {
  event: EventType;
  scope: string; // stable identifier for the real-world event (e.g. application id)
  organization_id?: string | null;
  position_id?: string | null;
  application_id?: string | null;
  candidate_match_id?: string | null;
  candidate_profile_id?: string | null;
  actor_user_id?: string | null;
  payload?: Record<string, unknown>;
  // Explicit recipients. If omitted for audience 'client', fans out to org members.
  recipients?: Array<{ user_id: string; audience: Audience; link_path?: string }>;
  link_path?: string;
  /**
   * A link per side, for an event both the client and staff are told about:
   * each opens their own page. Falls back to link_path.
   */
  link_path_by_audience?: Partial<Record<Audience, string>>;
  /**
   * Names the record this notification is about, for the STAFF feed only.
   *
   * Three "CV parsing failed — A CV could not be parsed and needs attention"
   * items sat on the admin feed, none naming its document. Idempotency is per
   * match, so those were three different candidates — but the operator could
   * not tell that from the feed, and read it against a parse-failure queue of
   * one and a health tile of two with no way to reconcile the three numbers
   * (audit 1 Sep, F40). The copy was generic because the tier rule's `affects`
   * is a static class string; nothing ever carried the subject.
   *
   * Applied to admin rows ONLY. Client and candidate copy must never name a
   * candidate — that rule predates this and is enforced by the guard test.
   */
  subject_label?: string | null;
  /**
   * The record a side's notification is about, when it is not the most
   * specific id above. "New candidate delivered" tells the client about the
   * role (so the bell groups repeats by role and names it), while the
   * candidate match still identifies the event itself.
   */
  entity_by_audience?: Partial<Record<Audience, { type: "position"; id: string }>>;
}) {
  // Interview scheduling is gone: never store or send these.
  if (RETIRED_SCHEDULING_EVENTS.has(args.event)) return { event_id: null, delivered: 0 };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // A "new message" notification that opens an empty thread is a dead end for
  // the reader, so a message event that points at a conversation with no
  // messages is dropped instead of stored.
  if (args.event === "message_sent") {
    const conversationId = (args.link_path ?? "").match(
      /\/conversations\/([0-9a-fA-F-]{36})\b/,
    )?.[1];
    if (conversationId) {
      const { count } = await supabaseAdmin
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", conversationId);
      if (!count) return { event_id: null, delivered: 0 };
    }
  }



  const key = eventKey(args.event, args.scope);
  // Idempotent insert of the event
  const { data: existing } = await supabaseAdmin
    .from("notification_events")
    .select("id")
    .eq("idempotency_key", key)
    .maybeSingle();

  let eventId: string;
  if (existing) {
    eventId = existing.id as string;
  } else {
    const { data: inserted, error } = await supabaseAdmin
      .from("notification_events")
      .insert({
        event_type: args.event,
        idempotency_key: key,
        organization_id: args.organization_id ?? null,
        position_id: args.position_id ?? null,
        application_id: args.application_id ?? null,
        candidate_match_id: args.candidate_match_id ?? null,
        candidate_profile_id: args.candidate_profile_id ?? null,
        actor_user_id: args.actor_user_id ?? null,
        payload: (args.payload ?? {}) as never,
      })
      .select("id")
      .single();
    if (error) throw error;
    eventId = inserted.id as string;
  }

  // Resolve recipients
  let recipients = args.recipients ?? [];
  if (recipients.length === 0) {
    // Auto-fanout to org viewers (client audience) + platform staff (admin audience)
    const buckets: Array<{ user_id: string; audience: Audience; link_path?: string }> = [];
    const seen = new Set<string>();
    // Nobody is told about their own action: a self-notification is noise and
    // it inflated the unread badge of whoever just clicked the button.
    const actorId = args.actor_user_id ?? null;
    // A message never notifies the side that wrote it — staff writing into a
    // client thread must not raise "New client message" for the staff bell,
    // and a client teammate must not raise "New message from TaaSFlow".
    let suppressed: Audience | null = null;
    if (args.event === "message_sent" && actorId) {
      const { data: actorRoles } = await supabaseAdmin
        .from("memberships")
        .select("role")
        .eq("user_id", actorId)
        .eq("status", "active");
      const roles = (actorRoles ?? []).map((r) => r.role as string);
      if (roles.some((r) => r === "platform_admin" || r === "operations")) suppressed = "admin";
      else if (roles.some((r) => r.startsWith("client_"))) suppressed = "client";
      else suppressed = "candidate";
    }
    const push = (user_id: string, audience: Audience) => {
      if (actorId && user_id === actorId) return;
      if (suppressed && audience === suppressed) return;
      const k = `${user_id}:${audience}`;
      if (seen.has(k)) return;
      seen.add(k);
      buckets.push({ user_id, audience, link_path: args.link_path_by_audience?.[audience] ?? args.link_path });
    };

    if (args.organization_id) {
      const { data: members } = await supabaseAdmin
        .from("memberships")
        .select("user_id, role")
        .eq("organization_id", args.organization_id)
        .eq("status", "active");
      for (const m of members ?? []) {
        const role = m.role as string;
        if (role.startsWith("client_")) {
          push(m.user_id as string, "client");
        } else if (role === "platform_admin" || role === "operations") {
          push(m.user_id as string, "admin");
        }
      }
    }

    // Platform staff are not members of the client workspace, so an org-only
    // fanout left admin-audience events (a new application, for one) with zero
    // notifications and nothing in the staff bell. Staff seats are global —
    // matching public.is_platform_staff — so they are resolved separately.
    // Only events that actually have admin copy reach them.
    if (copyFor("admin", args.event)) {
      const { data: staff } = await supabaseAdmin
        .from("memberships")
        .select("user_id")
        .eq("status", "active")
        .in("role", ["platform_admin", "operations"]);
      for (const s of staff ?? []) push(s.user_id as string, "admin");
    }
    recipients = buckets;
  }
  // An explicit recipient list must obey the same rule as the fanout: never
  // notify the person who performed the action.
  if (args.actor_user_id) {
    recipients = recipients.filter((r) => r.user_id !== args.actor_user_id);
  }

  if (recipients.length === 0) return { event_id: eventId, delivered: 0 };

  // Actor enrichment and identity for the bell. Client- and candidate-facing
  // copy never names an individual staff member: the bell must agree with the
  // Messages thread, which renders staff as the team persona.
  let actorName: string | null = null;
  let actorNameMasked: string | null = null;
  if (args.actor_user_id) {
    const { resolveStaffPersona } = await import("./staff-persona.server");
    const { data: actorProfile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email")
      .eq("auth_user_id", args.actor_user_id)
      .maybeSingle();

    const { data: actorMembership } = await supabaseAdmin
      .from("memberships")
      .select("role")
      .eq("user_id", args.actor_user_id)
      .eq("status", "active")
      .maybeSingle();

    const isStaff = actorMembership ? ["platform_admin", "operations"].includes(actorMembership.role) : false;
    const personaArgs = {
      name: (actorProfile?.full_name as string | null) ?? null,
      email: (actorProfile?.email as string | null) ?? null,
      isStaff,
    };
    const persona = resolveStaffPersona(personaArgs);
    const personaMasked = resolveStaffPersona({ ...personaArgs, maskStatus: true });

    if (persona.name) {
      actorName = persona.name;
    }
    if (personaMasked.name) {
      actorNameMasked = personaMasked.name;
    }
  }

  // Build rows with audience-safe copy
  const rows = recipients
    .map((r) => {
      const copy = copyFor(r.audience, args.event);
      if (!copy) return null;
      const who = r.audience === "admin" ? actorName : actorNameMasked;
      return {
        event_id: eventId,
        recipient_user_id: r.user_id,
        audience: r.audience,
        organization_id: args.organization_id ?? null,
        event_type: args.event,
        title: args.event === "approval_needed" && who
          ? `${who}: ${copy.title}`
          : who && args.event === "message_sent"
            ? `New message from ${who}`
            : who && r.audience === "client" && args.event === "candidate_stage_changed"
              ? `Status changed by ${who}`
              : r.audience === "client" && args.event === "interview_requested"
                ? "Moved to interview stage"
                : copy.title,

        // A clarification request is worthless without the question itself, so
        // the typed question travels as the notification body.
        body: subjectBody(
          r.audience,
          typeof args.payload?.["note"] === "string" && (args.payload["note"] as string).trim()
            ? (args.payload["note"] as string).trim()
            : copy.body ?? null,
          args.subject_label ?? null,
        ),
        link_path: r.link_path ?? args.link_path ?? (r.audience === "client" && args.candidate_match_id ? `/client/candidates/${args.candidate_match_id}` : args.candidate_match_id ? `/admin/review/${args.candidate_match_id}` : null),
        // Point every notification at the exact record it is about.
        entity_type: args.entity_by_audience?.[r.audience]?.type ?? (args.candidate_match_id
          ? "candidate_match"
          : args.application_id
            ? "application"
            : args.position_id
              ? "position"
              : args.organization_id
                ? "organization"
                : null),
        entity_id:
          args.entity_by_audience?.[r.audience]?.id ??
          args.candidate_match_id ??
          args.application_id ??
          args.position_id ??
          args.organization_id ??
          null,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (rows.length === 0) return { event_id: eventId, delivered: 0 };

  // Upsert prevents duplicates per (event_id, recipient_user_id)
  const { data: notifs, error: nerr } = await supabaseAdmin
    .from("notifications")
    .upsert(rows, { onConflict: "event_id,recipient_user_id", ignoreDuplicates: true })
    .select(
      "id, recipient_user_id, organization_id, event_type, title, body, link_path, audience, entity_type, entity_id",
    );
  if (nerr) throw nerr;

  // Record in_app delivery as delivered for each new notification
  if (notifs && notifs.length > 0) {
    const deliveries = notifs.map((n) => ({
      notification_id: n.id as string,
      channel: "in_app" as const,
      status: "delivered" as const,
    }));
    await supabaseAdmin
      .from("notification_deliveries")
      .upsert(deliveries, { onConflict: "notification_id,channel", ignoreDuplicates: true });

    // Email channel: at most one per notification, preference-aware, logged.
    try {
      const { dispatchEmails } = await import("./notification-email.server");
      await dispatchEmails(
        supabaseAdmin,
        notifs.map((n) => ({
          id: n.id as string,
          recipient_user_id: n.recipient_user_id as string,
          organization_id: (n.organization_id as string | null) ?? null,
          event_type: n.event_type as EventType,
          title: n.title as string,
          body: (n.body as string | null) ?? null,
          link_path: (n.link_path as string | null) ?? null,
          audience: (n.audience as string | null) ?? null,
          entity_type: (n.entity_type as string | null) ?? null,
          entity_id: (n.entity_id as string | null) ?? null,
        })),
      );
    } catch (e) {
      console.error("[emitEventFromServer] email dispatch failed", e);
    }

  }

  return { event_id: eventId, delivered: notifs?.length ?? 0 };
}



// ---------- Client-callable server functions ----------

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Reconcile actionable notifications before listing.
    // We check for 'approval_needed' notifications whose entity (candidate_match) 
    // already has a client decision recorded.
    const { data: openActionables } = await context.supabase
      .from("notifications")
      .select("id, entity_id, entity_type, title")
      .eq("recipient_user_id", context.userId)
      .eq("event_type", "approval_needed")
      .is("resolved_at", null);

    if (openActionables && openActionables.length > 0) {
      const {
        INTERVIEW_NO_OUTCOME_TITLE,
        interviewHasOutcome,
        resolvedActionableIds,
        subjectIds,
      } = await import("./notifications/reconcile-actionable");
      const matchIds = subjectIds(openActionables, "candidate_match");

      if (matchIds.length > 0) {
        // The client decided: that answers every approval_needed on the match.
        const { data: decidedMatches } = await context.supabase
          .from("client_decisions")
          .select("candidate_match_id")
          .in("candidate_match_id", matchIds);
        const decided = new Set(
          (decidedMatches ?? []).map((d) => d.candidate_match_id as string).filter(Boolean),
        );

        // The interview has an outcome: that answers the no-show task, and
        // only that task.
        //
        // The sweep raises "Interview slot passed with no outcome — nobody
        // marked it complete or cancelled" and nothing retired it when somebody
        // did. Rui Almeida's interview was cancelled and staff kept a task
        // saying it had not been, while the client row for the same person read
        // "Interview cancelled" (audit 1 Sep, F40). The mechanism was already
        // here, watching one condition.
        const { data: interviews } = await context.supabase
          .from("interviews")
          .select("candidate_match_id,status,completed_at,cancelled_at")
          .in("candidate_match_id", matchIds);
        const accounted = new Set<string>();
        for (const iv of interviews ?? []) {
          if (iv.candidate_match_id && interviewHasOutcome(iv)) {
            accounted.add(iv.candidate_match_id as string);
          }
        }

        const toResolve = [
          ...resolvedActionableIds(openActionables, "candidate_match", decided),
          ...resolvedActionableIds(
            openActionables,
            "candidate_match",
            accounted,
            INTERVIEW_NO_OUTCOME_TITLE,
          ),
        ];
        if (toResolve.length > 0) {
          const now = new Date().toISOString();
          await supabaseAdmin
            .from("notifications")
            .update({ resolved_at: now, read_at: now } as any)
            .in("id", [...new Set(toResolve)]);
        }
      }
    }

    let query = context.supabase
      .from("notifications")
      .select("id, event_type, audience:audience::text, title, body, link_path, read_at, resolved_at, entity_type, entity_id, created_at, organization_id, event_id")
      .eq("recipient_user_id", context.userId)
      .is("resolved_at", null);

    // 1. Resolve organization context from the caller's active membership if we can
    const { data: membership } = await context.supabase
      .from("memberships")
      .select("organization_id, role")
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();

    if (membership) {
      const role = membership.role as string;
      const isClient = role.startsWith("client_");
      
      if (isClient) {
        // Scope to the current organization and filter out internal admin-only noise
        query = query
          .eq("organization_id", membership.organization_id)
          .eq("audience", "client")
          .not("event_type", "in", "(cv_parse_failed,screening_needs_review,intake_submitted)");
      }
    }

    // Demo and test workspaces never send real email, so a "blocked"/"not
    // delivered" notice there describes the sandbox, not the product. Hide the
    // delivery state entirely for those workspaces.
    let hideDeliveryState = false;
    // The fallback name for an alert that is about the workspace, not a role.
    let workspaceName: string | null = null;
    if (membership?.organization_id) {
      const { data: org } = await context.supabase
        .from("organizations")
        .select("name, is_demo, is_test_record, is_qa")
        .eq("id", membership.organization_id)
        .maybeSingle();
      workspaceName = (org?.name as string | null | undefined)?.trim() || null;
      hideDeliveryState =
        org?.is_demo === true || org?.is_test_record === true || org?.is_qa === true;
    }

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;

    // A notification about a role that has since been deleted leads nowhere:
    // drop it here, by checking the roles it names still exist (QA: "Role
    // blueprint ready" rows stayed for roles deleted from the workspace).
    // Only ids already on the caller's own notifications are looked up.
    const {
      candidateNameLookups,
      notificationConversationId,
      notificationPositionId,
      referencedPositionIds,
      roleLookupKey,
      roleLookups,
      withCandidateNames,
      withSubjectRoles,
      withThreadReads,
      withoutDeletedRoles,
    } = await import("./notifications/notification-position");
    let rows = (data ?? []) as any[];

    // A message notification reads the way Messages reads its thread: once the
    // thread was opened after the message arrived, the bell shows it as read
    // too (review 18 Dec: the bell said unread, Messages said nothing waiting).
    // Only the caller's own read marks are read, through their own client.
    const threadIds = [
      ...new Set(
        rows
          .filter((r: any) => r.event_type === "message_sent" && !r.read_at)
          .map((r: any) => notificationConversationId(r))
          .filter((id: string | null): id is string => !!id),
      ),
    ];
    if (threadIds.length > 0) {
      const { data: reads, error: readsError } = await context.supabase
        .from("conversation_reads")
        .select("conversation_id, last_read_at")
        .eq("user_id", context.userId)
        .in("conversation_id", threadIds);
      if (!readsError) {
        rows = withThreadReads(
          rows,
          new Map(
            ((reads ?? []) as { conversation_id: string; last_read_at: string }[]).map((r) => [
              String(r.conversation_id).toLowerCase(),
              r.last_read_at,
            ]),
          ),
        );
      }
    }

    // Every alert names its role. Rows that point at a candidate match, an
    // application, an interview or a conversation carry the role one lookup
    // away; look it up (only for records already on the caller's own
    // notifications) so the bell can group them by role and name it.
    const lookups = roleLookups(rows);
    const positionBySubject = new Map<string, string | null>();
    const lookupTable = async (
      kind: keyof typeof lookups,
      table: "candidate_matches" | "applications" | "interviews" | "conversations",
    ) => {
      const ids = lookups[kind];
      if (ids.length === 0) return;
      const { data: found, error: lookupError } = await supabaseAdmin
        .from(table)
        .select("id, position_id")
        .in("id", ids);
      if (lookupError) return;
      for (const f of (found ?? []) as { id: string; position_id: string | null }[]) {
        positionBySubject.set(roleLookupKey(kind, f.id), f.position_id);
      }
    };
    await Promise.all([
      lookupTable("candidate_match", "candidate_matches"),
      lookupTable("application", "applications"),
      lookupTable("interview", "interviews"),
      lookupTable("conversation", "conversations"),
    ]);
    if (positionBySubject.size > 0) rows = withSubjectRoles(rows, positionBySubject);
    const namedRoles = referencedPositionIds(rows);
    const roleTitleById = new Map<string, string>();
    if (namedRoles.length > 0) {
      const { data: liveRoles, error: rolesError } = await supabaseAdmin
        .from("positions")
        .select("id, title")
        .in("id", namedRoles);
      // On a failed read nothing is hidden: better a stale row than a lost one.
      if (!rolesError) {
        const live = (liveRoles ?? []) as { id: string; title: string | null }[];
        for (const p of live) {
          if (p.title?.trim()) roleTitleById.set(p.id.toLowerCase(), p.title.trim());
        }
        rows = withoutDeletedRoles(rows, new Set(live.map((p) => p.id)));
      }
    }
    rows = rows.map((r: any) => {
      const pid = notificationPositionId(r);
      return {
        ...r,
        position_id: pid,
        role_title: pid ? (roleTitleById.get(pid.toLowerCase()) ?? null) : null,
      };
    });

    // Interview rows name their candidate (review 18 Dec, round 3: four
    // "Interview scheduled" rows with nothing to tell them apart). Only ids on
    // the caller's own client rows are read, and only candidates delivered to
    // the client (visible) are named; on a failed read the row keeps its copy.
    const nameLookups = candidateNameLookups(rows);
    if (nameLookups.matchIds.length > 0 || nameLookups.interviewIds.length > 0) {
      const matchByInterview = new Map<string, string>();
      if (nameLookups.interviewIds.length > 0) {
        const { data: ivs, error: ivError } = await supabaseAdmin
          .from("interviews")
          .select("id, candidate_match_id")
          .in("id", nameLookups.interviewIds);
        if (!ivError) {
          for (const iv of (ivs ?? []) as { id: string; candidate_match_id: string | null }[]) {
            if (iv.candidate_match_id) matchByInterview.set(iv.id.toLowerCase(), iv.candidate_match_id.toLowerCase());
          }
        }
      }
      const matchIds = [...new Set([...nameLookups.matchIds, ...matchByInterview.values()])];
      const nameByMatch = new Map<string, string>();
      if (matchIds.length > 0) {
        const { data: matches, error: matchError } = await supabaseAdmin
          .from("candidate_matches")
          .select("id, client_visibility, candidate_profiles(full_name)")
          .in("id", matchIds);
        if (!matchError) {
          for (const m of (matches ?? []) as any[]) {
            const name = (m.candidate_profiles?.full_name as string | null | undefined)?.trim();
            if (name && m.client_visibility === "visible") nameByMatch.set(String(m.id).toLowerCase(), name);
          }
        }
      }
      if (nameByMatch.size > 0) rows = withCandidateNames(rows, nameByMatch, matchByInterview);
    }

    // Actor enrichment. Read through the caller's own client so RLS decides
    // what they may see; when an event row is not readable we simply fall back
    // to a system label rather than leaking anything.
    const eventIds = [...new Set(rows.map((r: any) => r.event_id).filter((v: any): v is string => !!v))];
    const actorByEvent = new Map<string, string | null>();
    if (eventIds.length > 0) {
      const { data: events } = await context.supabase
        .from("notification_events")
        .select("id, actor_user_id")
        .in("id", eventIds);
      const actorIds = [
        ...new Set(
          (events ?? [])
            .map((e: any) => e.actor_user_id as string | null)
            .filter((v: any): v is string => !!v),
        ),
      ];
      const nameById = new Map<string, string | null>();
      if (actorIds.length > 0) {
        const { data: profiles } = await context.supabase
          .from("profiles")
          .select("auth_user_id, full_name, email")
          .in("auth_user_id", actorIds);

        const { data: memberships } = await context.supabase
          .from("memberships")
          .select("user_id, role")
          .in("user_id", actorIds)
          .eq("status", "active");

        const { resolveStaffPersona } = await import("./staff-persona.server");
        const staffRoles = new Set(["platform_admin", "operations"]);
        // Whoever is reading decides how much of a staff identity is safe to
        // show: outside the admin bell, staff always read as the team persona.
        const readerIsStaffAudience = (rows[0]?.audience as any) === "admin";

        for (const p of profiles ?? []) {
          const m = (memberships ?? []).find(mem => mem.user_id === p.auth_user_id);
          const isStaff = m ? staffRoles.has(m.role) : false;
          const persona = resolveStaffPersona({
            name: (p.full_name as string | null) ?? null,
            email: (p.email as string | null) ?? null,
            isStaff,
            maskStatus: !readerIsStaffAudience,
          });

          nameById.set(p.auth_user_id as string, persona.name);
        }
      }
      for (const e of events ?? []) {
        const actorId = e.actor_user_id as string | null;
        actorByEvent.set(
          e.id as string,
          actorId
            ? actorId === context.userId
              ? "You"
              : (nameById.get(actorId) || ((rows[0]?.audience as any) === "client" ? "TaaSFlow team" : "Staff"))
            : ((rows[0]?.audience as any) === "client" ? "TaaSFlow team" : "Staff"),
        );
      }
    }

    // Delivery state for the email copy of each notification. The deliveries
    // ledger is staff-readable only, so this reads through the admin client but
    // is hard-scoped to notification ids we already proved belong to the caller.
    const deliveryByNotification = new Map<string, string>();
    if (rows.length > 0) {
      const { normaliseDeliveryStatus } = await import("./notifications/delivery-state");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: deliveries } = await supabaseAdmin
        .from("notification_deliveries")
        .select("notification_id, status, last_attempt_at, created_at")
        .in(
          "notification_id",
          rows.map((r: any) => r.id),
        )
        // Only the email channel is user-visible here; the in_app row is always
        // "delivered" and used to mask a real email failure (and vice versa).
        .eq("channel", "email")
        .order("created_at", { ascending: true });
      for (const d of deliveries ?? []) {
        const state = normaliseDeliveryStatus(d.status as string | null);
        if (!state) continue;
        const id = d.notification_id as string | null;
        if (!id) continue;
        // Later attempts win, so a successful resend clears an earlier failure.
        deliveryByNotification.set(id, state);
      }
    }

    // Interview notifications must open the interview they are about, not the
    // general list. The interview id is not on the notification row, so resolve
    // it from the candidate match the event was raised for.
    const interviewByMatch = new Map<string, string>();
    const interviewMatchIds = [
      ...new Set(
        rows
          .filter(
            (r: any) =>
              typeof r.event_type === "string" &&
              r.event_type.startsWith("interview_") &&
              r.entity_type === "candidate_match" &&
              !!r.entity_id,
          )
          .map((r: any) => r.entity_id as string),
      ),
    ];
    if (interviewMatchIds.length > 0) {
      const { data: interviews } = await context.supabase
        .from("interviews")
        .select("id, candidate_match_id, created_at")
        .in("candidate_match_id", interviewMatchIds)
        .order("created_at", { ascending: true });
      for (const iv of interviews ?? []) {
        const matchId = iv.candidate_match_id as string | null;
        if (matchId) interviewByMatch.set(matchId, iv.id as string);
      }
    }

    const { isAdminPath, resolveClientNotificationLink } = await import(
      "./notifications/client-link"
    );

    const items = rows.map((r: any) => {
      let link_path = (r.link_path as string | null) ?? null;
      const isClientRow = (r.audience as string | null) === "client";
      if (
        typeof r.event_type === "string" &&
        r.event_type.startsWith("interview_") &&
        r.entity_type === "candidate_match"
      ) {
        // The Interviews screen is gone: interview events open the candidate.
        if (interviewByMatch.has(r.entity_id as string)) {
          link_path = `/client/candidates/${r.entity_id as string}`;
        }
      }
      if (isClientRow && isAdminPath(link_path)) {
        link_path = resolveClientNotificationLink({ ...r, link_path });
      }
      // Legacy rows were written with staff-side phrasing that called the
      // reader "Client". The reader's job is to confirm a time, so client rows
      // always render the current copy regardless of what was persisted.
      const isInterviewRequest = r.event_type === "interview_requested";
      return {
        ...r,
        title:
          isClientRow && isInterviewRequest ? "Moved to interview stage" : r.title,
        body:
          isClientRow && isInterviewRequest
            ? "Interviews are arranged directly with the candidate."
            : r.body,
        link_path,
        actor_label: r.event_id ? (actorByEvent.get(r.event_id) ?? null) : null,
        delivery_state: hideDeliveryState ? null : (deliveryByNotification.get(r.id) ?? null),
      };
    });
    const unread = items.filter((n: any) => !n.read_at).length;
    return { items, unread, workspace_name: workspaceName as string | null };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_user_id", context.userId)
      .is("read_at", null);
    if (data.ids && data.ids.length > 0) q = q.in("id", data.ids);
    const { error } = await q;
    if (error) throw error;
    return { ok: true };
  });

/**
 * Dismissal is tier-aware and enforced on the server: critical notifications
 * describe a live problem, so they stay in the inbox until the underlying
 * situation is fixed. Everything else can be cleared by its recipient.
 */
export const dismissNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { tierFor } = await import("./notifications/notification-tiers");
    const { data: rows, error: readErr } = await context.supabase
      .from("notifications")
      .select("id, event_type")
      .eq("recipient_user_id", context.userId)
      .in("id", data.ids);
    if (readErr) throw readErr;

    const dismissable = (rows ?? [])
      .filter((r) => tierFor(r.event_type as string) !== "critical")
      .map((r) => r.id as string);
    const blocked = (rows ?? []).length - dismissable.length;
    if (dismissable.length === 0) return { ok: true, dismissed: 0, blocked };

    const now = new Date().toISOString();
    const { error } = await context.supabase
      .from("notifications")
      .update({ resolved_at: now, read_at: now } as never)
      .eq("recipient_user_id", context.userId)
      .in("id", dismissable);
    if (error) throw error;
    return { ok: true, dismissed: dismissable.length, blocked };
  });

// The delivery-failure list used to be implemented here as well. It is now a
// single implementation: getDeliveryFailureMetric in
// notification-failures.functions.ts, backed by loadDeliveryHealth.


export const retryFailedDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ deliveryId: z.string().uuid() }).parse(raw))
  .handler(async ({ context, data }) => {
    const { data: isStaff } = await context.supabase.rpc("is_platform_staff", { _user: context.userId });
    if (!isStaff) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { retryDelivery } = await import("./notification-email.server");
    const result = await retryDelivery(supabaseAdmin, data.deliveryId);
    return { ok: true, result };
  });


export const listEventCatalogue = createServerFn({ method: "GET" }).handler(async () => {
  return { events: EVENT_TYPES };
});

export type { DeliveryFailure } from "./notification-failures.server";

