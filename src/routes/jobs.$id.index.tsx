import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";
import { useEffect } from "react";
import { track } from "@/lib/candidate/funnel-events.functions";
import { deviceBucket } from "@/lib/candidate/funnel-events";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getPositionClosure, getPublicPosition, listPublicPositions } from "@/lib/jobs.functions";
import { buildJobPostingJsonLd } from "@/lib/marketing/job-posting-schema";
import { PUBLIC_FIELD_NAMES, publicHeading } from "@/lib/positions/field-registry";
import { buildJobSlug, extractJobUuid, isUuid } from "@/lib/marketing/job-slug";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/marketing/site-shell";
import { VideoPromptQuote } from "@/components/candidate/video-prompt-quote";
import { parseJobDescription, jobDescriptionSummary, isMetaHeaderLine } from "@/lib/marketing/job-description";
import { InlineFormattedText } from "@/components/ui/inline-formatted-text";
import {
  NOT_SPECIFIED,
  RANGE_ON_CALL,
  resolveWorkArrangement,
  type PublicJobFacts,
} from "@/lib/jobs/public-facts";
import {
  APPLY_STEPS,
  EFFORT_DEFAULT,
  applyEffortTimeClause,
} from "@/lib/jobs/apply-effort";

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  Clock,
  ListOrdered,
  MapPin,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";



import { CandidateRoleDetail, ClosedRole, JobDetailPending } from "@/components/jobs/job-detail-page";

export const Route = createFileRoute("/jobs/$id/")({
  loader: async ({ context, params }) => {
    // Support both slugged (`title-uuid`) and bare UUID URLs. The DB
    // lookup always uses the trailing UUID; a bare-UUID visit 301s
    // to the canonical slugged URL for SEO consolidation.
    const uuid = extractJobUuid(params.id);
    // No uuid in the URL means no role: 404, not a validator error (500).
    if (!isUuid(uuid)) throw notFound();
    const data = await context.queryClient.ensureQueryData({
      queryKey: ["public-position", uuid],
      queryFn: () => getPublicPosition({ data: { id: uuid } }),
    });
    if (!data) {
      // The role may simply be over rather than missing — say so plainly.
      const closure = await getPositionClosure({ data: { id: uuid } });
      if (closure) {
        const others = await context.queryClient
          .ensureQueryData({
            queryKey: ["public-positions"],
            queryFn: () => listPublicPositions(),
          })
          .catch(() => []);
        return { closed: closure, alternatives: (others ?? []).slice(0, 3) } as const;
      }
      throw notFound();
    }
    const canonicalParam = buildJobSlug(data);
    if (params.id !== canonicalParam) {
      throw redirect({
        to: "/jobs/$id",
        params: { id: canonicalParam },
        statusCode: 301,
      });
    }
    return { closed: null, position: data } as const;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Role not available — TaaSFlow" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    if (loaderData.closed) {
      const t = `${loaderData.closed.title} — no longer accepting applications · TaaSFlow`;
      return {
        meta: [
          { title: t },
          {
            name: "description",
            content: `This role at ${loaderData.closed.organization_name} is closed. Browse other open roles on the TaaSFlow job board.`,
          },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const pos = loaderData.position;
    if (!pos) return { meta: [{ title: "TaaSFlow job board" }] };
    // Titles and link previews name the employer in short; the role's own
    // first line, when it has one, is the summary people see with the link.
    const employer = pos.organization_title_name;
    const title = `${pos.title} — ${employer} · TaaSFlow`;
    const desc = pos.headline || jobDescriptionSummary(pos.description, 155);
    const canonical = `https://taasflow.com/jobs/${buildJobSlug(pos)}`;
    const image = pos.organization_logo_url;
    // A paused role, or one past its closing date, keeps a readable page but
    // takes no applications: it stays out of the index and advertises no
    // JobPosting (Google treats an open posting that cannot be applied to as
    // a policy violation). Only open roles are in /sitemap-jobs.xml.
    const open = pos.accepting_applications !== false;
    return {
      meta: [
        { title },
        ...(open ? [] : [{ name: "robots", content: "noindex, follow" }]),
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        { property: "og:url", content: canonical },
        { property: "og:site_name", content: "TaaSFlow" },
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts:
        pos.syndicate === false || !open
          ? []
          : [
              {
                type: "application/ld+json",
                children: JSON.stringify(
                  buildJobPostingJsonLd(
                    { ...pos, organization_name: pos.organization_title_name },
                    canonical,
                  ),
                ),
              },
            ],
    };
  },
  // A failed load shows one error card for the whole page — never a partial
  // job with some facts missing, which reads as "the employer withheld this".
  errorComponent: makeRouteErrorComponent("public", "src/routes/jobs.$id.index.tsx"),
  pendingComponent: () => (
    // Bounded — see route-pending.tsx (audit 1 Sep, F11).
    <SkeletonTimeout>
      <JobDetailPending />
    </SkeletonTimeout>
  ),

  notFoundComponent: () => (
    <SiteShell>
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold">We couldn't find that role</h1>
        <p className="mt-3 text-muted-foreground">
          The link may be wrong or the listing may have been removed. The job board has every
          role that's open right now.
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link to="/jobs">Browse open roles</Link>
          </Button>
        </div>
      </div>
    </SiteShell>
  ),
  component: JobDetail,
});

function JobDetail() {
  const loaderData = Route.useLoaderData();
  const { id: rawId } = Route.useParams();
  const id = extractJobUuid(rawId);
  const { data: fetched } = useSuspenseQuery({
    queryKey: ["public-position", id],
    queryFn: () => getPublicPosition({ data: { id } }),
  });
  useEffect(() => {
    track("job_viewed", { position_id: id, device: deviceBucket(window.innerWidth) });
  }, [id]);
  if (loaderData.closed) {
    return (
      <ClosedRole closure={loaderData.closed} alternatives={loaderData.alternatives ?? []} />
    );
  }
  const pos = fetched;
  if (!pos) return null;

  return <CandidateRoleDetail pos={pos} />;
}
