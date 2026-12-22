import { createFileRoute, Link, redirect, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { getPublicPosition } from "@/lib/jobs.functions";
import { extractJobUuid, isUuid } from "@/lib/marketing/job-slug";
import { APPLY_STEPS } from "@/lib/jobs/apply-effort";
import { Button } from "@/components/ui/button";
import { CandidateApplyPage } from "@/components/jobs/job-apply-page";

export const Route = createFileRoute("/jobs/$id/apply")({
  // The step lives in the URL so the browser back button walks back through
  // the flow instead of leaving it — the component stays mounted, so nothing
  // the candidate typed (or attached) is lost.
  validateSearch: (search: Record<string, unknown>): { step?: number; q?: number } => {
    const clamp = (raw: unknown, max: number) => {
      const n = Number(raw);
      return Number.isFinite(n) ? Math.min(max, Math.max(1, Math.trunc(n))) : 1;
    };
    return { step: clamp(search.step, APPLY_STEPS), q: clamp(search.q, 99) };
  },
  loader: async ({ context, params }) => {

    const uuid = extractJobUuid(params.id);
    // No uuid in the URL means no role: 404, not a validator error (500).
    if (!isUuid(uuid)) throw notFound();
    const data = await context.queryClient.ensureQueryData({
      queryKey: ["public-position", uuid],
      queryFn: () => getPublicPosition({ data: { id: uuid } }),
    });
    if (!data) throw notFound();
    // Paused roles keep a readable listing but must not accept applications.
    if (!data.accepting_applications) {
      throw redirect({ to: "/jobs/$id", params: { id: params.id } });
    }
    return data;
  },
  head: ({ loaderData }) => {
    const t = loaderData ? `Apply — ${loaderData.title}` : "Apply — TaaSFlow";
    return {
      meta: [
        { title: `${t} · TaaSFlow` },
        { name: "robots", content: "noindex" },
        { name: "description", content: "Submit your application in a few minutes." },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="p-16 text-center">
      <h1 className="text-2xl font-semibold">This role is no longer accepting applications.</h1>
      <div className="mt-6">
        <Button asChild><Link to="/jobs">Browse open roles</Link></Button>
      </div>
    </div>
  ),
  component: ApplyPage,
  errorComponent: makeRouteErrorComponent("public", "jobs.$id.apply"),
});

function ApplyPage() {
  const { id: rawId } = Route.useParams();
  const { step, q } = Route.useSearch();
  const id = extractJobUuid(rawId);
  const { data: pos } = useSuspenseQuery({ queryKey: ["public-position", id], queryFn: () => getPublicPosition({ data: { id } }) });
  return pos ? <CandidateApplyPage pos={pos} rawId={rawId} {...(step === undefined ? {} : { stepParam: step })} {...(q === undefined ? {} : { qParam: q })} /> : null;
}
