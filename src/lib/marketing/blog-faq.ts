// A blog post's FAQ: read by the post's head (FAQPage schema) and its body.
// Pure, with no component imports, so the route's head code (which ships in
// the app's entry chunk) does not pull the markdown renderer in with it
// (QA review 18 Dec, item 15c).

export type BlogFaqItem = { q: string; a: string };

/** The post's FAQ, if it declares one. Only well-formed pairs are kept. */
export function readBlogFaq(entry: unknown): BlogFaqItem[] {
  const raw = (entry as { faq?: unknown } | null)?.faq;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (f): f is BlogFaqItem =>
      !!f &&
      typeof (f as BlogFaqItem).q === "string" &&
      typeof (f as BlogFaqItem).a === "string" &&
      (f as BlogFaqItem).q.trim().length > 0 &&
      (f as BlogFaqItem).a.trim().length > 0,
  );
}

export const BLOG_FAQ_HEADING = "Frequently asked questions";
