import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { MissionControlScope } from "./mission-control-scope";
import { RadarOrb } from "./radar-orb";
import { ACTIVATION_HEADLINE, ACTIVATION_INTRO, ACTIVATION_LINE } from "@/lib/client/intake-v2";

/**
 * Screen 1 · Activation (spec 9 layout 1). An XL orb button "Activate", the
 * headline, one line and a sign-in link. Clicking reveals today's intake
 * (account fields first, exactly as the intake asks for them): the gate
 * holds no form state and submits nothing. Preview-only; see intake-v2.ts.
 */
export function ActivationGate(props: { children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(!!props.initiallyOpen);
  if (open) {
    return (
      <>
        <MissionControlScope>
          <div className="mc-card mb-5 flex items-center gap-3 p-4" data-testid="activation-intro">
            <RadarOrb size="S" state="working" />
            <p className="text-sm" style={{ color: "var(--mc-text)" }}>
              {ACTIVATION_INTRO}
            </p>
          </div>
        </MissionControlScope>
        {props.children}
      </>
    );
  }
  return (
    <MissionControlScope>
      <section
        className="mc-activation flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12 text-center"
        data-testid="activation-gate"
      >
        <RadarOrb size="XL" state="idle" label="ACTIVATE" asButton={{ label: "Activate", onClick: () => setOpen(true) }} />
        <h1 className="mc-display max-w-2xl text-3xl font-semibold sm:text-5xl" style={{ color: "var(--mc-text)" }}>
          {ACTIVATION_HEADLINE}
        </h1>
        <p className="max-w-xl text-base" style={{ color: "var(--mc-muted)" }}>
          {ACTIVATION_LINE}
        </p>
        <p className="text-sm" style={{ color: "var(--mc-muted)" }}>
          Already with us?{" "}
          <Link to="/login" className="font-semibold underline" style={{ color: "var(--mc-link)" }}>
            Sign in
          </Link>
        </p>
      </section>
    </MissionControlScope>
  );
}
