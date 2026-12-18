import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import * as NavigationMenu from "@radix-ui/react-navigation-menu";
import { useServerFn } from "@tanstack/react-start";
import { Briefcase, ChevronDown, ChevronRight, Menu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getSessionContext } from "@/lib/auth.functions";
import { landingPathForRole } from "@/lib/roles";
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
import { INDUSTRY_ENTRIES } from "@/content/industries-v2";
import { toPublicSlug } from "@/lib/marketing/industry-slug-aliases";

const NAV_LINKS = PRIMARY_ITEMS.filter(
  (i): i is Extract<(typeof PRIMARY_ITEMS)[number], { kind: "link" }> => i.kind === "link",
);

/** The Industries mega-menu: every sector page, in its catalogue group. */
const INDUSTRY_GROUPS: { label: string; links: { slug: string; name: string }[] }[] = (() => {
  const groups = new Map<string, { slug: string; name: string }[]>();
  for (const e of INDUSTRY_ENTRIES) {
    const key = e.category ?? "More sectors";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({ slug: toPublicSlug(e.slug), name: e.name });
  }
  return [...groups].map(([label, links]) => ({ label, links }));
})();

/**
 * The header steps out of the way while reading: it hides on scroll down and
 * comes back on any scroll up (creative direction, "Sticky elements"). It
 * never hides near the top, while a menu is open, or while focus is inside it.
 */
function useAutoHide(pinned: boolean) {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useMotionValueEvent(scrollY, "change", (y) => {
    const delta = y - last.current;
    if (pinned || y < 120) {
      last.current = y;
      setHidden(false);
      return;
    }
    if (Math.abs(delta) < 6) return;
    last.current = y;
    setHidden(delta > 0);
  });
  useEffect(() => {
    if (pinned) setHidden(false);
  }, [pinned]);
  return hidden;
}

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
  const signIn = sessionCta ??
    SECONDARY_CTAS.find((c) => c.to === "/login") ?? { to: "/login", label: "Sign in" };

  const [menu, setMenu] = useState("");
  const [focusInside, setFocusInside] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const hidden = useAutoHide(open || menu !== "" || focusInside);

  return (
    <motion.header
      ref={headerRef}
      className="day sticky top-0 z-40 w-full border-b border-[color:var(--rule)] bg-white"
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={(e) => {
        if (!headerRef.current?.contains(e.relatedTarget as Node | null)) setFocusInside(false);
      }}
    >
      <div className="relative mx-auto flex h-[72px] w-full max-w-[calc(var(--max)+2*var(--margin))] items-center gap-3 px-[var(--margin)] sm:gap-6">
        <BrandMark />

        {/* Zone one: the product. Industries opens every sector page. */}
        <NavigationMenu.Root
          value={menu}
          onValueChange={setMenu}
          aria-label="Primary"
          className="static hidden lg:ml-4 lg:block xl:ml-8"
        >
          <NavigationMenu.List className="flex items-center gap-5 xl:gap-6">
            {NAV_LINKS.map((l) =>
              l.to === "/industries" ? (
                <NavigationMenu.Item key={l.to} value="industries">
                  <NavigationMenu.Trigger
                    className={cn(
                      linkClass,
                      "group gap-1",
                      pathname.startsWith("/industries") ? activeClass : inactiveClass,
                    )}
                  >
                    {l.label}
                    <ChevronDown
                      className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180"
                      aria-hidden
                    />
                  </NavigationMenu.Trigger>
                  <NavigationMenu.Content className="w-full">
                    <IndustriesPanel />
                  </NavigationMenu.Content>
                </NavigationMenu.Item>
              ) : (
                <NavigationMenu.Item
                  key={l.to}
                  // Blog joins the row once there is room for it beside the pilot
                  // button; narrower desktops reach it from the footer.
                  className={l.to === "/blog" ? "hidden min-[1100px]:block" : undefined}
                >
                  <NavigationMenu.Link asChild>
                    <Link
                      to={l.to}
                      className={linkClass}
                      activeProps={{ className: activeClass, "aria-current": "page" }}
                      inactiveProps={{ className: inactiveClass }}
                    >
                      {l.label}
                    </Link>
                  </NavigationMenu.Link>
                </NavigationMenu.Item>
              ),
            )}
          </NavigationMenu.List>
          <div className="absolute inset-x-0 top-full">
            <NavigationMenu.Viewport className="mx-auto w-full max-w-[calc(var(--max)+2*var(--margin))] px-[var(--margin)] data-[state=closed]:hidden" />
          </div>
        </NavigationMenu.Root>

        {/* Zone two: quiet links, then the one solid button. */}
        <div className="ml-auto flex items-center gap-3 sm:gap-4 lg:gap-5">
          {!candidateMode ? (
            <Link
              to={CANDIDATE_HEADER_LINK.to}
              className={cn(linkClass, inactiveClass, "hidden gap-1.5 xl:inline-flex")}
            >
              <Briefcase className="h-4 w-4 shrink-0 text-[color:var(--blue-600)]" aria-hidden />
              <span className="sr-only">For candidates:</span>
              {CANDIDATE_HEADER_LINK.label}
            </Link>
          ) : null}
          {/* Book a call where the row has room for it (from 1440px); below
              that, Contact, which holds the same calendar. Both stay in the
              phone menu and the footer. */}
          <Link
            to="/contact"
            className={cn(
              linkClass,
              "hidden min-[1360px]:inline-flex",
              showBooking && "min-[1440px]:hidden",
            )}
            activeProps={{ className: activeClass, "aria-current": "page" }}
            inactiveProps={{ className: inactiveClass }}
          >
            Contact
          </Link>
          {showBooking ? (
            <BookCallButton
              source="header"
              className={cn(linkClass, inactiveClass, "hidden min-[1440px]:inline-flex")}
            >
              Book a call
            </BookCallButton>
          ) : null}
          {/* A plain in-app link: on a preview build, Sign in (and Open
              workspace) stay on the preview. It used ProductionLink, which
              sent the click to taasflow.com from any non-production host
              (report 18 Dec). */}
          <Link
            to={signIn.to}
            className={cn(linkClass, inactiveClass, "hidden lg:inline-flex")}
          >
            {signIn.label}
          </Link>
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
                <SheetTitle className="text-base font-semibold text-[color:var(--ink)]">
                  Menu
                </SheetTitle>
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
                    <Briefcase
                      className="h-5 w-5 shrink-0 text-[color:var(--blue-600)]"
                      aria-hidden
                    />
                    <span className="flex-1">
                      <span className="block text-base font-semibold text-[color:var(--ink)]">
                        {CANDIDATE_HEADER_LINK.label}
                      </span>
                      <span className="block text-sm text-[color:var(--slate)]">
                        {CANDIDATE_HEADER_LINK.description}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[color:var(--blue-600)]"
                      aria-hidden
                    />
                  </Link>
                )}
                {NAV_LINKS.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    className="flex min-h-12 items-center rounded-[var(--r-1)] px-3 text-lg hover:bg-[color:var(--blue-50)]"
                    activeProps={{
                      className:
                        "text-[color:var(--blue-600)] underline underline-offset-[6px] decoration-2",
                      "aria-current": "page",
                    }}
                    inactiveProps={{ className: inactiveClass }}
                  >
                    {l.label}
                  </Link>
                ))}
                <p className="px-3 pb-2 pt-4 text-sm text-[color:var(--slate)]">
                  Talk to us directly: <DirectContactLine />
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
                <Link
                  to={signIn.to}
                  className="flex min-h-11 items-center justify-center text-sm font-medium text-[color:var(--ink)]"
                >
                  {signIn.label}
                </Link>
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
    </motion.header>
  );
}

