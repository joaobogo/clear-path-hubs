import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Briefcase, ChevronRight, Menu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getSessionContext } from "@/lib/auth.functions";
import { landingPathForRole } from "@/lib/roles";
import { ProductionLink } from "@/components/marketing/production-link";
import { BrandMark } from "@/components/layout/brand-mark";
import { RunLinkButton } from "@/components/system/run-button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  CANDIDATE_HEADER_LINK,
  CANDIDATE_PRIMARY_CTA,
  MESSAGE_CTA,
  PRIMARY_CTA,
  PRIMARY_ITEMS,
  SECONDARY_CTAS,
  isCandidateJourneyPath,
} from "@/config/public-navigation";
import { cn } from "@/lib/utils";
import { DirectContactLine } from "@/components/marketing/direct-contact";
import { BookCallButton } from "@/components/marketing/book-call-button";
import { BOOKING_ENABLED } from "@/config/booking";

const NAV_LINKS = PRIMARY_ITEMS.filter(
  (i): i is Extract<(typeof PRIMARY_ITEMS)[number], { kind: "link" }> => i.kind === "link",
);

/** Signed-in visitors see "Open workspace" where "Sign in" would be. */
function useSessionCta() {
  const [cta, setCta] = useState<{ to: string; label: string } | null>(null);
  const ctx = useServerFn(getSessionContext);

  useEffect(() => {
    let mounted = true;

    async function resolve() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!data.session) {
        setCta(null);
        return;
      }
      try {
        const session = await ctx();
        if (!mounted) return;
        setCta({ to: landingPathForRole(session.primary_role), label: "Open workspace" });
      } catch {
        if (!mounted) return;
        setCta(null);
      }
    }

    resolve();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") resolve();
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [ctx]);

  return cta;
}

const linkClass =
  "inline-flex min-h-11 items-center whitespace-nowrap px-1 text-[15px] underline-offset-[6px] decoration-2 hover:text-[color:var(--blue-600)]";
const activeClass = "text-[color:var(--blue-600)] underline";
const inactiveClass = "text-[color:var(--ink)]";

