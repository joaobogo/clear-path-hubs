import { listShortlistShares } from "@/lib/shares.functions";
import { RefreshCw } from "lucide-react";
import { useDetailCrumb } from "@/lib/workspace/crumb-label";
import { listSilverMedalists } from "@/lib/talent-memory.functions";
import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { DecisionBacklogPanel } from "@/components/admin/decision-backlog-panel";
import { UpdateReadinessPanel } from "@/components/admin/update-readiness-panel";
import { AccountOperatingSummary } from "@/components/admin/account-operating-summary";
import { ClientAccessPanel } from "@/components/admin/client-access-panel";
import { AccountStateStrip } from "@/components/admin/account-state-strip";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { ComponentErrorBoundary } from "@/components/ds/component-error-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import { FieldError } from "@/components/ui/field-error";
import { requiredText } from "@/lib/form-validation";
import { RecordActivityTab } from "@/components/admin/record-activity-tab";
import { setClientExperienceFlag } from "@/lib/client/experience-flag.functions";
import {
  getClient,
  updateOrganization,
  archiveOrganization,
  getClientActivity,
  getClientCandidatesForOrg,
  getClientDocuments,
  updateClientNotes,
  restoreOrganization,
} from "@/lib/admin.functions";
import { stageDisplayName } from "@/lib/client/stage-display";
import { toFitPresentation } from "@/lib/client-fit-presentation";
import { humanizeCode } from "@/lib/humanize-codes";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Building2,
  Users2,
  Contact2,
  Briefcase,
  UserCheck,
  StickyNote,
  FileText,
  Activity,
  ShieldCheck,
  Settings,
  ExternalLink,
  MessagesSquare,
  ClipboardCheck,
  KeyRound,
  BadgeCheck,
} from "lucide-react";
import { APP_LOCALE, WORKSPACE_TIMEZONE, formatDate, formatDateTime } from "@/lib/format/datetime";

const TABS = [
  "overview",
  "company",
  "contacts",
  "team",
  "access",
  "positions",
  "candidates",
  "readiness",
  "messages",
  "notes",
  "documents",
  "settings",
] as const;
type TabKey = (typeof TABS)[number];

const TAB_LABELS: Record<TabKey, { label: string; icon: typeof Building2 }> = {
  overview: { label: "Overview", icon: Building2 },
  company: { label: "Company", icon: Building2 },
  contacts: { label: "Contacts", icon: Contact2 },
  team: { label: "Team", icon: Users2 },
  access: { label: "Access", icon: KeyRound },
  positions: { label: "Positions", icon: Briefcase },
  candidates: { label: "Candidates", icon: UserCheck },
  readiness: { label: "Update readiness", icon: ClipboardCheck },
  messages: { label: "Messages", icon: MessagesSquare },
  notes: { label: "Notes", icon: StickyNote },
  documents: { label: "Documents", icon: FileText },
  settings: { label: "Settings", icon: Settings },
};

const searchSchema = z.object({
  tab: z
    .preprocess((value) => {
      if (typeof value === "string" && TABS.includes(value as TabKey)) return value;
      return "overview";
    }, z.enum(TABS))
    .default("overview"),
});

