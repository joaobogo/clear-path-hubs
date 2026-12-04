import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getAttribution, getPageContext } from "@/lib/crm/attribution";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { FGV_EVENTS, trackConfirmedConversion, trackFgv } from "@/lib/tracking/fgv-events";
import { toast } from "sonner";
import { marketingHead } from "@/lib/marketing/head";
import { CTA_MESSAGE, CTA_PRIMARY } from "@/config/cta";
import { RESPONSE_TIME_SENTENCE } from "@/config/offer-facts";
import { SiteShell, PublicPage, PublicSection } from "@/components/marketing/site-shell";
import { DirectContactCard, DirectContactLine, EmailText } from "@/components/marketing/direct-contact";
import { directContactMailto } from "@/config/direct-contact";
import { BookingSection } from "@/components/marketing/booking-embed";
import { BOOKING_ENABLED } from "@/config/booking";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Briefcase,
  UserCircle2,
  Building2,
  LifeBuoy,
  MessageSquare,
  ArrowRight,
  LogIn,
  Search,
  Clock,
  Mail,
} from "lucide-react";

type Intent = "hire" | "candidate" | "existing_client" | "support" | "general";

type IntentSpec = {
  id: Intent;
  label: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
  primaryCta: { label: string; to?: string; anchor?: string; icon?: React.ComponentType<{ className?: string }> };
  secondaryCta?: { label: string; to?: string; anchor?: string; icon?: React.ComponentType<{ className?: string }> };
  backup: string;
  fields: Array<"name" | "email" | "company" | "role" | "url" | "message">;
  formHeading: string;
  formDescription: string;
  topic: "hire_talent" | "candidate" | "existing_client" | "support" | "general";
};

const INTENTS: IntentSpec[] = [
  {
    id: "hire",
    label: "Hire talent",
    tagline: "Start a role or talk to sales.",
    icon: Briefcase,
    primaryCta: { label: CTA_PRIMARY.label, to: CTA_PRIMARY.to, icon: ArrowRight },
    secondaryCta: { label: CTA_MESSAGE.label, anchor: "#contact-form-hire" },
    backup: "Email John directly:",
    fields: ["name", "email", "company", "role", "message"],
    formHeading: "Talk to sales",
    formDescription: "Tell us who you are and the role you need to fill.",
    topic: "hire_talent",
  },
  {
    id: "candidate",
    label: "Candidate",
    tagline: "Browse roles or manage your application.",
    icon: UserCircle2,
    primaryCta: { label: "Browse jobs", to: "/jobs", icon: Search },
    secondaryCta: { label: "Candidate sign in", to: "/login", icon: LogIn },
    backup: "Application questions:",
    fields: ["name", "email", "url", "message"],
    formHeading: "Ask the talent team",
    formDescription: "Share your LinkedIn or a link to your work, and the question you'd like answered.",
    topic: "candidate",
  },
  {
    id: "existing_client",
    label: "Existing client",
    tagline: "Reach your account team.",
    icon: Building2,
    primaryCta: { label: "Client sign in", to: "/login", icon: LogIn },
    secondaryCta: { label: CTA_MESSAGE.label, anchor: "#contact-form-existing_client" },
    backup: "Message us inside your workspace, or email",
    fields: ["name", "email", "company", "message"],
    formHeading: "Message your account team",
    formDescription: "Use the email tied to your workspace so we can find the right account.",
    topic: "existing_client",
  },
  {
    id: "support",
    label: "Support",
    tagline: "Report an issue with your account or workspace.",
    icon: LifeBuoy,
    primaryCta: { label: "Report an issue", anchor: "#contact-form-support", icon: ArrowRight },
    secondaryCta: { label: "Sign in first", to: "/login", icon: LogIn },
    backup: "Urgent workspace outage?",
    fields: ["name", "email", "url", "message"],
    formHeading: "Support request",
    formDescription: "Include your account email and the URL where you hit the issue. Screenshots welcome — reply to the confirmation email to attach.",
    topic: "support",
  },
  {
    id: "general",
    label: "General inquiry",
    tagline: "Press, partnerships, anything else.",
    icon: MessageSquare,
    primaryCta: { label: CTA_MESSAGE.label, anchor: "#contact-form-general", icon: ArrowRight },
    secondaryCta: { label: "About TaaSFlow", to: "/about" },
    backup: "Press and partnerships:",
    fields: ["name", "email", "company", "message"],
    formHeading: "General inquiry",
    formDescription: "Press, partnerships, or anything else. We'll route it to the right team.",
    topic: "general",
  },
];

