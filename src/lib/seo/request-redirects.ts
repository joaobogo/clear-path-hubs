/**
 * Every request-level permanent redirect, composed into ONE hop.
 *
 * The redirect tables live where they always have (booking paths, merged
 * pages, retired blog slugs, industry slug aliases, moved guides). Before this
 * module each table was applied by its own middleware or route, so a URL that
 * matched two of them (an upper-case retired post, `www.` plus a merged page)
 * took two or three 301s to settle. Search engines follow chains but lose
 * signal on every extra hop, and Search Console reports them as redirect
 * errors. Here the tables are applied repeatedly until nothing changes, and
 * the caller sends one 301 to the final address.
 *
 * Framework-free and free of content imports, so `src/start.ts` can import it
 * on every request without pulling the blog or industry data into the
 * middleware chunk. The dead-language fallback (which does need to know which
 * pages exist) lives in `language-redirects.ts` and is loaded only for those
 * paths.
 *
 * Do not delete entries from any table this reads: old links and indexed URLs
 * keep working only while the 301 stays.
 */
import { legacyRedirectFor } from "@/config/legacy-redirects";
import { resolveBlogRedirect } from "@/content/blog-redirects";
import { legacyBookingRedirectFor } from "@/lib/seo/edge-policy";
import { INDUSTRY_SLUG_ALIASES } from "@/lib/marketing/industry-slug-aliases";

/** Guides that moved to a top-level page (also read by `resources.$slug.tsx`). */
export const MOVED_RESOURCE_GUIDES: Readonly<Record<string, string>> = {
  "recruiting-as-a-service": "/recruiting-as-a-service",
};

/** One-off retired routes that each redirect from their own route file. */
const RETIRED_ROUTE_PATHS: Readonly<Record<string, string>> = {
  "/pilot/intake": "/start",
  "/industries/non-profit": "/industries/nonprofit",
  // The briefing of the same legacy slug answered 404; send it on as well.
  "/industries/non-profit/briefing": "/industries/nonprofit/briefing",
};

/**
 * Paths whose case is meaningful, or not ours to change (see the comment on
 * `canonicalPathFor` in `src/start.ts`, which delegates here).
 */
const CASE_SENSITIVE_PREFIXES = ["/private-role/", "/share/", "/apply/", "/lovable/", "/api/", "/assets/", "/_"];

/** The lower-case form of a path that must be lower case, or null. */
export function lowerCasePathFor(pathname: string): string | null {
  const lower = pathname.toLowerCase();
  if (lower === pathname) return null;
  if (CASE_SENSITIVE_PREFIXES.some((p) => lower.startsWith(p))) return null;
  // A file extension means a static asset, and those are case-sensitive.
  if (/\.[a-z0-9]{2,5}$/i.test(pathname)) return null;
  return lower;
}

export type RedirectTarget = { path: string; hash?: string };

function withoutTrailingSlash(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
}

/** One application of the redirect tables, or null when none matches. */
function tableStep(pathname: string): RedirectTarget | null {
  const bare = withoutTrailingSlash(pathname).toLowerCase();

  const booking = legacyBookingRedirectFor(bare);
  if (booking) return { path: booking };

  const legacy = legacyRedirectFor(bare);
  if (legacy) return { path: legacy.to, hash: legacy.hash };

  const retired = RETIRED_ROUTE_PATHS[bare];
  if (retired) return { path: retired };

  const segments = bare.split("/").filter(Boolean);

  // /blog/<retired-slug> → its consolidated guide.
  if (segments.length === 2 && segments[0] === "blog") {
    const target = resolveBlogRedirect(segments[1]!);
    if (target) return { path: `/blog/${target}` };
  }

  // /industries/<legacy-short-slug>[/briefing] → canonical public slug.
  if (
    segments[0] === "industries" &&
    (segments.length === 2 || (segments.length === 3 && segments[2] === "briefing"))
  ) {
    const alias = INDUSTRY_SLUG_ALIASES[segments[1]!];
    if (alias) {
      return { path: `/industries/${alias}${segments.length === 3 ? "/briefing" : ""}` };
    }
  }

  // /resources/<moved-guide> → its top-level page.
  if (segments.length === 2 && segments[0] === "resources") {
    const moved = MOVED_RESOURCE_GUIDES[segments[1]!];
    if (moved) return { path: moved };
  }

  return null;
}

