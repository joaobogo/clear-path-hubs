import { useId, useRef, useState, type FormEvent } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { RunActivatingOrb } from "@/components/client/mission/run-activating-orb";
import { CTA_RUN_ROLE, startHref } from "@/config/cta";
import { cleanRole, ROLE_INPUT_MAX } from "@/lib/marketing/role-input";
import { trackEvent } from "@/lib/tracking/pixels";
import { cn } from "@/lib/utils";
import { runButtonClass } from "@/components/system/run-button";

/**
 * RoleInput (The Run): "I'm hiring a …", a typed role, one button.
 * Submits on Enter and goes straight to the self-serve start (/start) with
 * the role carried as ?role= — no lead popup in between (first-time flow,
 * 17 Dec: the popup made visitors think they were done).
 *
 * The hand-over is one motion (18 Dec): /start is preloaded as soon as the
 * visitor touches the field, the button turns into a small Radar ball with
 * "Activating…", and a view transition grows that ball into the big one on
 * /start. Reduced motion: straight navigation, no pause.
 *
 * Sizes: "site" 68 high (hero, hub, industry pages), "closing" 84 (the
 * closing band). It reads the surface it sits on, so on the blue band the
 * field is white with a blue button.
 */
export function RoleInput({
  size = "site",
  defaultRole = "",
  source,
  suggestions,
  onRun,
  className,
}: {
  size?: "site" | "closing";
  defaultRole?: string;
  /** Where the input sits, for analytics (never the typed text). */
  source: string;
  /** Typical roles offered under the field. */
  suggestions?: readonly string[];
  /** Called with the cleaned role just before leaving for /start. */
  onRun?: (role: string) => void;
  className?: string;
}) {
  const id = useId();
  const listId = `${id}-roles`;
  const [role, setRole] = useState(defaultRole);
  const [activating, setActivating] = useState(false);
  const navigate = useNavigate();
  const router = useRouter();
  const preloaded = useRef(false);

  // Load /start's code ahead of the click so no loading screen flashes.
  const preload = () => {
    if (preloaded.current) return;
    preloaded.current = true;
    void router.preloadRoute({ to: "/start" }).catch(() => {
      preloaded.current = false;
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (activating) return;
    const clean = cleanRole(role);
    trackEvent("role_typed", { source, has_role: clean.length > 0 });
    onRun?.(clean);
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      void navigate({ href: startHref(clean) });
      return;
    }
    preload();
    setActivating(true);
    window.setTimeout(() => {
      void navigate({ href: startHref(clean), viewTransition: true });
    }, 420);
  };

  return (
    <form
      onSubmit={submit}
      onFocus={preload}
      onPointerEnter={preload}
      aria-busy={activating || undefined}
      role="search"
      aria-label="Run a role"
      className={cn(
        "flex w-full flex-col gap-2 rounded-[var(--r-2)] border border-[color:var(--line-2,var(--rule-2))] bg-white p-2 sm:flex-row sm:items-center",
        "focus-within:border-[color:var(--blue-600)]",
        className,
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          "flex min-w-0 flex-1 items-baseline gap-2 px-3 text-[color:var(--ink)]",
          size === "closing" ? "min-h-[68px] text-xl sm:text-2xl" : "min-h-[52px] text-lg",
        )}
      >
        <span className="shrink-0 self-center text-[color:var(--slate)]">I'm hiring a</span>
        <input
          id={id}
          name="role"
          value={role}
          maxLength={ROLE_INPUT_MAX}
          autoComplete="off"
          spellCheck={false}
          placeholder="Registered nurse"
          list={suggestions ? listId : undefined}
          onChange={(e) => setRole(e.target.value)}
          readOnly={activating}
          className="min-w-0 flex-1 self-center bg-transparent font-semibold text-[color:var(--ink)] [font-stretch:110%] placeholder:font-normal placeholder:text-[color:var(--faint)] focus:outline-none"
        />
      </label>
      {suggestions ? (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}
      <button
        type="submit"
        disabled={activating}
        className={cn(
          runButtonClass("primary", size === "closing" ? "lg" : "md"),
          // The field is always white, so the button is always blue.
          "bg-[color:var(--blue-600)] text-white hover:bg-[color:var(--blue-700)]",
          "disabled:opacity-100",
        )}
      >
        {activating ? (
          <span className="inline-flex items-center gap-2" aria-live="polite">
            <RunActivatingOrb />
            Activating…
          </span>
        ) : (
          CTA_RUN_ROLE.label
        )}
      </button>
    </form>
  );
}