export const Route = createFileRoute("/contact")({
  head: () =>
    marketingHead(undefined, "/contact", {
      title: "Contact TaaSFlow — Sales, Support, Candidates, Partnerships",
      description:
        "Pick the path that fits: hire talent, candidate questions, existing client, support, or general inquiry. We reply within one business day.",
    }),
  component: ContactPage,
});

function ContactPage() {
  const [intentId, setIntentId] = useState<Intent>("hire");

  return (
    <SiteShell>
      {/* Hero */}
      <PublicSection className="pb-6 pt-16 sm:pt-20">
        <PublicPage>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
            Contact
          </p>
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--brand-font-display)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Pick your path. We route from there.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[color:var(--brand-navy)]/80">
            Choose the path that fits and you will see the right next step and the right address
            before you fill in a field. {RESPONSE_TIME_SENTENCE}
          </p>
          <DirectContactCard
            className="mt-8 max-w-3xl"
            title="Prefer to talk to a person? Reach us directly"
          />
        </PublicPage>
      </PublicSection>

      {/* Book a call: the Google Calendar booking page, only once a link is set. */}
      {BOOKING_ENABLED ? (
        <PublicSection className="py-6 sm:py-8 lg:py-8">
          <PublicPage>
            <BookingSection />
          </PublicPage>
        </PublicSection>
      ) : null}

      {/* Intent selector */}
      <PublicSection className="pb-4">
        <PublicPage>
          <div role="tablist" aria-label="Contact path" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {INTENTS.map((opt) => {
              const active = intentId === opt.id;
              return (
                <button
                  key={opt.id}
                  role="tab"
                  aria-selected={active}
                  aria-controls={`panel-${opt.id}`}
                  id={`tab-${opt.id}`}
                  onClick={() => setIntentId(opt.id)}
                  className={
                    "flex min-h-20 flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-navy)]/40 " +
                    (active
                      ? "border-[color:var(--brand-navy)] bg-[color:var(--blue-600)] text-white"
                      : "border-[color:var(--brand-navy)]/15 bg-white hover:border-[color:var(--brand-navy)]/40")
                  }
                >
                  <opt.icon className="h-5 w-5 shrink-0" />
                  <span className="text-sm font-semibold leading-snug">{opt.label}</span>
                  <span className={"text-xs leading-snug " + (active ? "text-white/75" : "text-[color:var(--brand-navy)]/80")}>
                    {opt.tagline}
                  </span>
                </button>
              );
            })}
          </div>
        </PublicPage>
      </PublicSection>

      {/* Context panel: spec + form */}
      <PublicSection className="py-10">
        <PublicPage>
          {INTENTS.map((intent) => (
          <div
            key={intent.id}
            role="tabpanel"
            id={`panel-${intent.id}`}
            aria-labelledby={`tab-${intent.id}`}
            hidden={intent.id !== intentId}
            className={intent.id === intentId ? "grid gap-6 lg:grid-cols-5" : undefined}
          >
            {/* Left: spec card */}
            <div className="lg:col-span-2">
              <div className="rounded-2xl border border-[color:var(--brand-navy)]/10 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2">
                  <intent.icon className="h-5 w-5 text-[color:var(--brand-navy)]" />
                  <h2 className="font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight">
                    {intent.label}
                  </h2>
                </div>
                <p className="mt-3 text-[color:var(--brand-navy)]/80">{intent.tagline}</p>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  {intent.primaryCta.to ? (
                    <Link
                      to={intent.primaryCta.to}
                      className="inline-flex min-h-11 items-center justify-center rounded-md bg-[color:var(--blue-600)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                    >
                      {intent.primaryCta.icon ? <intent.primaryCta.icon className="mr-2 h-4 w-4" /> : null}
                      {intent.primaryCta.label}
                    </Link>
                  ) : (
                    <a
                      href={intent.primaryCta.anchor}
                      className="inline-flex min-h-11 items-center justify-center rounded-md bg-[color:var(--blue-600)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                    >
                      {intent.primaryCta.icon ? <intent.primaryCta.icon className="mr-2 h-4 w-4" /> : null}
                      {intent.primaryCta.label}
                    </a>
                  )}
                  {intent.secondaryCta ? (
                    intent.secondaryCta.to ? (
                      <Link
                        to={intent.secondaryCta.to}
                        className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--brand-navy)]/20 px-5 py-2.5 text-sm font-semibold text-[color:var(--brand-navy)] hover:bg-[color:var(--brand-navy)]/5"
                      >
                        {intent.secondaryCta.icon ? <intent.secondaryCta.icon className="mr-2 h-4 w-4" /> : null}
                        {intent.secondaryCta.label}
                      </Link>
                    ) : (
                      <a
                        href={intent.secondaryCta.anchor}
                        className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--brand-navy)]/20 px-5 py-2.5 text-sm font-semibold text-[color:var(--brand-navy)] hover:bg-[color:var(--brand-navy)]/5"
                      >
                        {intent.secondaryCta.icon ? <intent.secondaryCta.icon className="mr-2 h-4 w-4" /> : null}
                        {intent.secondaryCta.label}
                      </a>
                    )
                  ) : null}
                </div>

                {/* dl children must be div/dt/dd only, and a wrapping div may
                    contain nothing but dt/dd — so the icon lives inside the dt. */}
                <dl className="mt-8 space-y-4 border-t border-[color:var(--brand-navy)]/10 pt-6 text-sm">
                  <div>
                    <dt className="flex items-center gap-3 font-semibold text-[color:var(--brand-navy)]">
                      <Clock className="h-4 w-4 shrink-0 text-[color:var(--brand-navy)]/80" aria-hidden />
                      Response time
                    </dt>
                    <dd className="mt-0.5 pl-7 text-[color:var(--brand-navy)]/80">{RESPONSE_TIME_SENTENCE}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-3 font-semibold text-[color:var(--brand-navy)]">
                      <Mail className="h-4 w-4 shrink-0 text-[color:var(--brand-navy)]/80" aria-hidden />
                      Backup channel
                    </dt>
                    <dd className="mt-0.5 pl-7 text-[color:var(--brand-navy)]/80 [overflow-wrap:anywhere]">
                      {intent.backup}{" "}
                      <a className="underline underline-offset-4" href={directContactMailto(intent.formHeading)}>
                        <EmailText />
                      </a>
                    </dd>
                  </div>
                </dl>

              </div>
            </div>

            {/* Right: form */}
            <div id={`contact-form-${intent.id}`} className="lg:col-span-3">
              <div className="rounded-2xl border border-[color:var(--brand-navy)]/10 bg-white p-6 sm:p-8">
                <ContactForm intent={intent} />
              </div>
            </div>
          </div>
          ))}
        </PublicPage>
      </PublicSection>
    </SiteShell>
  );
}

