import { createFileRoute, Link } from "@tanstack/react-router";
import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getConversation } from "@/lib/conversations.functions";
import { getClientContext } from "@/lib/client-context.functions";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { useSupportView } from "@/lib/support-view";
import { ConversationThread } from "@/components/comms/conversation-thread";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Briefcase, User } from "lucide-react";
import { QueryErrorCard } from "@/components/client/query-error";
import { useDetailCrumb } from "@/lib/workspace/crumb-label";
import { conversationSubtitle } from "@/lib/conversations/display";

export const Route = createFileRoute("/_authenticated/client/conversations/$conversationId")({
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.conversations.$conversationId.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  head: () => ({
    meta: [
      { title: "Conversation · Client workspace" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content: "A single threaded conversation scoped to one role or candidate.",
      },
    ],
  }),
  component: ConversationDetail,
});

function ConversationDetail() {
  const { conversationId } = Route.useParams();
  const orgSearch = useClientOrgSearch();
  const support = useSupportView();
  const loadFn = useServerFn(getConversation);
  const ctxFn = useServerFn(getClientContext);

  const convoQuery = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => loadFn({ data: { conversationId } }),
  });
  const data = convoQuery.data;
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const ctx = ctxQuery.data;

  const isViewer = ctx?.active?.role === "client_viewer";
  const canPost = !support.readOnly && !isViewer;
  const convo = data?.conversation;
  const subtitle = conversationSubtitle(convo?.subject, convo?.context_label);
  // Breadcrumb: the thread/role name, never the raw conversation uuid.
  useDetailCrumb(convo?.subject ?? convo?.context_label ?? null);

  return (
    // data-mc-surface: Wave 1 paint (mission-control.css); inert with the new look off.
    <div className="space-y-4" data-mc-surface="thread">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link
              to="/client/conversations"
              search={orgSearch ? { org: orgSearch } : undefined}
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> All conversations
            </Link>
          </Button>
          <h1 className="truncate text-xl font-semibold">{convo?.subject ?? "Conversation"}</h1>
          {/* The role title once, not twice: a role thread's label is its title. */}
          {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {convo?.scope === "position" && convo.position_id && (
          <Button asChild variant="outline" size="sm">
            <Link
              to="/client/positions/$id"
              params={{ id: convo.position_id }}
              search={orgSearch ? { org: orgSearch } : undefined}
            >
              <Briefcase className="mr-2 h-4 w-4" /> Open role
            </Link>
          </Button>
        )}
        {convo?.scope === "candidate" && convo.candidate_match_id && (
          <Button asChild variant="outline" size="sm">
            <Link
              to="/client/candidates/$id"
              params={{ id: convo.candidate_match_id }}
              search={orgSearch ? { org: orgSearch } : undefined}
            >
              <User className="mr-2 h-4 w-4" /> Open candidate
            </Link>
          </Button>
        )}
      </div>

      {convoQuery.isError ? (
        <QueryErrorCard
          title="We couldn't load this conversation"
          error={convoQuery.error}
          onRetry={() => convoQuery.refetch()}
          retrying={convoQuery.isFetching}
        />
      ) : ctxQuery.isError ? (
        <QueryErrorCard
          title="We couldn't load your workspace"
          error={ctxQuery.error}
          onRetry={() => ctxQuery.refetch()}
          retrying={ctxQuery.isFetching}
        />
      ) : (
        <ConversationThread
          conversationId={conversationId}
          canPost={canPost}
          heightClass="h-[calc(100dvh-19rem)] md:h-[calc(100dvh-16rem)]"
        />
      )}
    </div>
  );
}
