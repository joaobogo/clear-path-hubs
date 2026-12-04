import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { listPublicPositions } from "@/lib/jobs.functions";
import { jobsSitemapResponse } from "@/lib/seo/jobs-sitemap";

// Child sitemap of OPEN roles, read at request time from the same list the
// job board shows. See `src/lib/seo/jobs-sitemap.ts` for what is included.
export const Route = createFileRoute("/sitemap-jobs.xml")({
  server: {
    handlers: {
      GET: async () => jobsSitemapResponse(() => listPublicPositions()),
    },
  },
});
