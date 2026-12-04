import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { SITEMAP_CONTENT_TYPE, buildSitemapXml } from "@/lib/seo/index-config";
import { listPublicPositions } from "@/lib/jobs.functions";
import { newestJobLastmod } from "@/lib/seo/jobs-sitemap";

// Sitemap index. Child sitemaps live at /sitemap-pages.xml, /sitemap-industries.xml,
// /sitemap-blog.xml and /sitemap-jobs.xml. Generated at request time from
// `src/lib/seo/index-config.ts` — the same module that produces /robots.txt.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // The jobs child's lastmod is the newest open role's real date. A
        // failed read only drops that one lastmod; the index itself is static.
        let jobsLastmod: string | undefined;
        try {
          jobsLastmod = newestJobLastmod(await listPublicPositions(), new Date());
        } catch {
          jobsLastmod = undefined;
        }
        return new Response(buildSitemapXml({ "/sitemap-jobs.xml": jobsLastmod }), {
          headers: {
            "Content-Type": SITEMAP_CONTENT_TYPE,
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
