import { createFileRoute, useRouter } from "@tanstack/react-router";
import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getClientContext } from "@/lib/client-context.functions";
import { createWorkspacePosition, getNewRoleTitleRule } from "@/lib/client-positions.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { QueryErrorCard } from "@/components/client/query-error";
import { newRoleFailure } from "@/lib/positions/new-role-error";
import { newRoleTitleProblem } from "@/lib/positions/new-role-title-guard";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { useClientExperienceV2State } from "@/hooks/use-client-experience-v2";
import { RadarFormLayout, RadarGuide } from "@/components/client/mission/radar-guide";
import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";
import { NEW_ROLE_RADAR_LINE, REVIEW_LINE } from "@/lib/client/intake-v2";
import { carriedRoleTitle } from "@/lib/start/start-flow";
import {
  JD_QUICK_START_TIMEOUT_MS,
  JdQuickStartFields,
  useJdQuickStart,
} from "@/components/positions/jd-quick-start";
import { JdReadingProgress } from "@/components/client/mission/jd-reading-progress";
import { storeJdPrefill, type JdPrefill } from "@/lib/positions/jd-prefill";

/**
 * In-app role creation. A signed-in workspace never sees the public signup
 * wizard: this creates a draft in the current organization and hands the user
 * straight to the same edit wizard they use for any other role, so the draft
 * belongs to this workspace only.
 */
const ESSENTIALS = [
  "Seniority",
  "Work arrangement",
  "Location or remote",
  "3–5 Must-have skills",
  "Salary band",
  "Job description",
];

