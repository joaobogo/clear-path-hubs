import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { createFileRoute, notFound, redirect, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PositionEditWizard } from "@/components/positions/PositionEditWizard";
import { getPositionForEdit } from "@/lib/position-edit.functions";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { isCompleteEditPayload } from "@/lib/positions/editor-baseline";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";

export const Route = createFileRoute("/_authenticated/client/positions/$id_/edit")({
  validateSearch: (search: Record<string, unknown>): { step?: number; fresh?: boolean } => {
    const raw = search.step ? Number(search.step) : undefined;
    const step = raw && raw >= 1 && raw <= 4 ? raw : undefined;
    // Set right after "New role": the screen is titled for creation, not editing.
    const fresh = search.fresh === true || search.fresh === "true" ? true : undefined;
    return { step, fresh };
  },


 loader: async ({ context, params, location }) => {
 let d;
 try {
  // Always the full saved role. ensureQueryData handed back whatever was
 // cached under this key, even stale, so the editor could open on an old or
 // incomplete copy (QA: after Restore, "Edit role" showed every field empty).
 // A cached payload is used only when it is the complete one for this role.
 const queryKey = ["client-position-edit", params.id] as const;
 const queryFn = () => getPositionForEdit({ data: { id: params.id } });
 const cached = context.queryClient.getQueryData(queryKey);
 if (!isCompleteEditPayload(cached, params.id)) context.queryClient.removeQueries({ queryKey, exact: true });
 // A copy fetched in the last few seconds (the hover preload just before the
 // click) is reused; anything older is read again.
 d = await context.queryClient.fetchQuery({ queryKey, queryFn, staleTime: 5_000 });
 if (d && !isCompleteEditPayload(d, params.id)) {
  context.queryClient.removeQueries({ queryKey, exact: true });
  d = await queryFn();
 }
 } catch (e) {
  // A seat without edit rights should still be able to open its own role:
  // fall back to the read-only role page instead of a permission wall.
  // Search params ride along — staff org-preview context lives there.
  const msg = e instanceof Error ? e.message.replace(/^Error: /, "") : "";
  if (msg.includes("forbidden")) {
   throw redirect({
    to: "/client/positions/$id",
    params: { id: params.id },
    search: location.search as Record<string, unknown>,
   });
  }
  throw e;
 }
 if (!d) throw notFound();
 return d;
 },
 notFoundComponent: () => (
 <div className="p-10 text-center text-muted-foreground">Role not found.</div>
 ),
 errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.positions.$id.edit.tsx"),
 head: () => ({ meta: [{ title: "Edit role · Client workspace" }] }),
 component: Page,
});

function Page() {
 const initial = Route.useLoaderData();
 const { step, fresh } = Route.useSearch();
 // Switch on: a submitted role goes to its launch sequence (spec 9C).
 const experienceV2 = useClientExperienceV2();
 return (
 <PositionEditWizard
 initial={initial}
 initialStep={step}
 mode={fresh ? "create" : "edit"}
 audience="client"

 returnTo={`/client/positions/${initial.id}`}
 submittedTo={experienceV2 ? `/client/positions/${initial.id}/launch` : undefined}
 radarGuide={experienceV2}
 invalidateKeys={[
  kpiCacheKeys.client.position(initial.id),
  kpiCacheKeys.client.positions(),
  kpiCacheKeys.client.positionEdit(initial.id),
  kpiCacheKeys.client.overview(),
 ]}
 />
 );
}
