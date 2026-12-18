// The blog posts (src/content/blog/*.json, about 3.7 MB of markdown).
//
// Kept out of marketing/content.ts on purpose (QA review 18 Dec, item 15c):
// that module is read by route `head`/`loader` code, which ships in the app's
// entry chunk, so the eager blog glob there put every post (~890 KB gzipped)
// on the first load of every page, the client workspace on a phone included.
// Route code reaches this module through a dynamic import (see blog.$slug,
// blog.index); components and server code may import it directly.
import type { ContentEntry } from "@/lib/marketing/content";

const blogMap = import.meta.glob<ContentEntry>("../../content/blog/*.json", {
  eager: true,
  import: "default",
});

function toRecord(map: Record<string, ContentEntry>): Record<string, ContentEntry> {
  const out: Record<string, ContentEntry> = {};
  for (const [path, val] of Object.entries(map)) {
    const slug = path
      .split("/")
      .pop()!
      .replace(/\.json$/, "");
    out[slug] = val;
  }
  return out;
}

export const blog = toRecord(blogMap);

export function getBlogPost(slug: string): ContentEntry | undefined {
  return blog[slug];
}

export function listBlogSlugs(): string[] {
  return Object.keys(blog).sort();
}
