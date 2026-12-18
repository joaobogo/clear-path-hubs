import { makeRouteErrorComponent, makeRouteNotFoundComponent } from "@/components/workspace/route-states";
import { createFileRoute } from "@tanstack/react-router";
import { OnboardingWizard } from "@/components/client/onboarding/onboarding-wizard";
import {
  ONBOARDING_STEPS,
  ONBOARDING_TOTAL_MINUTES,
  formatMinutes,
} from "@/lib/onboarding/onboarding-steps";

export const Route = createFileRoute("/_authenticated/client/onboarding")({
  head: () => ({
    meta: [
      { title: "Set up · Client workspace" },
      {
        name: "description",
        content:
          "Configure your workspace, first role, requirements, scoring weights, agent level and oversight gates in one guided sequence.",
      },
      { property: "og:title", content: "Set up your hiring system — TaaSFlow" },
      {
        property: "og:description",
        content:
          "Ten guided steps that configure your hiring system, from workspace to first search.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.onboarding.tsx"),
  notFoundComponent: makeRouteNotFoundComponent("client"),
  component: OnboardingPage,
});

function OnboardingPage() {
  return (
    // Same container as the Account page (max-w-6xl, same padding), so moving
    // between the Account tabs and Setup does not shift the page sideways
    // (review 3, wave 2). data-mc-surface: the Radar checklist look with the
    // new look on (mission-control.css); inert with it off.
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6" data-mc-surface="setup">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Set up your hiring system</h1>
        <p className="max-w-2xl text-muted-foreground">
          {ONBOARDING_STEPS.length} steps, {formatMinutes(ONBOARDING_TOTAL_MINUTES)} in total.
          Everything saves as you go, so you can stop at any point and continue later.
        </p>
      </header>
      <OnboardingWizard />
    </div>
  );
}