export const Route = createFileRoute("/_authenticated/admin/clients/$id")({
  // The clients desk is the one screen with a client's name on it, and the
  // only admin desk that did not name itself — both /admin/clients and
  // /admin/clients/$id titled as the generic "Admin · TaaSFlow", which is what
  // a browser tab, a bookmark and a screen reader all announce
  // (audit 1 Sep, F32).
  head: () => ({
    meta: [
      { title: "Client record · TaaSFlow admin" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: searchSchema,
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData({
      queryKey: ["admin-client", params.id],
      queryFn: () => getClient({ data: { id: params.id } }),
    });
    if (!d) throw notFound();
    return d;
  },
  notFoundComponent: () => <ClientRecordNotFound />,
  errorComponent: makeRouteErrorComponent("admin", "src/routes/_authenticated/admin.clients.$id.tsx"),
  component: ClientDetail,
});

/**
 * A genuinely bad client id gets a branded, styled state with the id that was
 * attempted and a way back — not a bare unstyled line of text.
 */
function ClientRecordNotFound() {
  const { id } = Route.useParams();
  return (
    <div className="mx-auto max-w-xl p-8">
      <div className="rounded-lg border border-border bg-card p-6 text-card-foreground">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Client record
        </div>
        <h1 className="mt-3 text-xl font-semibold">We couldn&apos;t find this client</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          No organization exists for the record you opened. It may have been merged or deleted.
        </p>
        <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{id}</p>
        <Button asChild className="mt-5">
          <Link to="/admin/clients">Back to clients</Link>
        </Button>
      </div>
    </div>
  );
}

/**
 * One independently loading, independently failing account block. The suspense
 * fallback keeps the tab shell visible while a block resolves; the boundary
 * keeps a thrown loader error inside the block.
 */
function Block({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <ComponentErrorBoundary
      boundary={`admin.clients.detail.${name}`}
      tone="admin"
      fallback={(retry) => {
        const isPositions = name.includes("positions");
        const message = isPositions ? "Couldn't load positions — retry" : "Something went wrong";
        
        return (
          <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center h-40">
            <p className="text-sm font-medium text-destructive">
              {message}
            </p>
            <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={retry}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        );
      }}
    >
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>{children}</Suspense>
    </ComponentErrorBoundary>
  );
}

function ClientDetail() {
  const { id } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery({
    queryKey: ["admin-client", id],
    queryFn: () => getClient({ data: { id } }),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const org = (data?.organization ?? null) as any;
  // Hooks run before any early return: this sat below `if (!data) return null`,
  // so a render where the query resolved to nothing called one hook fewer than
  // the render before it and React threw "Rendered fewer hooks than expected".
  useDetailCrumb(org?.name ?? null);
  if (!data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const members = data.members as any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const positions = data.positions as any[];

  // Seat/member counts are not derived here: the account summary reads them
  // from the organisation membership table (see client-seats.ts).
  // C10 reconcile: count matches count in the documents tab.
  const parsedCvCount = org.parsed_cv_count?.[0]?.count ?? 0;

  const setTab = (t: TabKey) => navigate({ search: { tab: t } });

  return (
    <div className="space-y-6" data-qa-action={`admin-client-${id}`}>
      <div>
        <Link
          to="/admin/clients"
          className="text-xs text-muted-foreground hover:underline"
          data-qa-action="back-to-clients"
        >
          ← All clients
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-lg font-semibold text-primary">
            {String(org.name).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{org.name}</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {org.domain ?? "—"} · {org.industry ?? "—"} · {org.headquarters ?? "—"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {humanizeCode(org.status)}
            </Badge>
            {org.archived_at && <Badge variant="secondary">archived</Badge>}
            <Link
              to="/client"
              search={{ org: org.id, preview: "client_admin" }}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              title="Open this tenant's dashboard as an administrator (read-only)"
              data-qa-action="view-client-workspace"
            >
              View Client Workspace <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-0.5 border-b" role="tablist">
        {TABS.map((t) => {
          const Icon = TAB_LABELS[t].icon;
          return (
            <Link
              key={t}
              to="/admin/clients/$id"
              params={{ id }}
              search={{ tab: t }}
              resetScroll={false}
              data-qa-action={`tab-${t}`}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm ${
                tab === t
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {TAB_LABELS[t].label}
            </Link>
          );
        })}
      </nav>

      {/* Each block loads and fails on its own: one broken panel never blanks
          the account view or escalates to the route-level error card. */}
      {tab === "overview" && (
        <div className="space-y-6">
          <Block name="account-operating-summary">
            <AccountOperatingSummary organizationId={org.id} onOpenTab={(t) => setTab(t)} />
          </Block>

          <Block name="overview">
            <OverviewTab org={org} parsedCvCount={parsedCvCount} />
          </Block>
        </div>
      )}
      {tab === "company" && (
        <Block name="company">
          <CompanyTab org={org} />
        </Block>
      )}
      {tab === "contacts" && (
        <Block name="contacts">
          <ContactsTab org={org} members={members} />
        </Block>
      )}
      {tab === "team" && (
        <Block name="team">
          <TeamTab members={members} org={org} />
        </Block>
      )}
      {tab === "access" && (
        <Block name="access">
          <ClientAccessPanel organizationId={org.id} />
        </Block>
      )}
      {tab === "positions" && (
        <Block name="positions">
          <PositionsTab positions={positions} />
        </Block>
      )}
      {tab === "candidates" && (
        <Block name="candidates">
          <CandidatesTab id={id} />
        </Block>
      )}
      {tab === "readiness" && (
        <Block name="readiness">
          <UpdateReadinessPanel organizationId={org.id} />
        </Block>
      )}
      {tab === "messages" && (
        <Block name="messages">
          <MessagesTab orgId={org.id} />
        </Block>
      )}
      {tab === "notes" && (
        <Block name="notes">
          <NotesTab org={org} />
        </Block>
      )}
      {tab === "documents" && (
        <Block name="documents">
          <DocumentsTab id={id} parsedCvCount={parsedCvCount} />
        </Block>
      )}
      {tab === "settings" && (
        <Block name="settings">
          <SettingsTab org={org} />
        </Block>
      )}
    </div>
  );
}


function OverviewTab({ org, parsedCvCount }: { org: any; parsedCvCount: number }) {
  return (
    <section className="grid gap-4 md:grid-cols-3">
      {/* One reader for plan, seats and setup (shared with the Access tab). */}
      <div className="md:col-span-3">
        <AccountStateStrip organizationId={org.id} />
      </div>
      {/* Visual duplicate KPI tiles removed (C1) — reconciled into AccountOperatingSummary. */}
      <div className="md:col-span-3 rounded-lg border p-4 text-sm bg-card">
        <div className="flex items-center justify-between mb-2 border-b pb-2">
          <div className="font-medium text-xs uppercase tracking-wide text-muted-foreground">Organization at a glance</div>
          {/* C10: Reconcile counts by showing the parsed CV count as the truth */}
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
            {parsedCvCount} PARSED CVs
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-muted-foreground">
          <dt>Name</dt><dd className="text-foreground">{org.name}</dd>
          <dt>Status</dt><dd className="text-foreground">{humanizeCode(org.status)}</dd>
          {/* Plan, seats and setup are printed once, by AccountStateStrip above. */}
          <dt>Dashboard</dt><dd className="text-foreground">{humanizeCode(org.dashboard_status ?? "inactive")}</dd>
          <dt>Website</dt><dd className="text-foreground">{org.website ?? "—"}</dd>
          <dt>Domain</dt><dd className="text-foreground">{org.domain ?? "—"}</dd>
          <dt>Industry</dt><dd className="text-foreground">{org.industry ?? "—"}</dd>
          <dt>Headquarters</dt><dd className="text-foreground">{org.headquarters ?? "—"}</dd>
          <dt>Locations</dt><dd className="text-foreground whitespace-pre-wrap">{org.locations ?? "—"}</dd>
          <dt>Primary contact</dt><dd className="text-foreground">{org.primary_contact_name ?? "—"}</dd>
          <dt>Contact email</dt><dd className="text-foreground">{org.primary_contact_email ?? "—"}</dd>
          <dt>Phone</dt><dd className="text-foreground">{org.phone ?? "—"}</dd>
          <dt>Created</dt><dd className="text-foreground">{formatDateTime(org.created_at)}</dd>
          <dt>Updated</dt><dd className="text-foreground">{formatDateTime(org.updated_at)}</dd>
        </dl>
      </div>
      <DecisionBacklogPanel organizationId={org.id} className="md:col-span-3" />
    </section>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon?: typeof Users2 }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground/50" />}
      </div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CompanyTab({ org }: { org: any }) {
  const qc = useQueryClient();
  const disabled = Boolean(org.archived_at);

  const initial = {
    name: org.name ?? "",
    website: org.website ?? "",
    domain: org.domain ?? "",
    industry: org.industry ?? "",
    headquarters: org.headquarters ?? "",
    locations: org.locations ?? "",
    phone: org.phone ?? "",
    primary_contact_name: org.primary_contact_name ?? "",
    primary_contact_email: org.primary_contact_email ?? "",
    internal_notes: org.internal_notes ?? "",
    status: org.status as string,
    onboarding_status: (org.onboarding_status ?? "not_started") as string,
    dashboard_status: (org.dashboard_status ?? "inactive") as string,
  };
  const [form, setForm] = useState(initial);
  const [nameError, setNameError] = useState<string | null>(null);
  useEffect(() => {
    setForm(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org.id, org.updated_at]);

  const dirty = (Object.keys(initial) as (keyof typeof initial)[]).some(
    (k) => form[k] !== initial[k],
  );

  const m = useMutation({
    mutationFn: () =>
      updateOrganization({
        data: {
          id: org.id,
          patch: {
            name: form.name.trim(),
            website: form.website,
            domain: form.domain,
            industry: form.industry,
            headquarters: form.headquarters,
            locations: form.locations,
            phone: form.phone,
            primary_contact_name: form.primary_contact_name,
            primary_contact_email: form.primary_contact_email,
            internal_notes: form.internal_notes,
            status: form.status as "prospect" | "active" | "paused" | "closed",
            onboarding_status: form.onboarding_status as
              | "not_started" | "in_progress" | "live" | "on_hold",
            dashboard_status: form.dashboard_status as
              | "inactive" | "active" | "maintenance",
          },
        },
      }),
    onSuccess: async (res) => {
      console.info("[admin] client saved", res.trace_id);
      toast.success("Saved.");
      await qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
      await qc.invalidateQueries({ queryKey: ["admin-clients"] });
    },
    onError: (e: Error) => toastError(e),
  });

  return (
    <form
      noValidate
      className="grid gap-4 max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        const message = requiredText(form.name);
        setNameError(message);
        if (message) return;
        if (dirty && !disabled) m.mutate();
      }}
    >
      {disabled && (
        <div className="rounded border border-warning/40 bg-warning/10 p-3 text-xs text-warning-foreground dark:text-warning-foreground">
          This organization is archived. Editing is disabled.
        </div>
      )}
      <Field label="Company name">
        <Input
          value={form.name}
          disabled={disabled}
          aria-invalid={!!nameError}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <FieldError message={nameError} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Website">
          <Input value={form.website} disabled={disabled} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://…" />
        </Field>
        <Field label="Email domain">
          <Input value={form.domain} disabled={disabled} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="acme.com" />
        </Field>
        <Field label="Industry">
          <Input value={form.industry} disabled={disabled} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
        </Field>
        <Field label="Headquarters">
          <Input value={form.headquarters} disabled={disabled} onChange={(e) => setForm({ ...form, headquarters: e.target.value })} />
        </Field>
      </div>
      <Field label="Locations (comma-separated)">
        <Input value={form.locations} disabled={disabled} onChange={(e) => setForm({ ...form, locations: e.target.value })} placeholder="Lisbon, London, Remote-EU" />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Primary contact">
          <Input value={form.primary_contact_name} disabled={disabled} onChange={(e) => setForm({ ...form, primary_contact_name: e.target.value })} />
        </Field>
        <Field label="Contact email">
          <Input type="email" value={form.primary_contact_email} disabled={disabled} onChange={(e) => setForm({ ...form, primary_contact_email: e.target.value })} />
        </Field>
        <Field label="Phone">
          <Input value={form.phone} disabled={disabled} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Organization status">
          <Select value={form.status} disabled={disabled} onValueChange={(v) => setForm({ ...form, status: v })}>
            <SelectTrigger data-qa-action="org-status-trigger"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["prospect","active","paused","closed"].map((s) => (
                <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Onboarding status">
          <Select value={form.onboarding_status} disabled={disabled} onValueChange={(v) => setForm({ ...form, onboarding_status: v })}>
            <SelectTrigger data-qa-action="org-onboarding-trigger"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["not_started","in_progress","live","on_hold"].map((s) => (
                <SelectItem key={s} value={s} className="capitalize">{s.replace("_"," ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Dashboard status">
          <Select value={form.dashboard_status} disabled={disabled} onValueChange={(v) => setForm({ ...form, dashboard_status: v })}>
            <SelectTrigger data-qa-action="org-dashboard-trigger"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["inactive","active","maintenance"].map((s) => (
                <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Internal notes (not visible to the client)">
        <Textarea
          value={form.internal_notes}
          disabled={disabled}
          onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
          rows={4}
          placeholder="Ops notes, key context, escalation info…"
        />
      </Field>
      <div>
        <Button type="submit" disabled={!dirty || m.isPending || disabled} data-qa-action="save-company">
          {m.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TeamTab({ members, org }: { members: any[]; org: any }) {
  const archived = Boolean(org.archived_at);
  const workspaceHref = `/client?org=${encodeURIComponent(org.id)}&preview=client_admin&tab=team`;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border bg-muted/30 p-3 text-xs">
        <div className="max-w-2xl text-muted-foreground">
          Invitations, role changes, reactivation and removal are performed inside
          the Client Workspace so every mutation is audited under an interactive
          support session. Click <strong>Manage team</strong> to open this
          tenant&rsquo;s team console as an administrator.
        </div>
        <a
          href={workspaceHref}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 aria-disabled:pointer-events-none aria-disabled:opacity-50"
          aria-disabled={archived}
          data-qa-action="manage-team-in-workspace"
        >
          Manage team <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Joined</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="px-3 py-2">{m.profiles?.full_name ?? "—"}</td>
                <td className="px-3 py-2 text-muted-foreground">{m.profiles?.email ?? "—"}</td>
                <td className="px-3 py-2">{humanizeCode(m.role)}</td>
                <td className="px-3 py-2">{humanizeCode(m.status)}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {m.created_at ? formatDate(m.created_at) : "—"}
                </td>
              </tr>
            ))}
            {members.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  No users yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function PositionsTab({ positions }: { positions: any[] }) {
  return (
    <div className="rounded-lg border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            <th className="px-3 py-2 font-medium">Title</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Visibility</th>
            <th className="px-3 py-2 font-medium">Location</th>
            <th className="px-3 py-2 font-medium">Updated</th>
          </tr>
        </thead>
        <tbody>
          {positions.map((p) => (
            <tr key={p.id} className="border-t hover:bg-muted/30">
              <td className="px-3 py-2">
                <Link to="/admin/positions/$id" params={{ id: p.id }} className="text-primary hover:underline">
                  {p.title}
                </Link>
              </td>
              <td className="px-3 py-2"><Badge>{humanizeCode(p.status)}</Badge></td>
              <td className="px-3 py-2">{humanizeCode(p.visibility)}</td>
              <td className="px-3 py-2 text-muted-foreground">{p.location ?? "—"}</td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {formatDate(p.updated_at)}
              </td>
            </tr>
          ))}
          {positions.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                No positions yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function CandidatesTab({ id }: { id: string }) {
  const { data } = useSuspenseQuery({
    queryKey: ["admin-client-candidates", id],
    queryFn: () => getClientCandidatesForOrg({ data: { id } }),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (data ?? []) as any[];
  return (
    <div className="rounded-lg border overflow-x-auto">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-muted/50 text-left">
          <tr className="whitespace-nowrap uppercase text-[10px] tracking-wider text-muted-foreground">
            <th className="px-3 py-2 font-medium">Candidate</th>
            <th className="px-3 py-2 font-medium">Position</th>
            <th className="px-3 py-2 font-medium">Stage</th>
            <th className="px-3 py-2 font-medium">Parse</th>
            <th className="px-3 py-2 font-medium">Score</th>
            <th className="px-3 py-2 font-medium">Fit</th>
            <th className="px-3 py-2 font-medium">Admin</th>
            <th className="px-3 py-2 font-medium">Client visible</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t hover:bg-muted/30">
              <td className="whitespace-nowrap px-3 py-2">
                <Link to="/admin/candidates/$id" params={{ id: r.id }} className="text-primary hover:underline">
                  {r.candidate_profiles?.full_name ?? "—"}
                </Link>
              </td>
              <td className="min-w-[10rem] px-3 py-2 text-muted-foreground">{r.positions?.title ?? "—"}</td>
              <td className="whitespace-nowrap px-3 py-2">{stageDisplayName(r.current_stage)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-xs">{r.processing_state ? humanizeCode(r.processing_state) : "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.fit_score_final ?? "—"}</td>
              <td className="whitespace-nowrap px-3 py-2">{r.fit_band || r.fit_score_final != null ? toFitPresentation(r.fit_band ?? null, r.fit_score_final ?? null).headline : "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 text-xs">{r.admin_status ? humanizeCode(r.admin_status) : "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 text-xs">{r.client_visibility ? humanizeCode(r.client_visibility) : "—"}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">
                No candidates yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ActivityTab({ id, audit = false }: { id: string; audit?: boolean }) {
  // One paginated trail for the workspace, with actor names and any reason text.
  return (
    <RecordActivityTab entity="client" id={id} title={audit ? "Audit trail" : "Activity"} />
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SettingsTab({ org }: { org: any }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const alreadyArchived = Boolean(org.archived_at);

  const m = useMutation({
    mutationFn: () =>
      archiveOrganization({ data: { id: org.id, confirm_name: confirm } }),
    onSuccess: async (res) => {
      console.info("[admin] client archived", res.trace_id);
      toast.success("Client archived.");
      setOpen(false);
      setConfirm("");
      await qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
      await qc.invalidateQueries({ queryKey: ["admin-clients"] });
      router.invalidate();
    },
    onError: (e: Error) => toastError(e),
  });

  const restore = useMutation({
    mutationFn: () => restoreOrganization({ data: { id: org.id } }),
    onSuccess: async (res) => {
      console.info("[admin] client restored", res.trace_id);
      toast.success("Client restored.");
      await qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
      await qc.invalidateQueries({ queryKey: ["admin-clients"] });
      router.invalidate();
    },
    onError: (e: Error) => toastError(e),
  });

  return (
    <section className="space-y-4">
      <TestRecordToggle org={org} />
      <ClientExperienceToggle org={org} />
      <div className="rounded-lg border p-4 text-sm">
        <div className="font-medium">Identifiers</div>
        <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-muted-foreground font-mono text-xs">
          <dt>Organization ID</dt><dd className="text-foreground break-all">{org.id}</dd>
          {org.archived_at && (
            <>
              <dt>Archived at</dt>
              <dd className="text-foreground break-all">{formatDateTime(org.archived_at)}</dd>
            </>
          )}
        </dl>
      </div>
      {alreadyArchived ? (
        <div className="rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm">
          <div className="font-medium text-warning-foreground dark:text-warning-foreground">Restore client</div>
          <p className="mt-1 text-muted-foreground">
            This client is archived. Restoring returns it to active client lists,
            reactivates any suspended memberships, and re-enables the workspace.
            The action is audited.
          </p>
          <Button
            variant="outline"
            className="mt-3"
            disabled={restore.isPending}
            onClick={() => restore.mutate()}
            data-qa-action="restore-client"
          >
            {restore.isPending ? "Restoring…" : "Restore client"}
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="font-medium text-destructive">Archive client</div>
          <p className="mt-1 text-muted-foreground">
            Archiving hides the organization from active client lists and sets its
            dashboard to inactive. Data is retained for audit and can be restored by
            the platform team. Type the exact company name to confirm.
          </p>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => setOpen(true)}
            data-qa-action="open-archive-dialog"
          >
            Archive client…
          </Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setConfirm(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive {org.name}?</DialogTitle>
            <DialogDescription>
              This is a soft archive. Type <strong>{org.name}</strong> below to confirm.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={org.name}
            data-qa-action="archive-confirm-input"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} data-qa-action="archive-cancel">
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={
                confirm.trim().toLowerCase() !== String(org.name).trim().toLowerCase() ||
                m.isPending
              }
              onClick={() => m.mutate()}
              data-qa-action="archive-confirm"
            >
              {m.isPending ? "Archiving…" : "Archive client"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function TestRecordToggle({ org }: { org: any }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (isTest: boolean) =>
      updateOrganization({
        data: {
          id: org.id,
          patch: { is_test_record: isTest },
        },
      }),
    onSuccess: (res) => {
      toast.success(res.organization.is_test_record ? "Flagged as test record" : "Flag removed");
      qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
      qc.invalidateQueries({ queryKey: ["admin-clients"] });
    },
    onError: (e: Error) => toastError(e),
  });

  return (
    <div className="rounded-lg border p-4 text-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="font-medium">Test Record</div>
          <p className="mt-1 text-xs text-muted-foreground">
            Test records are hidden from standard admin rollups by default. 
            Enable this for QA, internal, or rehearsal accounts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={org.is_test_record ? "default" : "outline"}
            size="sm"
            disabled={m.isPending}
            onClick={() => m.mutate(!org.is_test_record)}
          >
            {org.is_test_record ? "Flagged: Test" : "Flag as Test"}
          </Button>
        </div>
      </div>
    </div>
  );
}


/**
 * Client experience v2 switch (build spec v2, section 3.1). Staff only: the
 * server function checks platform staff, then writes with the server client
 * (signed-in users cannot write this column) and records an audit event.
 * Before migration 0021 is applied the column is absent from `org`, and the
 * switch says so instead of offering a toggle that would fail.
 */
function ClientExperienceToggle({ org }: { org: any }) {
  const qc = useQueryClient();
  const available = Object.prototype.hasOwnProperty.call(org, "client_experience_v2");
  const on = org.client_experience_v2 === true;
  const m = useMutation({
    mutationFn: (enabled: boolean) =>
      setClientExperienceFlag({ data: { orgId: org.id, enabled } }),
    onSuccess: (res) => {
      toast.success(
        res.v2
          ? "New client experience is on. The client sees it on their next page load."
          : "New client experience is off. The client is back on today's screens on their next page load.",
      );
      qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
      qc.invalidateQueries({ queryKey: ["client", "experience", org.id] });
    },
    onError: (e: Error) => toastError(e),
  });

  return (
    <div className="rounded-lg border p-4 text-sm" data-qa-section="client-experience-v2">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="font-medium">New client experience (beta)</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {available
              ? "Turns on the mission control look for everyone in this workspace. Same data and numbers; turning it off returns them to today's screens on their next page load. Every change is audited."
              : "Not available yet: the client experience migration (0021) has not been applied to the database."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={on ? "default" : "outline"}
            size="sm"
            role="switch"
            aria-checked={on}
            aria-label="New client experience (beta)"
            disabled={!available || m.isPending}
            onClick={() => m.mutate(!on)}
            data-qa-action="toggle-client-experience-v2"
          >
            {m.isPending ? "Saving…" : on ? "On" : "Off"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Contacts tab ──────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ContactsTab({ org, members }: { org: any; members: any[] }) {
  const primary = {
    name: org.primary_contact_name as string | null,
    email: org.primary_contact_email as string | null,
    phone: org.phone as string | null,
  };
  return (
    <section className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">
          Primary contact
        </div>
        {primary.name || primary.email || primary.phone ? (
          <div className="mt-2 grid gap-1 text-sm">
            <div className="font-medium">{primary.name ?? "—"}</div>
            {primary.email && (
              <a href={`mailto:${primary.email}`} className="text-primary hover:underline">
                {primary.email}
              </a>
            )}
            {primary.phone && <div className="text-muted-foreground">{primary.phone}</div>}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No primary contact set. Edit on the Company tab.
          </p>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <header className="border-b px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Team members with email ({members.filter((m) => m.profiles?.email).length})
        </header>
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {members
              .filter((m) => m.profiles?.email)
              .map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2">{m.profiles?.full_name ?? "—"}</td>
                  <td className="px-3 py-2">
                    <a
                      href={`mailto:${m.profiles.email}`}
                      className="text-primary hover:underline"
                    >
                      {m.profiles.email}
                    </a>
                  </td>
                  <td className="px-3 py-2">{humanizeCode(m.role)}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">
                    {humanizeCode(m.status)}
                  </td>
                </tr>
              ))}
            {members.filter((m) => m.profiles?.email).length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                  No team contacts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── Notes tab ─────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function NotesTab({ org }: { org: any }) {
  const qc = useQueryClient();
  const [text, setText] = useState<string>(org.internal_notes ?? "");
  useEffect(() => setText(org.internal_notes ?? ""), [org.id, org.updated_at]);

  const m = useMutation({
    mutationFn: () =>
      updateClientNotes({ data: { id: org.id, internal_notes: text } }),
    onSuccess: async () => {
      toast.success("Notes saved");
      await qc.invalidateQueries({ queryKey: ["admin-client", org.id] });
    },
    onError: (e: Error) => toastError(e),
  });

  const dirty = (text ?? "") !== (org.internal_notes ?? "");

  return (
    <section className="space-y-3">
      <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
        Internal notes are never visible to the client. Use for context, escalation info,
        and ops history.
      </div>
      <Textarea
        rows={14}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add notes for the platform team…"
        data-qa-action="client-notes-editor"
      />
      <div className="flex items-center gap-2">
        <Button
          disabled={!dirty || m.isPending}
          onClick={() => m.mutate()}
          data-qa-action="save-notes"
        >
          {m.isPending ? "Saving…" : "Save notes"}
        </Button>
        {dirty && (
          <button
            className="text-xs text-muted-foreground hover:underline"
            onClick={() => setText(org.internal_notes ?? "")}
          >
            Discard changes
          </button>
        )}
      </div>
    </section>
  );
}

// ── Documents tab ─────────────────────────────────────────────────────────
function DocumentsTab({ id, parsedCvCount }: { id: string; parsedCvCount?: number }) {
  const { data } = useSuspenseQuery({
    queryKey: ["admin-client-documents", id],
    queryFn: () => getClientDocuments({ data: { id, limit: 100 } }),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (data ?? []) as any[];
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <header className="flex items-center justify-between border-b px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <span>Documents linked to this client&apos;s candidates ({rows.length})</span>
        {parsedCvCount !== undefined && (
          <span>Total parsed CVs: {parsedCvCount.toLocaleString(APP_LOCALE)}</span>
        )}
      </header>
      <table className="w-full text-sm">
        <thead className="bg-muted/30 text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">File</th>
            <th className="px-3 py-2 font-medium">Candidate</th>
            <th className="px-3 py-2 font-medium">Type</th>
            <th className="px-3 py-2 font-medium tabular-nums">Size</th>
            <th className="px-3 py-2 font-medium">Uploaded</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((f) => (
            <tr key={f.id} className="hover:bg-muted/30">
              <td className="px-3 py-2">
                <div className="font-medium">{f.filename}</div>
                <div className="text-[10px] text-muted-foreground">
                  {humanizeCode(f.file_status)}
                </div>
              </td>
              <td className="px-3 py-2">
                {f.candidate_profiles?.full_name ?? "—"}
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {f.mime_type ?? "—"}
              </td>
              <td className="px-3 py-2 tabular-nums text-xs text-muted-foreground">
                {f.size ? `${(Number(f.size) / 1024).toFixed(0)} KB` : "—"}
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {formatDate(f.created_at)}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                No documents uploaded by this client's candidates yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// ── Messages tab (pointer view; full thread lives in workspace) ──────────
function MessagesTab({ orgId }: { orgId: string }) {
  return (
    <section className="space-y-3">
      <div className="rounded-lg border bg-card p-6 text-sm">
        <div className="flex items-start gap-3">
          <MessagesSquare className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div>
            <h2 className="font-semibold">Messages</h2>
            <p className="mt-1 text-muted-foreground">
              Client conversations live inside the workspace so context, candidates, and
              positions stay linked. You can read and reply to all client threads from the
              global Comms center.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              asChild
            >
              <Link
                to="/admin/messages"
              >
                Open Comms center <MessagesSquare className="ml-2 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Shares tab ─────────────────────────────────────────────────────────────
function SharesTab({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery({
    queryKey: ["admin-client-shares", orgId],
    queryFn: () => listShortlistShares({ data: { orgId } }),
  });
  const rows = data ?? [];

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <header className="border-b px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Shortlist Share Links ({rows.length})
      </header>
      <table className="w-full text-sm">
        <thead className="bg-muted/30 text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Title / Position</th>
            <th className="px-3 py-2 font-medium">Candidates</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Created</th>
            <th className="px-3 py-2 font-medium text-right">Activity</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((s) => (
            <tr key={s.id} className="hover:bg-muted/30">
              <td className="px-3 py-2">
                <div className="font-medium">{s.title || "Untitled Share"}</div>
                <div className="text-[10px] text-muted-foreground">
                  {s.position?.title || "No position linked"}
                </div>
              </td>
              <td className="px-3 py-2 tabular-nums">{s.candidate_count}</td>
              <td className="px-3 py-2">
                <Badge
                  variant={s.status === "active" ? "default" : "secondary"}
                  className="capitalize"
                >
                  {humanizeCode(s.status)}
                </Badge>
                {s.revoked_at && (
                  <div className="text-[9px] mt-0.5 text-muted-foreground">
                    Revoked at {formatDate(s.revoked_at)}
                  </div>
                )}
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {formatDate(s.created_at)}
              </td>
              <td className="px-3 py-2 text-right">
                <div className="text-xs">{s.view_count} views</div>
                {s.last_viewed_at && (
                  <div className="text-[10px] text-muted-foreground">
                    Last: {formatDate(s.last_viewed_at)}
                  </div>
                )}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                No share links created by this client yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// ── Talent Memory tab ──────────────────────────────────────────────────────
function TalentMemoryTab({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery({
    queryKey: ["admin-client-talent-memory", orgId],
    queryFn: () => listSilverMedalists({ data: { orgId, status: "all" } }),
  });
  const rows = data.memories ?? [];

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <header className="border-b px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Talent Memory / Silver Medalists ({rows.length})
      </header>
      <table className="w-full text-sm">
        <thead className="bg-muted/30 text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Candidate</th>
            <th className="px-3 py-2 font-medium">Note</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Added</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((m) => (
            <tr key={m.id} className="hover:bg-muted/30">
              <td className="px-3 py-2">
                <div className="font-medium">{m.candidate.display_name}</div>
                <div className="text-[10px] text-muted-foreground line-clamp-1">
                  {m.headline_snapshot || m.role_title_snapshot || "No title recorded"}
                </div>
              </td>
              <td className="px-3 py-2">
                <div className="text-xs line-clamp-2 max-w-xs">{m.reason_notes || "—"}</div>
              </td>
              <td className="px-3 py-2">
                <Badge
                  variant={m.status === "active" ? "default" : "secondary"}
                  className="capitalize"
                >
                  {humanizeCode(m.status)}
                </Badge>
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {formatDate(m.tagged_at)}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                No talent memory entries recorded by this client yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
