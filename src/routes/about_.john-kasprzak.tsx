import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Mail } from "lucide-react";
import {
  Breadcrumbs,
  PublicPage,
  PublicSection,
  SiteShell,
} from "@/components/marketing/site-shell";
import { noindexMarketingHead } from "@/lib/marketing/noindex-head";
import { CANONICAL_ORIGIN } from "@/lib/canonical-origin";
import { DIRECT_CONTACTS, directContactMailto } from "@/config/direct-contact";
import { BLOG_AUTHORS, JOHN_KASPRZAK_ID } from "@/content/blog-authors";

// Author page for the blog's one named author (owner instruction, 4 Dec 2026).
// Facts come from the leadership register on /about and the Flow Group
// Ventures leadership page. Nothing here is a TaaSFlow client claim: brands
// named are prior employers and programmes, with the disclaimer rendered below.
// Held at noindex until John has reviewed it (SEO brief D1).

const PATH = "/about/john-kasprzak";
const AUTHOR = BLOG_AUTHORS[JOHN_KASPRZAK_ID]!;
const CONTACT = DIRECT_CONTACTS[0]!;
const PHOTO = "/__l5e/assets-v1/be65771c-f2ae-41cd-b895-a60020362f38/joao-bogo.jpg";
const FGV_PROFILE = "https://flowgroupventures.com/about/leadership/joao";

const TOPICS = [
  {
    title: "How hiring models compare",
    body: "Agencies, RPO, staffing, in-house teams and talent as a service: what each costs, how fast it moves and who keeps the pipeline.",
  },
  {
    title: "Structured, evidence-based hiring",
    body: "Scorecards, anchored rating scales and interview design that make a hiring decision explainable afterwards.",
  },
  {
    title: "AI in recruiting",
    body: "Where software helps a hiring team and where a person must decide. He writes about what is shipped, not what is promised.",
  },
  {
    title: "Recruitment marketing",
    body: "Employer branding and reaching candidates who are not looking, across the US, LATAM, Europe and the Gulf.",
  },
] as const;

const ARTICLES: readonly { to: string; title: string; kind: string }[] = [
  {
    to: "/talent-as-a-service",
    title: "Talent as a Service (TaaS): how it works, costs and when to use it",
    kind: "Guide",
  },
  {
    to: "/blog/interview-scorecard-template",
    title: "Interview scorecard template, with a free builder",
    kind: "Template",
  },
] as const;

const STANDARDS = [
  "Every figure names its source, or is labelled as illustrative.",
  "Each article shows the date it was published and the date he last reviewed it.",
  "Product claims describe what TaaSFlow does today. Planned features are called planned.",
  "Corrections go to his inbox and are fixed in the article, with the review date updated.",
] as const;

const PRIOR_EXPERIENCE_DISCLAIMER =
  "Organisations named on this page are prior employers, clients of the individual and programmes. They are not TaaSFlow clients and imply no endorsement of TaaSFlow.";

export const Route = createFileRoute("/about_/john-kasprzak")({
  head: () =>
    noindexMarketingHead(
      undefined,
      PATH,
      {
        title: "John Kasprzak, CMO | TaaSFlow Author",
        description:
          "John Kasprzak is TaaSFlow's Chief Marketing Officer. He writes about hiring models, structured interviews, AI in recruiting and recruitment marketing.",
      },
      {
        image: PHOTO,
        breadcrumbs: [
          { name: "About", path: "/about" },
          { name: "John Kasprzak", path: PATH },
        ],
        scripts: [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              url: `${CANONICAL_ORIGIN}${PATH}`,
              mainEntity: {
                "@type": "Person",
                "@id": `${CANONICAL_ORIGIN}${PATH}#person`,
                name: "João Bogo Kasprzak",
                alternateName: "John Kasprzak",
                jobTitle: "Chief Marketing Officer",
                image: `${CANONICAL_ORIGIN}${PHOTO}`,
                url: `${CANONICAL_ORIGIN}${PATH}`,
                worksFor: { "@id": `${CANONICAL_ORIGIN}/#organization` },
                sameAs: [CONTACT.linkedin, FGV_PROFILE],
                knowsAbout: [
                  "Talent acquisition",
                  "Recruitment marketing",
                  "Employer branding",
                  "Structured interviewing",
                ],
              },
            }),
          },
        ],
      },
    ),
  component: JohnKasprzakPage,
});

