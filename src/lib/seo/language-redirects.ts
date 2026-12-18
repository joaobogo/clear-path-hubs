/**
 * Where a dead language-folder URL (`/fr/...`, `/de`, `/es/blog/...`) goes.
 *
 * 1. Strip the prefix (`/fr/how-it-works` → `/how-it-works`, `/de` → `/`).
 * 2. Apply every redirect table (`resolvePathRedirect`), so a retired blog
 *    slug or a merged page lands on its final address in the same hop.
 * 3. If that address is not a page this site serves, walk up to the closest
 *    parent that is (a post that does not exist → `/blog`), else the homepage.
 *
 * The result is never itself a redirect source, so the caller always sends a
 * single 301. Loaded lazily by `src/start.ts`: it needs to know which blog
 * posts, industries, categories and guides exist, and that data is too heavy
 * for every request.
 */
import { STATIC_PATHS } from "@/lib/seo/index-config";
import { NOINDEX_STATIC_PATHS } from "@/lib/seo/indexability";
import { BLOG_CATEGORY_BY_SLUG } from "@/lib/marketing/blog-manifest";
import { isPublishedBlogSlug } from "@/lib/marketing/blog-catalog";
import { getIndustry } from "@/lib/marketing/content";
import { getBlogPost } from "@/lib/marketing/content-blog";
import { getIndustryEntry } from "@/content/industries-v2";
import { getResourceGuide } from "@/content/resources";
import { toInternalSlug } from "@/lib/marketing/industry-slug-aliases";
import { isBareUuid } from "@/lib/marketing/job-slug";
import {
  type RedirectTarget,
  lowerCasePathFor,
  resolvePathRedirect,
  stripDeadLanguagePrefix,
} from "@/lib/seo/request-redirects";

/**
 * Public pages outside the sitemap that a stripped language URL may still
 * land on. Workspace and tokenised paths are deliberately absent: a crawled
 * `/fr/admin` goes to the homepage, not to a sign-in wall.
 */
const OTHER_PUBLIC_PATHS = ["/login", "/apply/status"] as const;

const STATIC = new Set<string>([...STATIC_PATHS, ...NOINDEX_STATIC_PATHS, ...OTHER_PUBLIC_PATHS]);

const UUID_TAIL = /-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * True when `path` (lower case, no trailing slash) is a page this site
 * serves with a 200. Role pages are accepted only in their canonical slugged
 * form (`/jobs/<title>-<uuid>`): a bare uuid 301s to that form, so sending a
 * crawler there would be a chain; the role page itself decides whether the
 * role is still open.
 */
export function isServedPublicPath(path: string): boolean {
  if (STATIC.has(path)) return true;
  const s = path.split("/").filter(Boolean);
  if (s[0] === "blog") {
    if (s.length === 2) return !!getBlogPost(s[1]!) && isPublishedBlogSlug(s[1]!);
    if (s.length === 3 && s[1] === "category") return !!BLOG_CATEGORY_BY_SLUG[s[2]!];
    return false;
  }
  if (s[0] === "industries") {
    const key = s[1] ? toInternalSlug(s[1]) : "";
    if (s.length === 2) return !!getIndustryEntry(key) || !!getIndustry(key);
    if (s.length === 3 && s[2] === "briefing") return !!getIndustryEntry(key);
    return false;
  }
  if (s[0] === "resources") return s.length === 2 && !!getResourceGuide(s[1]!);
  if (s[0] === "jobs") {
    return s.length === 2 && UUID_TAIL.test(s[1]!) && !isBareUuid(s[1]!);
  }
  return false;
}

function parentOf(path: string): string {
  const cut = path.lastIndexOf("/");
  return cut <= 0 ? "/" : path.slice(0, cut);
}

/**
 * Final target for a dead language-folder path, or null when `pathname` has
 * no dead language prefix.
 */
export function resolveLanguageRedirect(pathname: string): RedirectTarget | null {
  const stripped = stripDeadLanguagePrefix(pathname);
  if (stripped === null) return null;

  // Lower case (unless the path is case-sensitive) and no trailing slash, so
  // the target is already in the form the case middleware would ask for.
  let path = lowerCasePathFor(stripped) ?? stripped;
  if (path.length > 1) path = path.replace(/\/+$/, "") || "/";

  const viaTables = resolvePathRedirect(path);
  if (viaTables) {
    // Every table target is a live page (each table's own tests hold that).
    return viaTables;
  }

  let candidate = path;
  while (candidate !== "/" && !isServedPublicPath(candidate)) {
    candidate = parentOf(candidate);
  }
  // A parent can itself be a redirect source (e.g. `/industries/tech/x`
  // walks to `/industries/tech`); resolve it so the hop stays single.
  const parentHop = candidate === path ? null : resolvePathRedirect(candidate);
  return parentHop ?? { path: candidate };
}