/** Sectors shown per group; the rest are one click away on the hub. */
const MENU_PER_GROUP = 5;

/** Every sector group across the header's width, five to a row; every link is a real page. */
function IndustriesPanel() {
  return (
    <div className="mt-px rounded-b-[12px] border border-t-0 border-[color:var(--rule)] bg-white p-6 shadow-[var(--shadow-card)] xl:p-8">
      <div className="grid grid-cols-5 gap-x-8 gap-y-6">
        {INDUSTRY_GROUPS.map((g) => (
          <div key={g.label} className="min-w-0">
            <p className="text-[13px] font-semibold text-[color:var(--slate)] [font-stretch:100%]">
              {g.label}
            </p>
            <ul className="mt-2 space-y-0.5">
              {g.links.slice(0, MENU_PER_GROUP).map((l) => (
                <li key={l.slug}>
                  <NavigationMenu.Link asChild>
                    <Link
                      to="/industries/$slug"
                      params={{ slug: l.slug }}
                      className="inline-flex min-h-8 items-center text-[14px] leading-tight text-[color:var(--ink)] [font-stretch:100%] hover:text-[color:var(--blue-600)] hover:underline hover:underline-offset-4"
                    >
                      {l.name}
                    </Link>
                  </NavigationMenu.Link>
                </li>
              ))}
              {g.links.length > MENU_PER_GROUP ? (
                <li>
                  <NavigationMenu.Link asChild>
                    <Link
                      to="/industries"
                      className="inline-flex min-h-8 items-center text-[14px] font-medium text-[color:var(--blue-600)] [font-stretch:100%] underline-offset-4 hover:underline"
                    >
                      {g.links.length - MENU_PER_GROUP} more
                    </Link>
                  </NavigationMenu.Link>
                </li>
              ) : null}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-6 border-t border-[color:var(--rule)] pt-4">
        <NavigationMenu.Link asChild>
          <Link
            to="/industries"
            className="inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-[color:var(--blue-600)] underline-offset-4 hover:underline"
          >
            All industries
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </NavigationMenu.Link>
      </div>
    </div>
  );
}
