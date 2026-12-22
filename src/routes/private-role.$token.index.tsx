import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getPrivatePosition } from "@/lib/jobs/private-links.functions";
import { CandidateRoleDetail } from "@/components/jobs/job-detail-page";
import { PrivateLinkUnavailable, privateRoleHead } from "@/components/jobs/private-link-unavailable";

export const Route = createFileRoute("/private-role/$token/")({
  loader: async ({ context, params }) => {
    const pos = await context.queryClient.fetchQuery({ queryKey: ["private-position", params.token], queryFn: () => getPrivatePosition({ data: { token: params.token } }), staleTime: 0 });
    if (!pos) throw notFound();
  },
  head: privateRoleHead,
  notFoundComponent: PrivateLinkUnavailable,
  errorComponent: PrivateLinkUnavailable,
  component: PrivateRole,
});

function PrivateRole() {
  const { token } = Route.useParams();
  const { data: pos } = useSuspenseQuery({ queryKey: ["private-position", token], queryFn: () => getPrivatePosition({ data: { token } }), staleTime: 0, refetchOnMount: "always" });
  return pos ? <CandidateRoleDetail pos={pos} privateToken={token} /> : <PrivateLinkUnavailable />;
}
