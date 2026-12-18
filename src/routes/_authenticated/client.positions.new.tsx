import { createFileRoute, useRouter } from "@tanstack/react-router";
import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getClientContext } from "@/lib/client-context.functions";
import { createWorkspacePosition } from "@/lib/client-positions.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { QueryErrorCard } from "@/components/client/query-error";
import { toastError } from "@/lib/toast-error";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { useClientExperienceV2State } from "@/hooks/use-client-experience-v2";
import { RadarFormLayout, RadarGuide } from "@/components/client/mission/radar-guide";
import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";
import { NEW_ROLE_RADAR_LINE, REVIEW_LINE } from "@/lib/client/intake-v2";
import { carriedRoleTitle } from "@/lib/start/start-flow";
import { JdQuickStartFields, useJdQuickStart } from "@/components/positions/jd-quick-start";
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
  const orgSearch = useClientOrgSearch();
  const carried = Route.useSearch().title ?? "";
  const [title, setTitle] = useState(carried);
  const jd = useJdQuickStart();

  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const orgId = ctxQuery.data?.active?.organization_id;
  const orgName = ctxQuery.data?.active?.name;

  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (input: { orgId: string; title: string; prefill?: JdPrefill | null }) =>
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
        toast.success("Role drafted from your job description. Check it, then deploy.");
      } else {
        toast.success("Draft role created — you'll find it on the Draft tab of Roles");
      }
      void router.navigate({
        to: "/client/positions/$id/edit",
        params: { id: res.id },
        search: { step: input.prefill ? 4 : undefined, fresh: true },
      });
    },
    // Never leak database prose: toastError keeps human messages and swaps
    // raw Postgres/RLS text for guidance plus a private log reference.
    onError: (e: unknown) =>
      toastError(e, { fallback: "We couldn't create the role. Nothing was saved — please try again." }),
  });

  // A title, or a description to read one from.
  const valid = !!orgId && (title.trim().length >= 2 || jd.hasDescription);
  const busy = create.isPending || jd.reading;
  // Client experience switch (Phase 5 · Screen 3): same fields, same calls.
  const { v2: experienceV2, loading: experienceLoading } = useClientExperienceV2State();
  const startRole = async () => {
    if (!valid || busy) return;
    if (!jd.hasDescription) {
      create.mutate({ orgId: orgId!, title: title.trim() });
      return;
    }
    const read = await jd.read(title.trim());
    if (!read) return;
    const finalTitle = (read.title ?? "").trim();
    if (finalTitle.length < 2) {
      jd.setError("We couldn't find the role title in the description. Type it above, then try again.");
      return;
    }
    create.mutate({ orgId: orgId!, title: finalTitle.slice(0, 200), prefill: read });
  };
  const submitLabel = jd.reading
    ? "Reading your job description…"
    : create.isPending
      ? "Creating…"
      : jd.hasDescription
        ? "Read it and build my role"
        : "Create role";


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
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void startRole();
                }}
                disabled={busy}
                data-qa-action="client-new-role-title"
              />
            </div>
            <div className="mt-5">
              <JdQuickStartFields jd={jd} disabled={busy} />
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--mc-muted)" }}>
              With a job description we fill the role for you: {ESSENTIALS.slice(0, 5).join(", ").toLowerCase()}. You check it, then deploy.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              {jd.reading ? <JdReadingProgress /> : null}
              <SecondaryButton onClick={() => void router.navigate({ to: "/client/positions" })} disabled={busy}>
                Cancel
              </SecondaryButton>
              {/* A fixed minimum width: the label changes to "Reading…" and
                  "Creating…", and Cancel beside it must not jump. */}
              <PrimaryButton
                disabled={!valid || busy}
                onClick={() => void startRole()}
                data-qa-action="client-new-role-submit"
                className="min-w-[14rem] justify-center text-center"
              >
                {/* The radar line beside it says what is being read. */}
                {jd.reading ? "Reading…" : submitLabel}
              </PrimaryButton>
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
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void startRole();
                }}
                disabled={busy}
                data-qa-action="client-new-role-title"
              />
            </div>
            <JdQuickStartFields jd={jd} disabled={busy} />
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

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => void router.navigate({ to: "/client/positions" })}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              disabled={!valid || busy}
              onClick={() => void startRole()}
              data-qa-action="client-new-role-submit"
            >
              {submitLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