/* ── Shared form ────────────────────────────────────────────────── */

function ContactForm({ intent }: { intent: IntentSpec }) {
  const { topic, formHeading, formDescription, fields } = intent;
  const mountedAt = useMemo(() => Date.now(), []);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<null | { traceId: string }>(null);
  const [error, setError] = useState<string | null>(null);
  /** A real send failure (server or network), never a validation miss. */
  const [sendError, setSendError] = useState<string | null>(null);
  /** Affirmative marketing consent. Never defaulted to true. */
  const [marketingConsent, setMarketingConsent] = useState(false);
  /** Required privacy-notice acknowledgement. Never defaulted to true. */
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  /** Inline, per-field validation messages. */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  /** Inline, control-scoped error for the required consent checkbox. */
  const [consentError, setConsentError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const nameFieldId = `name-${topic}`;
  const emailFieldId = `email-${topic}`;
  const messageFieldId = `message-${topic}`;
  const privacyFieldId = `privacy-${topic}`;
  const consentFieldId = `consent-${topic}`;


  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittedRef.current || submitting) return;


    const form = e.currentTarget;
    const fd = new FormData(form);
    const roleExtra = fields.includes("role") ? String(fd.get("role") ?? "").trim() : "";
    const urlExtra = fields.includes("url") ? String(fd.get("url") ?? "").trim() : "";
    const rawMessage = String(fd.get("message") ?? "").trim();
    const composedMessage = [
      roleExtra ? `Role: ${roleExtra}` : null,
      urlExtra ? `Link: ${urlExtra}` : null,
      rawMessage,
    ]
      .filter(Boolean)
      .join("\n\n");

    const payload = {
      name: String(fd.get("name") ?? "").trim(),
      email: String(fd.get("email") ?? "").trim(),
      company: String(fd.get("company") ?? "").trim(),
      message: composedMessage,
      topic,
      source: "public_contact_form",
      website: String(fd.get("website") ?? ""),
      elapsedMs: Date.now() - mountedAt,
      marketingConsent,
      privacyAcknowledged,
      // Attribution is captured here so EVERY topic carries it — support and
      // candidate enquiries never reach the CRM adapter.
      attribution: getAttribution() as unknown as Record<string, unknown>,
      pageContext: getPageContext() as unknown as Record<string, unknown>,
    };

    const next: Record<string, string> = {};
    setError(null);
    setSendError(null);
    setConsentError(null);

    if (payload.name.length < 1 || payload.name.length > 120) {
      next.name = "Please enter your name.";
    }
    if (!payload.email) {
      next.email = "Please enter your email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) || payload.email.length > 255) {
      next.email = "Please enter a valid email address.";
    }
    if (payload.message.length < 10) {
      next.message = "Please add a short message (at least 10 characters).";
    }
    if (payload.message.length > 4000) {
      next.message = "Message is too long (4000 character limit).";
    }
    if (!privacyAcknowledged) {
      next.privacy =
        "Please tick this box so we can use your details to reply and store them in our CRM.";
    }

    setFieldErrors(next);
    setConsentError(next.privacy ?? null);

    if (Object.keys(next).length > 0) {
      setError("Please check the highlighted fields and try again.");
      const firstId =
        next.name ? nameFieldId :
        next.email ? emailFieldId :
        next.message ? messageFieldId :
        privacyFieldId;
      const el = document.getElementById(firstId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }




    setSubmitting(true);
    submittedRef.current = true;
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        trace_id?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        submittedRef.current = false;
        setSendError(
          json.error === "rate_limited"
            ? json.message ||
              "We've received a few submissions from your connection already. Please try again shortly."
            : json.error === "validation_failed"
              ? "Please check the form and try again."
              : "We couldn't send your message. Please try again.",
        );
        toast.error("Message failed to send.");
        return;
      }
      if (topic !== "support" && topic !== "candidate") {
        trackFgv(FGV_EVENTS.formSubmit, { form_type: "sales_contact" });
        trackConfirmedConversion({ formType: "sales_contact", serviceInterest: "recruiting_subscription", destinationBrand: "taasflow", submissionId: json.trace_id ?? "" });
      }
      setDone({ traceId: json.trace_id ?? "" });
      toast.success("Message sent. We'll be in touch.");
      form.reset();
    } catch {
      submittedRef.current = false;
      setSendError("Network error. Please try again.");
      toast.error("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div>
        <h3 className="font-[family-name:var(--brand-font-display)] text-xl font-semibold">
          Thanks — we've got it.
        </h3>
        <p className="mt-2 text-sm text-[color:var(--brand-navy)]/80">
          {RESPONSE_TIME_SENTENCE} We will reply to the email you provided.
        </p>
        <p className="mt-2 text-sm text-[color:var(--brand-navy)]/80">
          Want a faster answer? Reach us directly:{" "}
          <DirectContactLine subject={done.traceId ? `Contact ${done.traceId}` : undefined} />
        </p>
        {/* newTraceId("contact") returns "contact-<stamp>-<random>", and the
            reference used to render traceId.slice(0, 8). "contact-" is exactly
            eight characters, so every visitor was handed the prefix and none of
            the unique part — the same dead string every time, useless to quote
            back to us. The whole id is shown, and is selectable in one click. */}
        <p className="mt-2 text-xs text-[color:var(--brand-navy)]/80">
          Reference:{" "}
          <span className="select-all font-mono">{done.traceId || "—"}</span>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <h3 className="font-[family-name:var(--brand-font-display)] text-xl font-semibold">
          {formHeading}
        </h3>
        <p className="mt-1 text-sm text-[color:var(--brand-navy)]/80">{formDescription}</p>
      </div>

      {Object.keys(fieldErrors).length > 0 && (
        <Alert
          variant="destructive"
          className="border-[color:var(--brand-danger)]/20 bg-[color:var(--brand-danger)]/5 text-[color:var(--brand-danger)]"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Please check the form</AlertTitle>
          <AlertDescription>
            {Object.values(fieldErrors).length === 1
              ? Object.values(fieldErrors)[0]
              : "There are a few problems below. Fix them and send again."}
          </AlertDescription>
        </Alert>
      )}

      {/* Honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`hp-${topic}`}>Website</label>
        <input id={`hp-${topic}`} name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {(fields.includes("name") || fields.includes("email")) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.includes("name") && (
            <div>
              <Label htmlFor={nameFieldId}>
                Name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id={nameFieldId}
                name="name"
                required
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? `${nameFieldId}-error` : undefined}
                autoComplete="name"
                maxLength={120}
              />
              {fieldErrors.name && (
                <p id={`${nameFieldId}-error`} className="mt-1 text-sm text-[color:var(--brand-danger)]">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}
          {fields.includes("email") && (
            <div>
              <Label htmlFor={emailFieldId}>
                Email <span aria-hidden="true">*</span>
              </Label>
              <Input
                id={emailFieldId}
                name="email"
                type="email"
                required
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? `${emailFieldId}-error` : undefined}
                autoComplete="email"
                maxLength={255}
              />
              {fieldErrors.email && (
                <p id={`${emailFieldId}-error`} className="mt-1 text-sm text-[color:var(--brand-danger)]">
                  {fieldErrors.email}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {fields.includes("company") && (
        <div>
          <Label htmlFor={`company-${topic}`}>Company{intent.id === "hire" ? "" : " (optional)"}</Label>
          <Input id={`company-${topic}`} name="company" autoComplete="organization" maxLength={160} />
        </div>
      )}

      {fields.includes("role") && (
        <div>
          <Label htmlFor={`role-${topic}`}>Role you need to fill</Label>
          <Input
            id={`role-${topic}`}
            name="role"
            placeholder="e.g. Senior Backend Engineer, Head of Sales"
            maxLength={200}
          />
        </div>
      )}

      {fields.includes("url") && (
        <div>
          <Label htmlFor={`url-${topic}`}>
            {intent.id === "support" ? "URL where the issue happened" : "Link (LinkedIn, portfolio, or job URL)"}
          </Label>
          <Input id={`url-${topic}`} name="url" type="url" placeholder="https://" maxLength={400} />
        </div>
      )}

      {fields.includes("message") && (
        <div>
          <Label htmlFor={messageFieldId}>
            {intent.id === "support" ? "What went wrong?" : "Message"} <span aria-hidden="true">*</span>
          </Label>
          <Textarea
            id={messageFieldId}
            name="message"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? `${messageFieldId}-error` : undefined}
            rows={5}
            maxLength={4000}
            placeholder={
              intent.id === "hire"
                ? "A few lines on the role, timeline, and where you are today."
                : intent.id === "support"
                  ? "Steps to reproduce, what you expected, and what happened instead."
                  : "A few lines about what you need."
            }
          />
          {fieldErrors.message && (
            <p id={`${messageFieldId}-error`} className="mt-1 text-sm text-[color:var(--brand-danger)]">
              {fieldErrors.message}
            </p>
          )}
        </div>
      )}

      <div className="flex items-start gap-3">
        <Checkbox
          id={privacyFieldId}
          checked={privacyAcknowledged}
          onCheckedChange={(v) => {
            setPrivacyAcknowledged(v === true);
            if (v === true) {
              setConsentError(null);
              setFieldErrors((prev) => {
                const { privacy: _, ...rest } = prev;
                return rest;
              });
            }
          }}
          className="mt-0.5"
          aria-required="true"
          aria-invalid={Boolean(consentError)}
          aria-describedby={consentError ? `${privacyFieldId}-error` : undefined}
          aria-labelledby={`${privacyFieldId}-label`}
        />
        <label id={`${privacyFieldId}-label`} htmlFor={privacyFieldId} className="text-sm leading-relaxed">
          I agree that TaaSFlow may use the details I provide to respond to this enquiry and
          store them in its customer relationship management system, as described in the{" "}
          <Link to="/privacy" className="underline" target="_blank" rel="noreferrer">
            privacy policy
          </Link>
          . <span aria-hidden="true">*</span>
        </label>
      </div>

      {consentError && (
        <p
          id={`${privacyFieldId}-error`}
          data-field-error="true"
          className="text-sm text-[color:var(--brand-danger)]"
        >
          {consentError}
        </p>
      )}

      <div className="flex items-start gap-3">
        <Checkbox
          id={consentFieldId}
          checked={marketingConsent}
          onCheckedChange={(v) => setMarketingConsent(v === true)}
          className="mt-0.5"
          aria-labelledby={`${consentFieldId}-label`}
        />
        <label id={`${consentFieldId}-label`} htmlFor={consentFieldId} className="text-sm leading-relaxed">
          Keep me updated with TaaSFlow hiring insights and product news. Optional — we will
          reply to your message either way, and you can unsubscribe at any time. See the{" "}
          <Link to="/privacy" className="underline" target="_blank" rel="noreferrer">
            privacy policy
          </Link>
          .
        </label>
      </div>

      {sendError ? (
        <Alert
          variant="destructive"
          className="border-[color:var(--brand-danger)]/20 bg-[color:var(--brand-danger)]/5 text-[color:var(--brand-danger)]"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Your message did not send</AlertTitle>
          <AlertDescription>
            {sendError} Your details are still here. You can also reach us directly:{" "}
            <DirectContactLine />
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex items-center gap-3">
        <Button
          type="submit"
          disabled={submitting}
          className="min-h-11 bg-[color:var(--blue-600)] text-white hover:opacity-90"
        >
          {submitting ? "Sending…" : CTA_MESSAGE.label}
        </Button>
        <span className="text-xs text-[color:var(--brand-navy)]/80">
          {RESPONSE_TIME_SENTENCE}
        </span>
      </div>
    </form>
  );
}