function JohnKasprzakPage() {
  return (
    <SiteShell>
      <Breadcrumbs items={[{ label: "About", to: "/about" }, { label: "John Kasprzak" }]} />

      <PublicSection className="pt-8">
        <PublicPage>
          <div className="grid gap-10 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:items-start lg:gap-16">
            <img
              src={PHOTO}
              alt="John Kasprzak"
              width={640}
              height={640}
              loading="eager"
              className="aspect-square w-full max-w-[280px] rounded-xl object-cover object-top"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
                Author
              </p>
              <h1 className="mt-3 font-[family-name:var(--brand-font-display)] text-4xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-5xl">
                John Kasprzak
              </h1>
              <p className="mt-3 text-lg text-[color:var(--slate)]">
                {AUTHOR.role} · Flow Group Ventures
              </p>
              <div className="mt-6 max-w-2xl space-y-4 text-base leading-relaxed text-[color:var(--ink)]">
                <p>
                  João (John) Bogo Kasprzak leads brand, growth and recruitment marketing at
                  TaaSFlow and across Flow Group Ventures. He has worked as a CMO, director and
                  marketing strategist in sales, marketing, recruitment, hospitality and legal.
                </p>
                <p>
                  Before TaaSFlow he was a strategist for Hilton, Marriott, Four Seasons and
                  Philips, and the brand and growth lead for more than 50 clients. He has built and
                  scaled talent acquisition campaigns across the US, LATAM, Europe and the Gulf,
                  with a focus on employer branding and reaching candidates in global talent
                  markets.
                </p>
                <p>He is also a professor of marketing at the Center of European Education.</p>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
                <a
                  href={CONTACT.linkedin}
                  target="_blank"
                  rel="noreferrer noopener me"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[color:var(--blue-600)] underline-offset-4 hover:underline"
                >
                  LinkedIn <ArrowUpRight className="h-4 w-4" aria-hidden />
                </a>
                <a
                  href={directContactMailto("About your article")}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[color:var(--blue-600)] underline-offset-4 hover:underline"
                >
                  <Mail className="h-4 w-4" aria-hidden /> Email John
                </a>
                <a
                  href={FGV_PROFILE}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[color:var(--blue-600)] underline-offset-4 hover:underline"
                >
                  Flow Group Ventures profile <ArrowUpRight className="h-4 w-4" aria-hidden />
                </a>
              </div>
            </div>
          </div>
        </PublicPage>
      </PublicSection>

      <PublicSection className="border-t border-[color:var(--rule)]">
        <PublicPage>
          <h2 className="font-[family-name:var(--brand-font-display)] text-3xl font-semibold tracking-tight text-[color:var(--ink)]">
            What John writes about
          </h2>
          <div className="mt-8 grid gap-x-10 gap-y-2 md:grid-cols-2">
            {TOPICS.map((t) => (
              <div key={t.title} className="border-t border-[color:var(--rule)] py-5">
                <h3 className="text-lg font-semibold text-[color:var(--ink)]">{t.title}</h3>
                <p className="mt-1.5 text-[color:var(--slate)]">{t.body}</p>
              </div>
            ))}
          </div>
        </PublicPage>
      </PublicSection>

      <PublicSection className="border-t border-[color:var(--rule)] bg-[color:var(--brand-mist)]/40">
        <PublicPage>
          <h2 className="font-[family-name:var(--brand-font-display)] text-3xl font-semibold tracking-tight text-[color:var(--ink)]">
            Articles by John
          </h2>
          <ul className="mt-8 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
            {ARTICLES.map((a) => (
              <li key={a.to}>
                <Link
                  to={a.to}
                  className="group flex min-h-16 items-center justify-between gap-6 py-4"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--faint)]">
                      {a.kind}
                    </span>
                    <span className="mt-1 block text-lg font-semibold text-[color:var(--ink)] group-hover:text-[color:var(--blue-600)]">
                      {a.title}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="h-5 w-5 shrink-0 text-[color:var(--blue-600)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </PublicPage>
      </PublicSection>

      <PublicSection className="border-t border-[color:var(--rule)]">
        <PublicPage className="max-w-3xl">
          <h2 className="font-[family-name:var(--brand-font-display)] text-3xl font-semibold tracking-tight text-[color:var(--ink)]">
            How John reviews an article
          </h2>
          <ul className="mt-6 space-y-3 text-[color:var(--ink)]">
            {STANDARDS.map((s) => (
              <li key={s} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--blue-600)]"
                />
                <span>{s}</span>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-xs text-[color:var(--brand-navy)]/70">
            {PRIOR_EXPERIENCE_DISCLAIMER}
          </p>
        </PublicPage>
      </PublicSection>
    </SiteShell>
  );
}
