import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getPrivatePosition } from "@/lib/jobs/private-links.functions";
import { APPLY_STEPS } from "@/lib/jobs/apply-effort";
import { CandidateApplyPage } from "@/components/jobs/job-apply-page";
import { PrivateLinkUnavailable, privateRoleHead } from "@/components/jobs/private-link-unavailable";

export const Route = createFileRoute("/private-role/$token/apply")({
  validateSearch: (search: Record<string, unknown>): { step?: number; q?: number } => ({
    ...(search["step"] == null ? {} : { step: Number(search["step"]) || 1 }),
    ...(search["q"] == null ? {} : { q: Number(search["q"]) || 1 }),
  }),
  loader: async ({ context, params }) => {
    const pos = await context.queryClient.fetchQuery({ queryKey: ["private-position", params.token], queryFn: () => getPrivatePosition({ data: { token: params.token } }), staleTime: 0 });
    if (!pos?.accepting_applications) throw notFound();
  },
  head: privateRoleHead,
  notFoundComponent: PrivateLinkUnavailable,
  errorComponent: PrivateLinkUnavailable,
  component: PrivateApply,
});

function PrivateApply() {
  const { token } = Route.useParams();
  const { step, q } = Route.useSearch();
  const { data: pos } = useSuspenseQuery({ queryKey: ["private-position", token], queryFn: () => getPrivatePosition({ data: { token } }), staleTime: 0, refetchOnMount: "always" });
  return pos?.accepting_applications ? <CandidateApplyPage pos={pos} rawId={pos.id} privateToken={token} {...(step === undefined ? {} : { stepParam: Math.min(APPLY_STEPS, Math.max(1, Math.trunc(step))) })} {...(q === undefined ? {} : { qParam: Math.max(1, Math.trunc(q)) })} /> : <PrivateLinkUnavailable />;
}
