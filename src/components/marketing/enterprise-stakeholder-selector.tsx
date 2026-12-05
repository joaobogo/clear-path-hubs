import * as React from "react";
import { Briefcase, Users, Calculator, ShieldCheck, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAKEHOLDERS, type StakeholderKey } from "@/content/stakeholders";

const ICONS: Record<StakeholderKey, LucideIcon> = {
  ta: Briefcase,
  hm: Users,
  finance: Calculator,
  procurement: ShieldCheck,
};

export function EnterpriseStakeholderSelector() {
  const [active, setActive] = React.useState<StakeholderKey>("ta");
  // Panels slide in only after the visitor switches; first paint is static.
  const [switched, setSwitched] = React.useState(false);
  const choose = (key: StakeholderKey) => {
    setSwitched(true);
    setActive(key);
  };

  return (
    <div>
      {/* Tab bar */}
      <div role="tablist" aria-label="Choose a stakeholder" className="flex flex-wrap gap-2">
        {STAKEHOLDERS.map((s) => {
          const Icon = ICONS[s.key];
          const selected = s.key === active;
          return (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`stakeholder-panel-${s.key}`}
              id={`stakeholder-tab-${s.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => choose(s.key)}
              onKeyDown={(e) => {
                const i = STAKEHOLDERS.findIndex((x) => x.key === s.key);
                const next =
                  e.key === "ArrowRight"
                    ? STAKEHOLDERS[(i + 1) % STAKEHOLDERS.length]
                    : e.key === "ArrowLeft"
                      ? STAKEHOLDERS[(i - 1 + STAKEHOLDERS.length) % STAKEHOLDERS.length]
                      : null;
                if (next) {
                  e.preventDefault();
                  choose(next.key);
                  document.getElementById(`stakeholder-tab-${next.key}`)?.focus();
                }
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition",
                selected
                  ? "border-[color:var(--brand-navy)] bg-[color:var(--blue-600)] text-white"
                  : "border-[color:var(--brand-navy)]/15 bg-white text-[color:var(--brand-navy)]/80 hover:bg-[color:var(--brand-navy)]/[0.04]",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span>{s.role}</span>
            </button>
          );
        })}
      </div>

      {/* Panels: all rendered in the server HTML; inactive ones carry `hidden`. */}
      {STAKEHOLDERS.map((current) => (
        <div
          key={current.key}
          id={`stakeholder-panel-${current.key}`}
          role="tabpanel"
          aria-labelledby={`stakeholder-tab-${current.key}`}
          hidden={current.key !== active}
          className={cn(
            "mt-6 grid gap-6 rounded-2xl border border-[color:var(--brand-navy)]/12 bg-white p-6 lg:grid-cols-[1.15fr_1fr] lg:p-8 [&[hidden]]:hidden",
            switched && current.key === active && "stakeholder-panel-in",
          )}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
              {current.role}
            </p>
            <h3 className="mt-2 font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-3xl">
              {current.title}
            </h3>
            <p className="mt-3 text-[color:var(--brand-navy)]/80">{current.headline}</p>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-navy)]/80">
              What matters to this role
            </p>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {current.priorities.map((p) => (
                <li
                  key={p}
                  className="flex items-start gap-2 text-sm text-[color:var(--brand-navy)]/80"
                >
                  <span
                    aria-hidden
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--blue-600)]"
                  />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-[color:var(--brand-navy)]/10 bg-[color:var(--brand-cream)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-navy)]/80">
                What they see in the workspace
              </p>
              <p className="mt-1.5 text-sm text-[color:var(--brand-navy)]/80">{current.view}</p>
            </div>

            <div className="rounded-xl border border-[color:var(--brand-navy)]/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-navy)]/80">
                Why it holds up under scrutiny
              </p>
              <ul className="mt-2 space-y-1.5">
                {current.proof.map((p) => (
                  <li key={p} className="text-sm text-[color:var(--brand-navy)]/80">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
