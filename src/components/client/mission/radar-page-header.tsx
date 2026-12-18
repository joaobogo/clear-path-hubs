import type { ReactNode } from "react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { RadarLineView } from "@/components/client/mission/radar-line";
import type { OrbState } from "@/components/client/mission/radar-orb";

/**
 * The one page header (review 18 Dec, ranked change 10): eyebrow
 * "DEEP SEARCH RADAR · <PAGE>", the page's H1, and one Radar line built from
 * data the page already has. Switch on only: with the workspace's new look
 * off it renders `classic`, so the page is exactly as before.
 *
 * `line` is optional (a page without a true sentence to say shows none, rather
 * than a made-up one); `lineOrb={false}` swaps the line's orb for a plain dot
 * when the page shows its own orb (an empty state), so a screen never has two.
 */
export function RadarPageHeader({
  classic,
  ...props
}: RadarPageHeaderProps & { classic: ReactNode }) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return <RadarPageHeaderView {...props} />;
}

export type RadarPageHeaderProps = {
  /** After "Deep Search Radar · ", e.g. "Messages". Shown in capitals. */
  eyebrow: string;
  title: ReactNode;
  line?: ReactNode;
  lineState?: OrbState;
  lineOrb?: boolean;
  lineTestId?: string;
  /** Page actions, on the right of the title. */
  actions?: ReactNode;
  /** Anything that belongs under the line (a short note, a sheet trigger). */
  children?: ReactNode;
  testId?: string;
  className?: string;
};

export function RadarPageHeaderView({
  eyebrow,
  title,
  line,
  lineState = "idle",
  lineOrb = true,
  lineTestId,
  actions,
  children,
  testId,
  className,
}: RadarPageHeaderProps) {
  return (
    <header
      className={className ? `mc-page-header ${className}` : "mc-page-header"}
      data-testid={testId ?? "radar-page-header"}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mc-eyebrow">Deep Search Radar · {eyebrow}</p>
          <h1 className="mc-page-header__title">{title}</h1>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {line ? (
        lineOrb ? (
          <RadarLineView state={lineState} testId={lineTestId}>
            {line}
          </RadarLineView>
        ) : (
          <div
            className="mc-card mc-radar-line flex items-center gap-3 px-4 py-3"
            data-testid={lineTestId ?? "radar-line"}
          >
            <span className="mc-radar-line__dot" aria-hidden="true" />
            <p className="min-w-0 text-sm" style={{ color: "var(--mc-text-2)" }}>
              {line}
            </p>
          </div>
        )
      ) : null}
      {children}
    </header>
  );
}
