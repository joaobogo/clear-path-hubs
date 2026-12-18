import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { MissionControlScope } from "@/components/client/mission/mission-control-scope";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { RadarOrb } from "@/components/client/mission/radar-orb";
import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { MIN_ACCOUNT_PASSWORD } from "@/lib/express-intake-schema";
import { startWorkspace } from "@/lib/start-workspace.functions";
import { checkCompanyWorkspace, requestToJoinWorkspace } from "@/lib/start/join-request.functions";
import { DOMAIN_CHECK_DEBOUNCE_MS, domainToCheck } from "@/lib/start/join-request";
import { WorkspaceExistsCard, type JoinRequestState } from "@/components/start/workspace-exists-card";
import {
  START_REVIEW_LINE,
  carriedRoleTitle,
  companyGuessFromEmail,
  newRolePath,
} from "@/lib/start/start-flow";
import { brand } from "@/config/brand";
import { trackSignUp } from "@/lib/tracking/pixels";
import { trackDashboardSignup } from "@/lib/tracking/conversions";

/**
 * /start — the account step of the first-time flow (First-Time Flow report,
 * A3/A4). Name, work email, password (or Google), one terms line. The account
 * is created and signed in at once (verification never blocks), the workspace
 * is created on the new client experience, and the visitor lands on the same
 * New role screen signed-in clients use, with the homepage's role title.
 */
export const Route = createFileRoute("/start")({
  validateSearch: (s: Record<string, unknown>): { role?: string; resume?: string } => ({
    role: carriedRoleTitle(s.role) || undefined,
    resume: typeof s.resume === "string" ? s.resume : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Create your account · TaaSFlow" },
      {
        name: "description",
        content:
          "Create your TaaSFlow account, add the role and deploy Deep Search Radar's sourcing agents.",
      },
    ],
  }),
  component: StartPage,
  // Never flash the workspace skeleton between the homepage and sign-up.
  pendingComponent: () => (
    <MissionControlScope>
      <div className="min-h-dvh" style={{ background: "var(--mc-bg)" }} aria-busy="true">
        {/* Bounded: after 10 s it offers a reload instead of a blank page. */}
        <SkeletonTimeout timeoutMs={10_000} onRetry={() => window.location.reload()}>
          <span className="sr-only">Loading…</span>
        </SkeletonTimeout>
      </div>
    </MissionControlScope>
  ),
});

type Phase = "checking" | "form" | "workspace" | "busy";

function StartPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const role = search.role ?? "";
  const createWs = useServerFn(startWorkspace);
  const checkDomainFn = useServerFn(checkCompanyWorkspace);
  const requestJoinFn = useServerFn(requestToJoinWorkspace);

  const [phase, setPhase] = useState<Phase>("checking");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [signInMode, setSignInMode] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [companyTouched, setCompanyTouched] = useState(false);
  const [terms, setTerms] = useState(false);

  // The work email's company already has a workspace (QA review 18 Dec,
  // item 8): checked as soon as the email is entered, not after the password.
  const [workspaceExists, setWorkspaceExists] = useState(false);
  const [joinState, setJoinState] = useState<JoinRequestState>("idle");
  const domainCache = useRef(new Map<string, boolean>());
  const emailRef = useRef<HTMLInputElement>(null);

  async function checkDomain(value: string) {
    const domain = domainToCheck(value);
    if (!domain) {
      setWorkspaceExists(false);
      return;
    }
    let exists = domainCache.current.get(domain);
    if (exists === undefined) {
      try {
        exists = (await checkDomainFn({ data: { email: value.trim().toLowerCase() } })).exists;
        domainCache.current.set(domain, exists);
      } catch {
        return; // A failed check never blocks: the submit path still refuses cleanly.
      }
    }
    // Ignore an answer for an email that has since changed.
    if (domainToCheck(emailRef.current?.value ?? value) !== domain) return;
    setWorkspaceExists(exists);
    if (!exists) setJoinState("idle");
  }

  useEffect(() => {
    if (phase !== "form" || signInMode) return;
    const domain = domainToCheck(email);
    if (!domain) {
      setWorkspaceExists(false);
      return;
    }
    const t = window.setTimeout(() => void checkDomain(email), DOMAIN_CHECK_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, phase, signInMode]);

  // Signed in with Google on a company address: say so before the company step.
  useEffect(() => {
    if (phase === "workspace" && email) void checkDomain(email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "workspace", email]);

  async function requestAccess() {
    setJoinState("sending");
    try {
      await requestJoinFn({
        data: {
          email: email.trim().toLowerCase(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        },
      });
      setJoinState("sent");
    } catch {
      setJoinState("failed");
    }
  }

  async function chooseDifferentEmail() {
    setWorkspaceExists(false);
    setJoinState("idle");
    setError(null);
    if (phase === "workspace") {
      // Signed in (Google) with the company address: sign out, back to the form.
      await supabase.auth.signOut().catch(() => undefined);
      setPhase("form");
    }
    setEmail("");
    window.setTimeout(() => emailRef.current?.focus(), 0);
  }

  const showWorkspaceExists = workspaceExists && !signInMode;

  const guess = useMemo(() => companyGuessFromEmail(email), [email]);
  const suggested = guess.name;
  const companyValue = companyTouched ? company : company || suggested;

  const goToRole = () => {
    const p = newRolePath(role);
    void navigate({ to: p.to, search: p.search as never, replace: true });
  };

  // Signed in already: into the workspace, or finish creating it.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (!live) return;
        if (!user) {
          setPhase("form");
          return;
        }
        const { data: rows } = await supabase
          .from("memberships")
          .select("organization_id, role")
          .eq("user_id", user.id)
          .eq("status", "active")
          .limit(5);
        if (!live) return;
        if ((rows ?? []).some((r) => String(r.role ?? "").startsWith("client_"))) {
          goToRole();
          return;
        }
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        const full =
          typeof meta.full_name === "string"
            ? meta.full_name
            : typeof meta.name === "string"
              ? meta.name
              : "";
        const [f, ...rest] = full.trim().split(/\s+/);
        setFirstName(f ?? "");
        setLastName(rest.join(" "));
        setEmail(user.email ?? "");
        setPhase("workspace");
      } catch {
        if (live) setPhase("form");
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function finishWorkspace(method: string) {
    setProgress("Setting up your workspace…");
    const res = await createWs({
      data: {
        companyName: companyValue.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      },
    });
    if (!res.ok) {
      const nextPhase = signInMode || method === "google" ? "workspace" : "form";
      if (res.error === "organization_exists" && domainToCheck(email)) {
        // The company's domain has a workspace: the Request access card, not a dead end.
        setWorkspaceExists(true);
        setPhase(nextPhase);
        return;
      }
      setError(res.message);
      setPhase(nextPhase);
      return;
    }
    if (res.created) {
      trackDashboardSignup({ method, plan: "first_time_flow" });
      trackSignUp({ method, source: "start" });
    }
    setProgress("Opening your first role…");
    goToRole();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const mail = email.trim().toLowerCase();
    if (!signInMode && workspaceExists) return;
    if (!signInMode) {
      if (!firstName.trim()) return setError("Add your first name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setError("Enter a valid work email.");
      if (password.length < MIN_ACCOUNT_PASSWORD)
        return setError(`Use at least ${MIN_ACCOUNT_PASSWORD} characters for your password.`);
      if (companyValue.trim().length < 2) return setError("Add your company name.");
      if (!terms) return setError("Please accept the Terms and Privacy policy to continue.");
    } else if (!password) {
      return setError("Enter your password to sign in.");
    }
    setPhase("busy");
    try {
      if (!signInMode) {
        setProgress("Creating your account…");
        const res = await fetch("/api/public/intake-account", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            mode: "create",
            email: mail,
            password,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
          }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          message?: string;
        };
        if (!res.ok || !body.ok) {
          if (res.status === 409 || body.error === "account_exists") {
            setSignInMode(true);
            setPhase("form");
            setError("That email already has a TaaSFlow account. Enter its password to sign in.");
            return;
          }
          setPhase("form");
          setError(body.message ?? "We couldn't create your account. Please try again.");
          return;
        }
      }
      setProgress("Signing you in…");
      const { error: signErr } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (signErr) {
        setPhase("form");
        setError(
          signInMode
            ? "That email and password don't match. Try again, or reset your password from Sign in."
            : "Your account is ready, but we couldn't sign you in. Try signing in.",
        );
        setSignInMode(true);
        return;
      }
      if (signInMode) {
        // An existing account: into its workspace, or create one.
        const { data: u } = await supabase.auth.getUser();
        const { data: rows } = await supabase
          .from("memberships")
          .select("role")
          .eq("user_id", u.user?.id ?? "")
          .eq("status", "active")
          .limit(5);
        if ((rows ?? []).some((r) => String(r.role ?? "").startsWith("client_"))) {
          goToRole();
          return;
        }
        // Signed in but no workspace yet: one more screen (company + terms).
        setPhase("workspace");
        return;
      }
      await finishWorkspace("email_password");
    } catch {
      setPhase(signInMode ? "workspace" : "form");
      setError("Network problem. Please try again.");
    }
  }

  async function google() {
    setError(null);
    try {
      const back = `${window.location.origin}/start?resume=google${role ? `&role=${encodeURIComponent(role)}` : ""}`;
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: back });
      if (result.error) {
        setError("Google sign-in didn't complete. Try again or use email.");
        return;
      }
      if (result.redirected) return;
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setEmail(data.user.email ?? "");
        setPhase("workspace");
      }
    } catch {
      setError("Google sign-in didn't complete. Try again or use email.");
    }
  }

  async function submitWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (companyValue.trim().length < 2) return setError("Add your company name.");
    if (!terms) return setError("Please accept the Terms and Privacy policy to continue.");
    setPhase("busy");
    try {
      await finishWorkspace("google");
    } catch {
      setPhase("workspace");
      setError("Network problem. Please try again.");
    }
  }

  const termsLine = (
    <label
      className="flex items-start gap-2 text-sm"
      style={{ color: "var(--mc-muted)" }}
      htmlFor="start-terms"
    >
      <input
        id="start-terms"
        type="checkbox"
        checked={terms}
        onChange={(e) => setTerms(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0"
        aria-label="I accept the Terms and Privacy policy"
        data-testid="start-terms"
      />
      <span>
        I accept the{" "}
        <Link to="/terms" target="_blank" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link to="/privacy" target="_blank" className="underline">
          Privacy policy
        </Link>
        .
      </span>
    </label>
  );

  // A guess made of one long run of letters ("Flowgroupventures") probably
  // has its words joined: highlight the field so it gets a second look. The
  // field is never focused for them, which would pull the cursor out of the
  // email they are still typing.
  const showCompanyHint = !companyTouched && !company && !!suggested;
  const highlightCompany = showCompanyHint && guess.needsCheck;
  const companyField = (
    <div className="space-y-1.5">
      <Label htmlFor="start-company">Company</Label>
      <Input
        id="start-company"
        value={companyValue}
        onChange={(e) => {
          setCompanyTouched(true);
          setCompany(e.target.value);
        }}
        placeholder="Your company"
        autoComplete="organization"
        aria-describedby={showCompanyHint ? "start-company-hint" : undefined}
        data-needs-check={highlightCompany ? "true" : undefined}
        className={highlightCompany ? "ring-2 ring-amber-400 ring-offset-1" : undefined}
      />
      {showCompanyHint ? (
        <p
          id="start-company-hint"
          className={highlightCompany ? "text-xs font-medium" : "text-xs"}
          style={{ color: highlightCompany ? "var(--mc-text)" : "var(--mc-muted)" }}
        >
          From your email. Change it if it's not right.
        </p>
      ) : null}
    </div>
  );

  return (
    <MissionControlScope>
      <div className="flex min-h-dvh flex-col">
        {/* Minimal top bar: the way back to the site, and sign-in for existing accounts. */}
        <header className="w-full border-b" style={{ borderColor: "var(--mc-border)" }}>
          <div className="mx-auto flex h-[60px] w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link
              to="/"
              aria-label="TaaSFlow — Home"
              className="inline-flex min-h-11 shrink-0 items-center"
              data-testid="start-home-link"
            >
              <img
                src={brand.logos.primary}
                alt="TaaSFlow"
                width={116}
                height={28}
                className="h-7 w-auto max-w-none shrink-0"
              />
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
              style={{ color: "var(--mc-link)" }}
            >
              Sign in
            </Link>
          </div>
        </header>
        {/* Phone (under 640px): a 64px ball and tighter spacing, so "First name"
            is on screen without scrolling on a 390×844 phone (review 3, wave 2). */}
        {/* Top-anchored, not centred: when the "Your company is already on
            TaaSFlow" card appears the form grows downward and the hero stays
            exactly where it was (review 18 Dec, round 3: a 48px jump). */}
        <main className="mc-start mx-auto flex w-full max-w-5xl flex-1 flex-col justify-start px-4 py-5 sm:px-6 sm:py-10 md:pt-[8vh]">
          <div className="grid items-start gap-5 sm:gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <section className="mc-start-intro flex flex-col items-center text-center md:items-start md:text-left">
              {/* The wrapper keeps the view-transition name the homepage's
                  "Run this role" ball hands over to; only one ball shows. */}
              <span className="mc-start-orb" style={{ viewTransitionName: "tf-radar" }}>
                <span className="inline-block sm:hidden">
                  <RadarOrb size="M" state={phase === "busy" || role ? "working" : "idle"} />
                </span>
                <span className="hidden sm:inline-block">
                  <RadarOrb size="L" state={phase === "busy" || role ? "working" : "idle"} />
                </span>
              </span>
              <p className="mc-eyebrow mt-3 sm:mt-5">
                {role ? "Deep Search Radar · activating" : "Deep Search Radar"}
              </p>
              <h1
                className="mt-1.5 text-2xl font-semibold leading-tight sm:mt-2 sm:text-4xl"
                style={{ color: "var(--mc-text)" }}
              >
                {role ? (
                  <>
                    Activating your sourcing agents for{" "}
                    <span style={{ color: "var(--mc-link)" }}>{role}</span>.
                  </>
                ) : (
                  <>Create your account. Your role is next.</>
                )}
              </h1>
              <p className="mt-2 text-sm sm:mt-3 sm:text-base" style={{ color: "var(--mc-muted)" }}>
                {role ? (
                  <>
                    Create your account below, then paste the job description for{" "}
                    <strong>{role}</strong> and we build the role. {START_REVIEW_LINE}
                  </>
                ) : (
                  <>Next, paste the job description and we build the role. {START_REVIEW_LINE}</>
                )}
              </p>
              <p className="mt-1.5 text-sm sm:mt-2" style={{ color: "var(--mc-muted)" }}>
                Nothing to pay today. We confirm the brief and the price with you before the search
                starts.
              </p>
            </section>

            <section className="mc-start-card mc-card p-4 sm:p-6" aria-labelledby="start-form-heading">
              {phase === "workspace" ? (
                <form onSubmit={submitWorkspace} className="space-y-4" noValidate>
                  <h2
                    id="start-form-heading"
                    className="text-lg font-semibold"
                    style={{ color: "var(--mc-text)" }}
                  >
                    One last detail
                  </h2>
                  <p className="text-sm" style={{ color: "var(--mc-muted)" }}>
                    Signed in as {email || "your account"}.
                    {showWorkspaceExists ? null : " Which company are you hiring for?"}
                  </p>
                  {showWorkspaceExists ? (
                    <WorkspaceExistsCard
                      state={joinState}
                      onRequest={() => void requestAccess()}
                      onDifferentEmail={() => void chooseDifferentEmail()}
                    />
                  ) : (
                    <>
                      {companyField}
                      {termsLine}
                      {error ? (
                        <p role="alert" className="text-sm text-destructive">
                          {error}
                        </p>
                      ) : null}
                      <PrimaryButton type="submit" className="w-full">
                        Create my workspace
                      </PrimaryButton>
                    </>
                  )}
                </form>
              ) : (
                <form onSubmit={submit} className="space-y-3 sm:space-y-4" noValidate>
                  <h2
                    id="start-form-heading"
                    className="text-lg font-semibold"
                    style={{ color: "var(--mc-text)" }}
                  >
                    {signInMode ? "Sign in to continue" : "Your account"}
                  </h2>
                  {!signInMode ? (
                    <>
                      <SecondaryButton
                        type="button"
                        className="w-full"
                        onClick={() => void google()}
                        disabled={phase === "busy" || phase === "checking"}
                      >
                        Continue with Google
                      </SecondaryButton>
                      <p
                        className="text-center text-xs uppercase tracking-wide"
                        style={{ color: "var(--mc-muted)" }}
                      >
                        or with your work email
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="start-first">First name</Label>
                          <Input
                            id="start-first"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            autoComplete="given-name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="start-last">Last name</Label>
                          <Input
                            id="start-last"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            autoComplete="family-name"
                          />
                        </div>
                      </div>
                    </>
                  ) : null}
                  <div className="space-y-1.5">
                    <Label htmlFor="start-email">Work email</Label>
                    <Input
                      id="start-email"
                      ref={emailRef}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => {
                        if (!signInMode) void checkDomain(email);
                      }}
                      autoComplete="email"
                      inputMode="email"
                    />
                  </div>
                  {showWorkspaceExists ? (
                    <WorkspaceExistsCard
                      state={joinState}
                      onRequest={() => void requestAccess()}
                      onDifferentEmail={() => void chooseDifferentEmail()}
                    />
                  ) : null}
                  <div className="space-y-1.5" hidden={showWorkspaceExists}>
                    <Label htmlFor="start-password">Password</Label>
                    <Input
                      id="start-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={signInMode ? "current-password" : "new-password"}
                    />
                    {!signInMode ? (
                      <p className="text-xs" style={{ color: "var(--mc-muted)" }}>
                        At least {MIN_ACCOUNT_PASSWORD} characters.
                      </p>
                    ) : null}
                  </div>
                  {!signInMode && !showWorkspaceExists ? companyField : null}
                  {!signInMode && !showWorkspaceExists ? termsLine : null}
                  {error && !showWorkspaceExists ? (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  ) : null}
                  {showWorkspaceExists ? null : (
                    <PrimaryButton
                      type="submit"
                      className="w-full"
                      disabled={phase === "busy" || phase === "checking"}
                      data-testid="start-submit"
                    >
                      {phase === "busy"
                        ? progress || "Working…"
                        : signInMode
                          ? "Sign in and continue"
                          : "Create my account"}
                    </PrimaryButton>
                  )}
                  <p aria-live="polite" className="sr-only">
                    {phase === "busy" ? progress : ""}
                  </p>
                  <p className="text-center text-sm" style={{ color: "var(--mc-muted)" }}>
                    {signInMode ? (
                      <button
                        type="button"
                        className="mc-link-quiet font-medium"
                        onClick={() => setSignInMode(false)}
                      >
                        Create a new account instead
                      </button>
                    ) : (
                      <>
                        Already have an account?{" "}
                        <button
                          type="button"
                          className="mc-link-quiet font-medium"
                          onClick={() => setSignInMode(true)}
                        >
                          Sign in
                        </button>
                      </>
                    )}
                  </p>
                </form>
              )}
            </section>
          </div>
        </main>
      </div>
    </MissionControlScope>
  );
}
