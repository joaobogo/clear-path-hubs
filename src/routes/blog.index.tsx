import { useMemo, useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { SiteShell } from "@/components/marketing/site-shell";
import { getPage } from "@/lib/marketing/content";
import { marketingHead } from "@/lib/marketing/head";
import {
  BLOG_CATEGORIES,
  BLOG_CATEGORY_SLUGS,
} from "@/lib/marketing/blog-manifest";
// Read by the page component only (split out of the entry chunk); route code
// counts the archive through a dynamic import (QA review 18 Dec, item 15c).
import { listAllBlogRows } from "@/lib/marketing/blog-catalog";
import {
  blogPageCount,
  blogPageHead,
  paginateBlog,
  resolveBlogPage,
} from "@/lib/seo/blog-pagination";
import { APP_LOCALE, WORKSPACE_TIMEZONE, formatDate } from "@/lib/format/datetime";

const entry = getPage("blog");

/**
 * The page number lives in the URL, not in component state.
 *
 * "Next" used to be a button that moved local state, so page 2 had no address:
 * it could not be linked, bookmarked, shared or crawled, and the back button
 * did not return to it (audit 18 Sep, TF-C-026). The controls below are real
 * anchors for the same reason — a crawler that does not run our JavaScript
 * still has to be able to walk the archive.
 *
 * The text filter and the category chip stay in component state deliberately:
 * they change on every keystroke, and putting them here would push a history
 * entry per character.
 */
/**
 * The raw `?page=` value is kept as the router parsed it so `beforeLoad` can
 * redirect junk (0, abc, 1.5) and out-of-range values instead of silently
 * rendering a different page at the same URL.
 */
const validateSearch = (search: Record<string, unknown>): { page?: string | number } => ({
  page:
    typeof search.page === "string" || typeof search.page === "number" ? search.page : undefined,
});

/** How many archive pages there are. Loads the posts on first use only. */
let archivePagesMemo: number | null = null;
async function archivePages(): Promise<number> {
  if (archivePagesMemo === null) {
    const { listAllBlogRows: rows } = await import("@/lib/marketing/blog-catalog");
    archivePagesMemo = blogPageCount(rows().length);
  }
  return archivePagesMemo;
}

export const Route = createFileRoute("/blog/")({
  validateSearch,
  beforeLoad: async ({ search }) => {
    const resolved = resolveBlogPage(search.page, await archivePages());
    if (resolved.kind === "redirect") {
      throw redirect({
        to: "/blog",
        search: resolved.page > 1 ? { page: resolved.page } : {},
        statusCode: 301,
      });
    }
  },
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: async ({ deps }) => {
    const pages = await archivePages();
    const resolved = resolveBlogPage(deps.page, pages);
    return { page: resolved.page, pages };
  },
  head: ({ loaderData }) => {
    const page = loaderData?.page ?? 1;
    const h = blogPageHead(page, loaderData?.pages ?? archivePagesMemo ?? 1);
    // Page 1 uses the content entry; page 2+ get their own title and
    // description so archive pages are not duplicates of each other.
    return marketingHead(
      page === 1 ? entry : undefined,
      h.path,
      h.fallback ?? {
        title: "TaaSFlow Blog — Talent strategy, hiring guides & market data",
        description:
          "Strategies, playbooks, and market data for modern talent teams. Updated regularly.",
      },
      { prevPath: h.prevPath, nextPath: h.nextPath },
    );
  },
  component: BlogIndex,
});

function BlogIndex() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("");
  const navigate = useNavigate();
  const { page } = Route.useLoaderData();
  // Page 1 is written as an absent parameter, never ?page=1, so the archive
  // has exactly one canonical address.
  const setPage = (next: number | ((p: number) => number)) => {
    const value = typeof next === "function" ? next(page) : next;
    void navigate({
      to: "/blog",
      search: value > 1 ? { page: value } : {},
      replace: value === 1,
    });
  };

  const all = useMemo(() => listAllBlogRows(), []);

  const dynamicCategories = useMemo(() => {
    const known = new Set(BLOG_CATEGORIES);
    const extras = new Set<string>();
    for (const r of all) if (!known.has(r.category)) extras.add(r.category);
    return [...BLOG_CATEGORIES, ...Array.from(extras).sort()];
  }, [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (!needle) return true;
      return (
        p.title.toLowerCase().includes(needle) ||
        p.description.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle) ||
        p.tags.some((t) => t.toLowerCase().includes(needle)) ||
        p.slug.includes(needle)
      );
    });
  }, [q, cat, all]);

  const categoriesToShow = dynamicCategories;

  // Unfiltered archive: the newest post is featured on page 1 and is excluded
  // from the list on every page (see `paginateBlog`).
  const isBrowsing = q.trim() === "" && cat === "";
  const {
    featured,
    items: paged,
    page: current,
    pages,
  } = paginateBlog(filtered, page, { withFeatured: isBrowsing });

  return (
    <SiteShell>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <header className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Insights
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
              TaaSFlow Blog
            </h1>
            <p className="mt-3 text-muted-foreground">
              Strategies, playbooks, and market data for modern talent teams.{" "}
              <span className="text-foreground">{all.length}</span> articles across{" "}
              <span className="text-foreground">{BLOG_CATEGORIES.length}</span> categories.
            </p>
          </div>
          <div className="w-full max-w-sm">
            <label htmlFor="blog-search" className="sr-only">
              Search articles
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="blog-search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search articles, tags, categories…"
                className="w-full rounded-md border border-border/60 bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                type="search"
              />
            </div>
          </div>
        </header>

        <nav aria-label="Categories" className="mb-8 flex flex-wrap gap-2">
          <button
            onClick={() => {
              setCat("");
              setPage(1);
            }}
            className={`inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-xs font-medium sm:min-h-9 transition ${
              cat === ""
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/60 bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            All ({all.length})
          </button>
          {categoriesToShow.map((c) => {
            const n = all.filter((r) => r.category === c).length;
            if (!n) return null;
            const active = cat === c;
            return (
              <button
                key={c}
                onClick={() => {
                  setCat(active ? "" : c);
                  setPage(1);
                }}
                className={`inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-xs font-medium sm:min-h-9 transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/60 bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {c} ({n})
              </button>
            );
          })}
        </nav>

        {featured && (
          <Link
            to="/blog/$slug"
            params={{ slug: featured.slug }}
            className="group mb-10 grid overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:border-primary/40 hover:shadow-md md:grid-cols-2"
          >
            {featured.heroImage ? (
              <div className="aspect-[16/10] overflow-hidden bg-muted/20 md:aspect-auto">
                <img
                  src={featured.heroImage}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                />
              </div>
            ) : (
              <div className="aspect-[16/10] bg-gradient-to-br from-primary/15 via-primary/5 to-transparent md:aspect-auto" />
            )}
            <div className="flex flex-col justify-center p-8 sm:p-10">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                Featured · {featured.category}
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl group-hover:text-primary">
                {featured.title}
              </h2>
              <p className="mt-3 line-clamp-3 text-sm text-muted-foreground sm:text-base">
                {featured.description}
              </p>
              <p className="mt-5 text-xs text-muted-foreground">
                {featured.readMinutes} min read
                {featured.publishedAt
                  ? ` · ${formatDate(featured.publishedAt)}`
                  : ""}
              </p>
            </div>
          </Link>
        )}



        {paged.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
            <p className="text-lg font-semibold">No matching articles</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try a different search term or clear the category filter.
            </p>
            <button
              onClick={() => {
                setQ("");
                setCat("");
                setPage(1);
              }}
              className="mt-4 rounded-md border border-border/60 bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paged.map((p) => (
              <li
                key={p.slug}
                className="group flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card transition hover:border-primary/40 hover:shadow-sm"
              >
                {/* Decorative image link: the headline link below carries the
                    accessible name, so this duplicate is hidden from AT and
                    removed from the tab order. */}
                <Link
                  to="/blog/$slug"
                  params={{ slug: p.slug }}
                  className="block"
                  aria-hidden="true"
                  tabIndex={-1}
                >

                  {p.heroImage ? (
                    <div className="aspect-[16/9] overflow-hidden bg-muted/20">
                      <img
                        src={p.heroImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : null}
                </Link>
                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <Link
                      to="/blog/category/$slug"
                      params={{ slug: BLOG_CATEGORY_SLUGS[p.category] || "general" }}
                      className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary hover:bg-primary/15"
                    >
                      {p.category}
                    </Link>
                    <span>·</span>
                    <span>{p.readMinutes} min read</span>
                  </div>
                  <h2 className="text-lg font-semibold leading-snug tracking-tight">
                    <Link
                      to="/blog/$slug"
                      params={{ slug: p.slug }}
                      className="hover:text-primary"
                    >
                      {p.title}
                    </Link>
                  </h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">
                    {p.description}
                  </p>
                  {p.publishedAt && (
                    <p className="mt-4 text-xs text-muted-foreground">
                      Published {formatDate(p.publishedAt)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-10 flex items-center justify-center gap-2"
          >
            {current === 1 ? (
              <span className="rounded-md border border-border/60 px-3 py-1.5 text-sm opacity-40">
                ← Previous
              </span>
            ) : (
              <Link
                to="/blog"
                search={current - 1 > 1 ? { page: current - 1 } : {}}
                className="rounded-md border border-border/60 px-3 py-1.5 text-sm"
              >
                ← Previous
              </Link>
            )}
            <span className="text-sm text-muted-foreground">
              Page {current} of {pages}
            </span>
            {current === pages ? (
              <span className="rounded-md border border-border/60 px-3 py-1.5 text-sm opacity-40">
                Next →
              </span>
            ) : (
              <Link
                to="/blog"
                search={{ page: current + 1 }}
                className="rounded-md border border-border/60 px-3 py-1.5 text-sm"
              >
                Next →
              </Link>
            )}
          </nav>
        )}
      </section>
    </SiteShell>
  );
}
