import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarPageHeaderView } from "./radar-page-header";

/**
 * My profile and Privacy & settings for a client whose workspace has the new
 * look (review 18 Dec, round 3: "column misaligned 343 vs 312 px, no Radar
 * line"). With the switch on the page uses the same frame as Overview,
 * Messages and Account (max-w-6xl, the same padding, so the same left edge)
 * with the cards in a readable column on that edge, and the one Radar header.
 * With it off (and for candidates and staff, who never have the switch) each
 * renders `classic` exactly as before.
 */
export function PersonalPageFrame({
  surface,
  classicClassName,
  children,
}: {
  surface: "profile" | "privacy";
  classicClassName: string;
  children: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  return (
    <PersonalPageFrameView v2={v2} surface={surface} classicClassName={classicClassName}>
      {children}
    </PersonalPageFrameView>
  );
}

export function PersonalPageFrameView({
  v2,
  surface,
  classicClassName,
  children,
}: {
  v2: boolean;
  surface: "profile" | "privacy";
  classicClassName: string;
  children: ReactNode;
}) {
  if (!v2) {
    return (
      // data-mc-surface: inert unless a client workspace with the new look
      // wraps the page (mission-control.css).
      <div className={classicClassName} data-mc-surface={surface}>
        {children}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8" data-mc-surface={surface}>
      <div className="max-w-3xl space-y-5" data-personal-column>
        {children}
      </div>
    </div>
  );
}

/** The Radar header for these pages; `classic` with the new look off. */
export function PersonalPageHeader({
  eyebrow,
  title,
  line,
  actions,
  classic,
}: {
  eyebrow: string;
  title: string;
  line: ReactNode | null;
  actions?: ReactNode;
  classic: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return (
    <RadarPageHeaderView
      eyebrow={eyebrow}
      title={title}
      line={line}
      actions={actions}
      lineTestId={`${eyebrow.toLowerCase().replace(/[^a-z]+/g, "-")}-radar-line`}
    />
  );
}

/** "Signed in as rita@example.com · your team sees you as Rita Sequeira". */
export function profileRadarText(input: {
  email: string | null | undefined;
  name: string | null | undefined;
}): string | null {
  const email = input.email?.trim();
  const name = input.name?.trim();
  if (!email && !name) return null;
  if (!email) return `Your team sees you as ${name}.`;
  return name
    ? `Signed in as ${email} · your team sees you as ${name}`
    : `Signed in as ${email}`;
}

/** One calm sentence for Privacy & settings, from the signed-in email. */
export function privacyRadarText(email: string | null | undefined): string {
  const e = email?.trim();
  return e
    ? `Signed in as ${e}. Change your password, sign out of other devices or ask for a copy of your data here.`
    : "Change your password, sign out of other devices or ask for a copy of your data here.";
}

/**
 * Privacy & settings, for a client: where their name and sign-in email live.
 * Review 18 Dec, round 3: with the new look this sat as a second banner under
 * the Radar line (two stacked banners), with an underlined link. With the new
 * look it is part of the one Radar line (PrivacyRadarLine); with it off, the
 * note renders as before.
 */
export function PrivacyProfileNote() {
  const v2 = useClientExperienceV2();
  if (v2) return null;
  return (
    <p className="rounded-lg border bg-card px-5 py-3 text-sm text-muted-foreground">
      Your name and sign-in email are on{" "}
      <Link to="/me/profile" className="font-medium text-foreground underline">
        My profile
      </Link>
      .
    </p>
  );
}

/** The Privacy Radar line, with the My profile pointer for a client (no underline). */
export function PrivacyRadarLine({ email, client }: { email: string | null; client: boolean }) {
  return (
    <>
      {privacyRadarText(email)}
      {client ? (
        <>
          {" "}Your name and sign-in email are on{" "}
          <Link to="/me/profile" className="mc-link-quiet font-medium">
            My profile
          </Link>
          .
        </>
      ) : null}
    </>
  );
}