export const Route = createFileRoute("/_authenticated/client/positions/new")({
  // ?title= carries the role from the homepage / account step (/start).
  validateSearch: (s: Record<string, unknown>): { title?: string } => {
    const title = carriedRoleTitle(s.title);
    return title ? { title } : {};
  },
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.positions.new.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  head: () => ({
    meta: [
      { title: "New role · Client workspace" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NewRolePage,
});

function NewRolePage() {
  const router = useRouter();
  const ctxFn = useServerFn(getClientContext);
  const createFn = useServerFn(createWorkspacePosition);
  const ruleFn = useServerFn(getNewRoleTitleRule);
  const orgSearch = useClientOrgSearch();
  const carried = Route.useSearch().title ?? "";
  const [title, setTitle] = useState(carried);
  const jd = useJdQuickStart();
  const titleRef = useRef<HTMLInputElement>(null);
  // Every way a start can end without a role says why, here on the page:
  // under Role title when the title is the problem, else under the buttons.
  // Never a toast: bottom-right it covered Cancel (QA 18 Dec, finding 5).
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const orgId = ctxQuery.data?.active?.organization_id;
  const orgName = ctxQuery.data?.active?.name;

  // The live test-record rule, known before anything is read (QA 18 Dec,
  // account 2). Unknown (loading, failed) shows nothing: the server guard on
  // create still decides.
  const ruleQuery = useQuery({
    queryKey: ["new-role-title-rule", orgId ?? null],
    queryFn: () => ruleFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const typedTitleProblem = newRoleTitleProblem(title, ruleQuery.data);
  const shownTitleError = typedTitleProblem ?? titleError;

  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (input: { orgId: string; title: string; prefill?: JdPrefill | null; partial?: boolean }) =>
      createFn({ data: { orgId: input.orgId, title: input.title } }),
    onSuccess: (res, input) => {
      // The Roles list is cached for a minute; without this the new draft is
      // missing from the Draft tab until the cache expires.
      void queryClient.invalidateQueries({ queryKey: kpiCacheKeys.client.positions(orgId) });
      void queryClient.invalidateQueries({ queryKey: kpiCacheKeys.client.overview(orgId) });
      if (input.prefill) {
        // Read from the description: the wizard opens on its last step with
        // everything filled and laid out to check, ready to deploy.
        storeJdPrefill(res.id, input.prefill);
        toast.success(
          input.partial
            ? "Role drafted from the plain facts in your job description. The full read took too long, so check it, then deploy."
            : "Role drafted from your job description. Check it, then deploy.",
        );
      } else {
        toast.success("Draft role created — you'll find it on the Draft tab of Roles");
      }
      void router.navigate({
        to: "/client/positions/$id/edit",
        params: { id: res.id },
        search: { step: input.prefill ? 4 : undefined, fresh: true },
      });
    },
    // Never leak database prose (newRoleFailure keeps human messages and
    // swaps raw text for guidance plus a private log reference), and say it
    // on the page, never in a toast over Cancel.
    onError: (e: unknown) => {
      const failure = newRoleFailure(e, "We couldn't create the role. Nothing was saved — please try again.");
      if (failure.field === "title") {
        setTitleError(failure.message);
        titleRef.current?.focus();
      } else {
        setFormError(failure.message);
      }
    },
  });

  // A title, or a description to read one from. Text too short to read still
  // lets the button answer (it says so under the box, QA round 3 A4).
  const valid =
    !!orgId &&
    (title.trim().length >= 2 || jd.hasDescription || jd.text.trim().length > 0) &&
    !typedTitleProblem;
  const busy = create.isPending || jd.reading;
  // Client experience switch (Phase 5 · Screen 3): same fields, same calls.
  const { v2: experienceV2, loading: experienceLoading } = useClientExperienceV2State();
  const startRole = async () => {
    if (busy) return;
    setFormError(null);
    setTitleError(null);
    // Enter in the title reaches here even when the button is disabled: say why.
    if (!orgId) {
      setFormError(
        ctxQuery.isLoading
          ? "Still opening your workspace. Try again in a moment."
          : "We couldn't find your workspace. Reload the page and try again.",
      );
      return;
    }
    if (typedTitleProblem) {
      titleRef.current?.focus();
      return;
    }
    if (!valid) {
      setFormError("Add a role title, or paste the job description so we can read one.");
      return;
    }
    // Empty or too short to read ("Designer"): never create silently. The
    // line under the box says so and offers "Continue without it" (QA round
    // 3, A4).
    if (!jd.hasDescription) {
      jd.setShortNotice(true);
      return;
    }
    const read = await jd.read(title.trim());
    // jd.read sets its own message under the description when it returns null.
    if (!read) return;
    const finalTitle = (read.prefill.title ?? "").trim();
    if (finalTitle.length < 2) {
      jd.setError("We couldn't find the role title in the description. Type it above, then try again.");
      return;
    }
    // The title read from the description meets the same rule as a typed one.
    const readTitleProblem = newRoleTitleProblem(finalTitle, ruleQuery.data);
    if (readTitleProblem) {
      setTitleError(readTitleProblem);
      titleRef.current?.focus();
      return;
    }
    create.mutate({ orgId: orgId!, title: finalTitle.slice(0, 200), prefill: read.prefill, partial: read.partial });
  };
  // "Continue without it": the role from its title alone, as asked.
  const continueWithout = () => {
    if (busy) return;
    setFormError(null);
    setTitleError(null);
    if (!orgId) {
      setFormError("Still opening your workspace. Try again in a moment.");
      return;
    }
    if (typedTitleProblem) {
      titleRef.current?.focus();
      return;
    }
    if (title.trim().length < 2) {
      setTitleError("Add a role title to continue without a description.");
      titleRef.current?.focus();
      return;
    }
    jd.setShortNotice(false);
    create.mutate({ orgId, title: title.trim() });
  };
  // Cancel while reading stops the read and gives the form back (QA round 3,
  // A2); otherwise it leaves the page. Only a create in flight disables it.
  const cancel = () => {
    if (jd.reading) {
      jd.cancel();
      return;
    }
    void router.navigate({ to: "/client/positions" });
  };
  const submitLabel = jd.reading
    ? "Reading your job description…"
    : create.isPending
      ? "Creating…"
      : jd.hasDescription
        ? "Read it and build my role"
        : "Create role";
  const titleChange = (v: string) => {
    setTitle(v);
    setTitleError(null);
    setFormError(null);
  };

  // A failed workspace read must not look like an empty form that silently
  // refuses to submit: show the shared failure surface with a way out.
  if (ctxQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-xl p-6">
        <QueryErrorCard
          title="We couldn't open the role form"
          error={ctxQuery.error}
          onRetry={() => ctxQuery.refetch()}
          retrying={ctxQuery.isFetching}
        />
      </div>
    );
  }

  // Switch not known yet (first visit, nothing remembered): a skeleton, never
  // the old form for a moment (F-16).
  if (experienceLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6" aria-busy="true" data-testid="new-role-loading">
        <span className="sr-only">Loading…</span>
        <div className="h-8 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-64 w-full animate-pulse rounded bg-muted" />
      </div>
    );
  }
  if (experienceV2) {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
        <RadarFormLayout guide={<RadarGuide line={NEW_ROLE_RADAR_LINE} step={1} total={0} />}>
          <section className="mc-card p-5 sm:p-6" aria-labelledby="new-role-heading">
            <p className="mc-eyebrow">New role</p>
            <h1 id="new-role-heading" className="mt-1 text-2xl font-semibold" style={{ color: "var(--mc-text)" }}>
              Start a role with Deep Search Radar
            </h1>
            <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
              {orgName
                ? `For ${orgName}. ${REVIEW_LINE}`
                : REVIEW_LINE}
            </p>
            <div className="mt-5 space-y-2">
              <Label htmlFor="new-role-title">Role title</Label>
              <Input
                id="new-role-title"
                ref={titleRef}
                value={title}
                onChange={(e) => titleChange(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void startRole();
                }}
                disabled={busy}
                aria-invalid={shownTitleError ? true : undefined}
                aria-describedby={shownTitleError ? "new-role-title-error" : undefined}
                data-qa-action="client-new-role-title"
              />
              <TitleError message={shownTitleError} />
            </div>
            <div className="mt-5">
              <JdQuickStartFields jd={jd} disabled={busy} onContinueWithout={continueWithout} />
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--mc-muted)" }}>
              With a job description we fill the role for you: {ESSENTIALS.slice(0, 5).join(", ").toLowerCase()}. You check it, then deploy.
            </p>
            {/* The action row is locked (QA 18 Dec, finding 5: Cancel jumped
                232 px when "Reading…" started). Both buttons have fixed widths
                and never wrap; the reading line and any message sit in a slot
                below them whose height is always reserved, so nothing moves. */}
            <div className="mt-6" data-testid="new-role-actions">
              <div className="flex flex-nowrap items-center justify-end gap-2">
                <SecondaryButton
                  onClick={cancel}
                  disabled={create.isPending}
                  data-qa-action="client-new-role-cancel"
                  className="w-24 shrink-0 justify-center text-center"
                >
                  Cancel
                </SecondaryButton>
                <PrimaryButton
                  disabled={!valid || busy}
                  onClick={() => void startRole()}
                  data-qa-action="client-new-role-submit"
                  className="min-w-0 flex-1 justify-center text-center leading-tight sm:w-60 sm:flex-none sm:whitespace-nowrap"
                >
                  {/* The line below says what is being read. */}
                  {jd.reading ? "Reading…" : submitLabel}
                </PrimaryButton>
              </div>
              <div className="mt-3 flex min-h-[2.75rem] items-start" data-testid="new-role-status">
                {jd.reading ? <JdReadingProgress budgetMs={JD_QUICK_START_TIMEOUT_MS} /> : null}
                {!jd.reading && formError ? (
                  <p className="text-sm text-destructive" role="alert">
                    {formError}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </RadarFormLayout>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>New role</CardTitle>
          <CardDescription>
            {orgName
              ? `Creates a draft in ${orgName} and opens the role wizard. Nothing goes live until we've reviewed it.`
              : "Creates a draft in your workspace and opens the role wizard."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-role-title">Role title</Label>
              <Input
                id="new-role-title"
                ref={titleRef}
                value={title}
                onChange={(e) => titleChange(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void startRole();
                }}
                disabled={busy}
                aria-invalid={shownTitleError ? true : undefined}
                aria-describedby={shownTitleError ? "new-role-title-error" : undefined}
                data-qa-action="client-new-role-title"
              />
              <TitleError message={shownTitleError} />
            </div>
            <JdQuickStartFields jd={jd} disabled={busy} onContinueWithout={continueWithout} />
          </div>

          <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Essential for launch</h4>
            <ul className="grid grid-cols-1 gap-2 text-xs text-foreground/80 sm:grid-cols-2">
              {ESSENTIALS.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  • {item}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted-foreground italic">
              Paste the job description and we fill these for you. You check them, then submit.
            </p>
          </div>

          {/* Same locked row as the Radar look: fixed widths, no wrap, and a
              reserved slot below for the message (QA 18 Dec, finding 5). */}
          <div data-testid="new-role-actions">
            <div className="flex flex-nowrap items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={cancel}
                disabled={create.isPending}
                data-qa-action="client-new-role-cancel"
                className="w-24 shrink-0"
              >
                Cancel
              </Button>
              <Button
                disabled={!valid || busy}
                onClick={() => void startRole()}
                data-qa-action="client-new-role-submit"
                className="min-w-0 flex-1 sm:w-64 sm:flex-none"
              >
                {submitLabel}
              </Button>
            </div>
            <div className="mt-2 min-h-[2.5rem]" data-testid="new-role-status">
              {jd.reading ? (
                <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
                  This takes about 10 seconds. If it takes longer, we fill what the description states plainly.
                </p>
              ) : formError ? (
                <p className="text-sm text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/** The message under Role title (test-record rule, or a title the server refused). */
function TitleError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p id="new-role-title-error" className="text-sm text-destructive" role="alert" data-testid="new-role-title-error">
      {message}
    </p>
  );
}