/**
 * Site header (The Run). White on every page: wordmark and "Hiring, handled.",
 * five links, Sign in, one blue button. The current page is blue and
 * underlined. On a phone the links collapse behind a 44 px menu button and
 * the pilot button stays visible.
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const candidateMode = isCandidateJourneyPath(pathname);
  // Booking is for employers: never in the candidate journey.
  const showBooking = BOOKING_ENABLED && !candidateMode;
  // On the pilot checkout the page's own form is the one primary action, so
  // the site button becomes the quiet alternative.
  const onPilot = pathname === "/pilot" || pathname.startsWith("/pilot/");
  const primary = candidateMode ? CANDIDATE_PRIMARY_CTA : onPilot ? MESSAGE_CTA : PRIMARY_CTA;
  const sessionCta = useSessionCta();
  const signIn = sessionCta ?? SECONDARY_CTAS.find((c) => c.to === "/login") ?? { to: "/login", label: "Sign in" };

  return (
    <header className="day sticky top-0 z-40 w-full border-b border-[color:var(--rule)]">
      <div className="mx-auto flex h-[72px] w-full max-w-[calc(var(--max)+2*var(--margin))] items-center gap-3 px-[var(--margin)] sm:gap-6">
        <BrandMark />

        <nav aria-label="Primary" className="ml-auto hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={linkClass}
              activeProps={{ className: activeClass, "aria-current": "page" }}
              inactiveProps={{ className: inactiveClass }}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 sm:gap-4 lg:ml-6">
          {!candidateMode ? (
            <Link
              to={CANDIDATE_HEADER_LINK.to}
              className="hidden min-h-11 items-center gap-2 rounded-full border border-[color:var(--rule-2)] px-3 hover:border-[color:var(--blue-600)]/40 lg:inline-flex"
            >
              <Briefcase className="h-4 w-4 shrink-0 text-[color:var(--blue-600)]" aria-hidden />
              {/* The visible prefix gave way to the Contact link (1 Nov 2026): both
                  together pushed the primary button off-screen at 1280-1350px.
                  Contact shows from 1350px, where the row fits its column.
                  Screen readers still hear the prefix. */}
              <span className="sr-only">For candidates:</span>
              <span className="whitespace-nowrap text-[15px] font-medium text-[color:var(--ink)]">
                {CANDIDATE_HEADER_LINK.label}
              </span>
            </Link>
          ) : null}
          {/* "Book a call" is wider than "Contact" and the row has no room for
              both: the column stops growing at 1440px (--max 1248px) and
              Contact alone is what fits from 1350px. So with booking on,
              employers see Contact at 1350-1439px and Book a call in its
              place from 1440px. /contact (with the booking embed) stays one
              click away in the footer and the menu. */}
          <Link
            to="/contact"
            className={cn(
              linkClass,
              "hidden min-[1350px]:inline-flex",
              showBooking && "min-[1440px]:hidden",
            )}
            activeProps={{ className: activeClass, "aria-current": "page" }}
            inactiveProps={{ className: inactiveClass }}
          >
            Contact
          </Link>
          {showBooking ? (
            <BookCallButton source="header" className={cn(linkClass, inactiveClass, "hidden min-[1440px]:inline-flex")}>
              Book a call
            </BookCallButton>
          ) : null}
          <ProductionLink to={signIn.to} className={cn(linkClass, inactiveClass, "hidden lg:inline-flex")}>
            {signIn.label}
          </ProductionLink>
          <RunLinkButton
            to={primary.to}
            size="sm"
            variant={onPilot ? "ghost" : "primary"}
            className="min-h-11 px-3 text-sm sm:px-4 sm:text-[15px]"
          >
            {primary.label}
          </RunLinkButton>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--r-1)] border border-[color:var(--rule-2)] text-[color:var(--ink)] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="day flex w-full max-w-sm flex-col p-0">
              <SheetHeader className="border-b border-[color:var(--rule)] px-5 py-4 text-left">
                <SheetTitle className="text-base font-semibold text-[color:var(--ink)]">Menu</SheetTitle>
                <SheetDescription className="sr-only">Primary site navigation</SheetDescription>
              </SheetHeader>
              <nav aria-label="Primary" className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
                {candidateMode ? (
                  <Link
                    to="/"
                    className="mb-3 flex min-h-12 items-center gap-2 rounded-[var(--r-1)] border border-[color:var(--rule-2)] px-3 text-base text-[color:var(--slate)]"
                  >
                    For employers
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
                  </Link>
                ) : (
                  <Link
                    to={CANDIDATE_HEADER_LINK.to}
                    className="mb-4 flex items-center gap-3 rounded-[var(--r-1)] border border-[color:var(--blue-600)]/25 bg-[color:var(--blue-50)] px-3 py-3"
                  >
                    <Briefcase className="h-5 w-5 shrink-0 text-[color:var(--blue-600)]" aria-hidden />
                    <span className="flex-1">
                      <span className="block text-base font-semibold text-[color:var(--ink)]">
                        {CANDIDATE_HEADER_LINK.label}
                      </span>
                      <span className="block text-sm text-[color:var(--slate)]">
                        {CANDIDATE_HEADER_LINK.description}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--blue-600)]" aria-hidden />
                  </Link>
                )}
                {NAV_LINKS.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    className="flex min-h-12 items-center rounded-[var(--r-1)] px-3 text-lg hover:bg-[color:var(--blue-50)]"
                    activeProps={{ className: "text-[color:var(--blue-600)] underline underline-offset-[6px] decoration-2", "aria-current": "page" }}
                    inactiveProps={{ className: inactiveClass }}
                  >
                    {l.label}
                  </Link>
                ))}
                <p className="px-3 pb-2 pt-4 text-sm text-[color:var(--slate)]">
                  Talk to us directly:{" "}
                  <DirectContactLine />
                </p>
              </nav>
              <div className="space-y-2 border-t border-[color:var(--rule)] p-4">
                <RunLinkButton to={primary.to} className="w-full">
                  {primary.label}
                </RunLinkButton>
                {!candidateMode && !onPilot ? (
                  <RunLinkButton to={MESSAGE_CTA.to} variant="ghost" className="w-full">
                    {MESSAGE_CTA.label}
                  </RunLinkButton>
                ) : null}
                {showBooking ? (
                  <BookCallButton source="header_menu" variant="ghost" className="w-full">
                    Book a call
                  </BookCallButton>
                ) : null}
                <ProductionLink
                  to={signIn.to}
                  className="flex min-h-11 items-center justify-center text-sm font-medium text-[color:var(--ink)]"
                >
                  {signIn.label}
                </ProductionLink>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {!candidateMode ? (
        <div className="border-t border-[color:var(--rule)] lg:hidden">
          <Link
            to={CANDIDATE_HEADER_LINK.to}
            className="mx-auto flex min-h-10 w-full max-w-[calc(var(--max)+2*var(--margin))] items-center gap-2 px-[var(--margin)] text-[13px] text-[color:var(--slate)]"
          >
            <Briefcase className="h-4 w-4 shrink-0 text-[color:var(--blue-600)]" aria-hidden />
            <span className="font-medium text-[color:var(--ink)]">For candidates:</span>
            <span className="truncate">Job board — browse open roles</span>
            <ChevronRight className="ml-auto h-4 w-4 shrink-0" aria-hidden />
          </Link>
        </div>
      ) : null}
    </header>
  );
}
