import type { ReactNode } from "react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarOrb, type OrbState } from "@/components/client/mission/radar-orb";

/**
 * One short Deep Search Radar line at the top of an account page (review 3,
 * wave 2: Setup, Plan & billing, Notifications). A small orb and one sentence
 * built from data the page already has. Switch on only: with the workspace's
 * new look off it renders nothing, so the page stays exactly as it was.
 */
export function RadarLine({
  children,
  state = "idle",
  testId,
}: {
  children: ReactNode;
  state?: OrbState;
  testId?: string;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return null;
  return <RadarLineView state={state} testId={testId}>{children}</RadarLineView>;
}

export function RadarLineView({
  children,
  state = "idle",
  testId,
}: {
  children: ReactNode;
  state?: OrbState;
  testId?: string;
}) {
  return (
    <div
      className="mc-card mc-radar-line flex items-center gap-3 px-4 py-3"
      data-testid={testId ?? "radar-line"}
    >
      {/* Spec 1 "Reuse": the Radar line orb is 48px on every page. */}
      <RadarOrb size={48} state={state} />
      <p className="min-w-0 text-sm" style={{ color: "var(--mc-text-2)" }}>
        {children}
      </p>
    </div>
  );
}
