import { SiteShell } from "@/components/marketing/site-shell";

export function PrivateLinkUnavailable() {
  return <SiteShell hideLinkHub hideClosingBand><div className="mx-auto max-w-2xl px-4 py-20 text-center">
    <h1 className="text-2xl font-semibold">This link is no longer available</h1>
    <p className="mt-3 text-muted-foreground">Please contact the person who shared it with you for an updated link.</p>
  </div></SiteShell>;
}

export const privateRoleHead = () => ({
  meta: [
    { title: "Private application · TaaSFlow" },
    { name: "description", content: "Apply privately to a role shared with you." },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ],
});