/** Hard stop for a cycle introduced by a bad table edit; tests assert none exists. */
const MAX_STEPS = 8;

/** Prefixes whose URLs are machine endpoints or build output: no slash rule. */
const NO_SLASH_RULE_PREFIXES = ["/api/", "/lovable/", "/_", "/assets/", "/.well-known/", "/mcp"];

/**
 * A page path with a trailing slash, without it (`/pricing/` → `/pricing`).
 * The router already sends these on, but with a temporary 307, which search
 * engines treat as "keep the old URL". Done here it is a 301 in the same hop
 * as every other rule.
 */
export function trailingSlashlessPathFor(pathname: string): string | null {
  if (pathname.length <= 1 || !pathname.endsWith("/")) return null;
  const lower = pathname.toLowerCase();
  if (NO_SLASH_RULE_PREFIXES.some((p) => lower.startsWith(p))) return null;
  return withoutTrailingSlash(pathname);
}

/**
 * Apply trailing-slash and case normalisation and every redirect table until
 * nothing changes. Returns the final target, or null when the path is
 * already final.
 */
export function resolvePathRedirect(pathname: string): RedirectTarget | null {
  const slashless = trailingSlashlessPathFor(pathname);
  let path = slashless ?? pathname;
  let hash: string | undefined;
  let changed = slashless !== null;
  const seen = new Set<string>([path]);
  for (let i = 0; i < MAX_STEPS; i++) {
    const lowered = lowerCasePathFor(path);
    const step: RedirectTarget | null = tableStep(lowered ?? path) ?? (lowered ? { path: lowered } : null);
    if (!step) break;
    path = step.path;
    if (step.hash !== undefined) hash = step.hash;
    changed = true;
    if (seen.has(path)) break; // a loop: stop at the first repeat
    seen.add(path);
  }
  if (!changed) return null;
  return hash ? { path, hash } : { path };
}

/** `www.taasflow.com` → `taasflow.com`; any other host is left alone. */
export function canonicalHostnameFor(hostname: string): string | null {
  const host = hostname.toLowerCase();
  if (host.startsWith("www.") && host.endsWith("taasflow.com")) return host.slice(4);
  return null;
}

/**
 * Dead language folders. The site is English only; these prefixes were
 * crawled from an earlier multilingual build (or linked by third parties) and
 * now 404. Each one 301s to the English page with the prefix stripped.
 */
export const DEAD_LANGUAGE_PREFIXES = [
  "fr",
  "de",
  "da",
  "pt",
  "es",
  "ar",
  "nl",
  "it",
  "ko",
  "ja",
] as const;

const LANGUAGE_PREFIX_RE = new RegExp(`^/(${DEAD_LANGUAGE_PREFIXES.join("|")})(?=/|$)`, "i");

/** True when `pathname` sits under a dead language folder (or is one). */
export function hasDeadLanguagePrefix(pathname: string): boolean {
  return LANGUAGE_PREFIX_RE.test(pathname);
}

/** The path with its dead language prefix removed, or null when it has none. */
export function stripDeadLanguagePrefix(pathname: string): string | null {
  if (!hasDeadLanguagePrefix(pathname)) return null;
  const rest = pathname.replace(LANGUAGE_PREFIX_RE, "");
  return rest === "" ? "/" : rest;
}

/** The status for a permanent redirect that keeps the request method. */
export function permanentRedirectStatus(method: string): 301 | 308 {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

/**
 * The one redirect for a request URL, or null to serve it. Host, path, query
 * and hash are settled together, so the response is always a single hop; the
 * query string is kept as sent.
 */
export async function resolveRequestRedirect(
  requestUrl: string,
  method: string,
): Promise<{ status: 301 | 308; location: string } | null> {
  const url = new URL(requestUrl);
  const host = canonicalHostnameFor(url.hostname);
  let target: RedirectTarget | null;
  if (hasDeadLanguagePrefix(url.pathname)) {
    // Loaded only for these paths: it needs the blog/industry/guide data.
    const { resolveLanguageRedirect } = await import("@/lib/seo/language-redirects");
    target = resolveLanguageRedirect(url.pathname);
  } else {
    target = resolvePathRedirect(url.pathname);
  }
  if (!host && !target) return null;
  if (host) url.hostname = host;
  if (target) {
    url.pathname = target.path;
    url.hash = target.hash ? `#${target.hash}` : "";
  }
  return { status: permanentRedirectStatus(method), location: url.toString() };
}
