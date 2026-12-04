import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  initializeTrackers,
  redactPageLocation,
  trackEvent,
  trackPageView,
} from "@/lib/tracking/pixels";
import {
  hasCachedTrackingPolicy,
  onConsentChange,
  onTrackingPolicyChange,
  setTrackingPolicy,
} from "@/lib/tracking/consent";
import { fetchTrackingPolicy } from "@/lib/tracking/policy.functions";


/** Maps a pathname to the extra route-level event fired alongside page_view. */
function routeEvent(path: string): string | null {
  if (path === "/") return "homepage_view";
  if (path === "/jobs" || path.startsWith("/jobs?")) return "view_job_board";
  if (/^\/jobs\/[^/]+/.test(path)) return "view_job";
  if (path.startsWith("/pricing")) return "pricing_view";
  if (path.startsWith("/pilot")) return "pilot_page_view";
  if (path.startsWith("/contact")) return "contact_form_started";
  if (path.startsWith("/candidate-join")) return "candidate_signup_started";
  if (path.startsWith("/admin")) return "admin_dashboard_view";
  if (path.startsWith("/client")) return "client_dashboard_view";
  if (path.startsWith("/me")) return "candidate_dashboard_view";
  return null;
}

function roleType(path: string) {
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/client")) return "client";
  if (path.startsWith("/me") || path.startsWith("/candidate")) return "candidate";
  return "public";
}

/**
 * Boots every pixel once after hydration, then emits a page_view (plus the
 * route-specific event) on each SPA navigation.
 */
export function TrackingRouteObserver() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const href = useRouterState({ select: (s) => s.location.href });
  const lastPath = useRef<string | null>(null);


  useEffect(() => {
    let cancelled = false;

    // Boot now only on a policy this browser has already seen, so a tag the
    // regional rule permits fires at hydration on every return visit rather
    // than after the policy round-trip.
    //
    // NOT on a first visit. The code default is permissive by region, and a
    // tag booted on it cannot be un-booted when the stored policy arrives a
    // moment later saying "require prior opt-in everywhere" — the admin switch
    // would be a no-op for exactly the visit it exists for. Wait for the read;
    // it is one small request, and the regional default still applies if it
    // fails (below).
    if (hasCachedTrackingPolicy()) initializeTrackers();

    // The admin-configured policy decides which trackers count as strictly
    // necessary and whether the strict gate applies everywhere. When it lands,
    // initializeTrackers runs again (below) and boots anything newly permitted.
    void fetchTrackingPolicy()
      .then((p) => {
        if (cancelled) return;
        setTrackingPolicy({
          essentialTrackers: p.essentialTrackers,
          requirePriorOptInEverywhere: p.requirePriorOptInEverywhere,
        });
      })
      .catch(() => {
        // The read failed: apply the regional default rather than nothing.
        // This used to "fail closed", which with a strict default was the
        // same thing; with the regional default it would silently switch
        // every visitor to the EU gate whenever the policy read hiccupped.
        if (!cancelled) initializeTrackers();
      });

    // Re-run on both consent and policy changes; loaded tags are skipped.
    const offConsent = onConsentChange(() => initializeTrackers());
    const offPolicy = onTrackingPolicyChange(() => initializeTrackers());
    return () => {
      cancelled = true;
      offConsent();
      offPolicy();
    };
  }, []);


  useEffect(() => {
    if (typeof window === "undefined") return;
    // lastPath holds the last path actually reported, not merely seen: a
    // remounted effect (React's development double-invoke on mount) must still
    // report the landing view its cancelled first run never got to send.
    if (lastPath.current === pathname) return;
    const previous = lastPath.current;

    // The head manager writes the new title a few frames after this effect
    // runs, so dispatching on this tick would stamp every event with the
    // previous page's title. Wait until the title belongs to this route, then
    // read the URL live — it is committed by then.
    //
    // The head manager REPLACES the <title> element rather than editing its
    // text, so the observer must watch document.head, not the current node.
    const titleAtNav = document.title;
    let done = false;
    let observer: MutationObserver | null = null;
    let timer = 0;
    let poll = 0;

    const stop = () => {
      observer?.disconnect();
      window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener("pagehide", dispatch);
    };

    function dispatch() {
      if (done) return;
      done = true;
      stop();
      if (lastPath.current === pathname) return;
      lastPath.current = pathname;

      const base = {
        page_path: pathname,
        page_title: document.title,
        // /savings links carry calculator values and a prospect's name in the
        // query string; analytics gets the bare path (REDACT_QUERY_PATHS).
        page_location: redactPageLocation(new URL(href, window.location.origin).href),
        role_type: roleType(pathname),
        referrer: previous ?? document.referrer ?? "",
      };
      trackPageView(base);
      const evt = routeEvent(pathname);
      if (evt) trackEvent(evt, base);
    }


    observer = new MutationObserver(() => {
      if (document.title !== titleAtNav) dispatch();
    });
    observer.observe(document.head, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    // Cap for a route that deliberately keeps the same title: nothing further
    // is coming, and reading the (unchanged) title then is still correct. Kept
    // generous because a route whose head resolves after its data — the job
    // board, for one — can settle its title later than the router goes idle.
    poll = window.setInterval(() => {
      if (document.title !== titleAtNav) dispatch();
    }, 100);
    timer = window.setTimeout(dispatch, 2500);

    // Never lose the view if the visitor leaves while the title is pending.
    window.addEventListener("pagehide", dispatch);

    return () => {
      done = true;
      stop();
    };


  }, [pathname, href]);


  return null;
}

