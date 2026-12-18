import { Link } from "@tanstack/react-router";
import { Card } from "./card";
import { StatusPill } from "./status-pill";
import { StageBar } from "./stage-bar";
import { ButtonLink } from "./buttons";
import { UnicornMarker } from "@/components/unicorn-marker";
import type { ReactNode } from "react";
import type { RoleCardModel } from "@/lib/client/mission-role-card";

/**
 * One role on the mission control home. Every value comes from roleCardModel,
 * which reads whats_next and (when loaded) getOutreachSpine. Nothing here
 * counts or decides anything.
 */
export function MissionRoleCard({
  model,
  extraAction,
}: {
  model: RoleCardModel;
  /** A second control under the main button (Restore on an archived role). */
  extraAction?: ReactNode;
}) {
  return (
    <Card
      emphasis={model.emphasis}
      className="relative flex h-full flex-col gap-3 p-4 transition-shadow hover:shadow-md sm:p-5"
      aria-label={model.title}
      data-role-card="true"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold leading-snug" style={{ color: "var(--mc-text)" }}>
          {/* The whole card opens the role page: the title's link stretches
              over the card; the action below sits above it. */}
          <Link
            to="/client/positions/$id"
            params={{ id: model.positionId }}
            className="after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[color:var(--mc-blue)]"
            data-role-card-link="true"
          >
            {model.title}
          </Link>
        </h3>
        {model.pill ? <StatusPill tone={model.pill.tone}>{model.pill.text}</StatusPill> : null}
      </div>
      {model.stage ? (
        <StageBar
          index={model.stage.index}
          count={model.stage.count}
          inactive={model.stage.inactive}
          tone={model.stage.tone}
        />
      ) : null}
      {model.big ? (
        <p className="flex items-baseline gap-2">
          <span className="mc-num text-3xl font-semibold leading-none">{model.big.value}</span>
          <span className="text-sm" style={{ color: "var(--mc-text-2)" }}>
            {model.big.label}
          </span>
        </p>
      ) : null}
      {model.topFit ? (
        <p
          className="text-sm font-medium"
          style={{ color: "var(--mc-text-2)" }}
          title="The highest fit score among candidates still in play for this role"
        >
          Top fit <span className="mc-num">{model.topFit.score}</span>
          <UnicornMarker unicorn={model.topFit.unicorn} />
        </p>
      ) : null}
      {model.sentence ? (
        <p className="text-sm" style={{ color: "var(--mc-muted)" }}>
          {model.sentence}
        </p>
      ) : null}
      <div className="relative z-10 mt-auto pt-1">
        {/* Secondary: the page's one main button is the briefing's. */}
        <ButtonLink
          variant="secondary"
          to={model.button.to}
          params={model.button.params}
          search={model.button.search}
          block
        >
          {model.button.label}
        </ButtonLink>
        {extraAction ? <div className="mt-2">{extraAction}</div> : null}
      </div>
    </Card>
  );
}
