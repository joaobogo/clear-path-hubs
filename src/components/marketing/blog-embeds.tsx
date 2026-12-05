import { Fragment, type ComponentType } from "react";
import { Markdown } from "@/components/marketing/markdown";
import { ScorecardBuilder } from "@/components/marketing/scorecard-builder";
import { InterviewFlowDiagram } from "@/components/marketing/interview-flow-diagram";

/**
 * Interactive pieces a blog post can place in its body, and the post FAQ.
 *
 * A post places a registered tool on a line of its own:
 *
 *     [[embed:scorecard-builder]]
 *
 * The marker is replaced by the component; an unknown name renders nothing,
 * so a typo can never print the marker to readers. Every tool must render its
 * full content on the server (no data fetching, nothing saved or sent).
 */
export const BLOG_EMBEDS: Record<string, ComponentType> = {
  "scorecard-builder": ScorecardBuilder,
  "interview-flow": InterviewFlowDiagram,
};

const EMBED_LINE = /^\[\[embed:([a-z0-9-]+)\]\][ \t]*$/gm;

type Part = { kind: "md"; text: string } | { kind: "embed"; name: string };

export function splitBlogEmbeds(markdown: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const m of markdown.matchAll(EMBED_LINE)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ kind: "md", text: markdown.slice(last, at) });
    parts.push({ kind: "embed", name: m[1]! });
    last = at + m[0].length;
  }
  if (last < markdown.length) parts.push({ kind: "md", text: markdown.slice(last) });
  return parts;
}

/** Markdown with any registered tools placed where the post asks. */
export function BlogBody({ markdown }: { markdown: string }) {
  const parts = splitBlogEmbeds(markdown);
  if (parts.length === 1 && parts[0]!.kind === "md") return <Markdown>{markdown}</Markdown>;
  return (
    <>
      {parts.map((p, i) => {
        if (p.kind === "md") return p.text.trim() ? <Markdown key={i}>{p.text}</Markdown> : null;
        const Embed = BLOG_EMBEDS[p.name];
        return Embed ? <Embed key={i} /> : <Fragment key={i} />;
      })}
    </>
  );
}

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

/** Rendered from the same array as the FAQPage schema in the post head. */
export function BlogFaq({ items, id }: { items: BlogFaqItem[]; id: string }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-14">
      <h2 id={id} className="scroll-mt-28 text-2xl font-semibold tracking-tight">
        {BLOG_FAQ_HEADING}
      </h2>
      <div className="mt-5 divide-y divide-border/60 border-y border-border/60">
        {items.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {f.q}
              <span
                aria-hidden
                className="text-xl leading-none text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
            </summary>
            <p className="mt-2 leading-relaxed text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
