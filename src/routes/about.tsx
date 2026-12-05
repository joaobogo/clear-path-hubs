import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell, PublicPage, PublicSection } from "@/components/marketing/site-shell";
import { marketingHead } from "@/lib/marketing/head";
import { OFFER_CATEGORY } from "@/config/offer-facts";
import { PageConnections } from "@/components/marketing/page-connections";
import { DIRECT_CONTACTS, directContactMailto } from "@/config/direct-contact";

// ─── LEADERSHIP — single source of truth for the named leadership narrative ──
// Canonical version: the two named leaders published on Flow Group Ventures'
// reviewed leadership register (Brøgger as CEO, Bogo Kasprzak as CMO). Name
// spellings follow that register: "Christian Brøgger" (ø) and
// "João (John) Bogo Kasprzak".
// Employers named in a bio are PRIOR EMPLOYERS/PROGRAMMES of that individual,
// never TaaSFlow clients — the disclaimer below is rendered with the cards and
// must stay whenever an employer brand is named.
// A `linkedin` value is published only when the profile has been confirmed to
// belong to that person. Leave it empty rather than link an unverified slug.
const LEADERS = [
  {
    name: "Christian Brøgger",
    title: "Chief Executive Officer",
    location: "North America · Europe",
    photoUrl: "/__l5e/assets-v1/15766c52-abcb-4608-ada7-4a2c2a5b34e9/christian-brogger.jpg",
    linkedin: DIRECT_CONTACTS[1]!.linkedin,
    quote: "Great hiring starts with great process. We just made it repeatable.",
    bio: "25 years designing and driving value creation across Fortune 500s and private equity. Former Director at UBS Investment Bank, and led strategic programmes for Google, Barclays, HSBC, IBM and AstraZeneca. Pragmatic and disruption-minded, with technology as the enabler — and deep experience working directly with leadership teams to execute business strategy.",
    tags: [
      "Process excellence",
      "Enterprise transformation",
      "Global delivery",
      "Operational strategy",
    ],
  },
  {
    name: "João (John) Bogo Kasprzak",
    title: "Chief Marketing Officer",
    location: "Global · LATAM lead",
    photoUrl: "/__l5e/assets-v1/be65771c-f2ae-41cd-b895-a60020362f38/joao-bogo.jpg",
    // Confirmed by the owner, 1 Nov 2026 (src/config/direct-contact.ts).
    linkedin: DIRECT_CONTACTS[0]!.linkedin,
    email: DIRECT_CONTACTS[0]!.email,
    authorPage: "/about/john-kasprzak",
    quote:
      "The best candidates aren't looking. You need to know where they are and how to reach them.",
    bio: "Former strategist for Hilton, Marriott, Four Seasons and Philips. Has built and scaled talent acquisition campaigns across the US, LATAM, Europe and the Gulf, focused on employer branding, global talent markets and building real connections at scale.",
    tags: [
      "Global talent markets",
      "Employer branding",
      "Strategic partnerships",
      "Recruitment marketing",
    ],
  },
] as const;

// Rendered under the leadership cards, per the FGV disclaimer standard.
const PRIOR_EXPERIENCE_DISCLAIMER =
  "Organisations named above are prior employers and programmes of the individual concerned. They are not TaaSFlow clients and imply no endorsement of TaaSFlow.";

const PRINCIPLES = [
  {
    title: "Evidence over opinion",
    body: "Every score cites the CV passage it came from. If we cannot cite it, we do not claim it.",
  },
  {
    title: "Transparency by default",
    body: "The workspace you see is the same workspace we work in. Nothing lives in a private inbox.",
  },
  {
    title: "You own your pipeline",
    body: "You can export your candidate records at any time. No gatekeeping, no lock-in.",
  },
  {
    title: "Respect the candidate",
    body: "Candidates should hear back. Silence is not a delivery mode.",
  },
];

export const Route = createFileRoute("/about")({
  head: () =>
    marketingHead(
      undefined,
      "/about",
      {
        title: "About TaaSFlow | Recruiting Platform with Managed Execution",
        description:
          "TaaSFlow is a recruiting platform with managed execution. Every shortlist comes with the evidence behind each score, and package prices are fixed.",
      },
      {
        // Named leadership, matching the on-page cards exactly. Only fields
        // that are verifiably true are emitted — no sameAs for an unconfirmed
        // profile, no invented job history.
        scripts: [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "AboutPage",
              url: "https://taasflow.com/about",
              mainEntity: {
                "@type": "Organization",
                "@id": "https://taasflow.com/#organization",
                name: "TaaSFlow",
                url: "https://taasflow.com",
                employee: LEADERS.map((leader) => ({
                  "@type": "Person",
                  name: leader.name,
                  jobTitle: leader.title,
                  description: leader.bio,
                  worksFor: { "@id": "https://taasflow.com/#organization" },
                  ...(leader.linkedin ? { sameAs: [leader.linkedin] } : {}),
                })),
              },
            }),
          },
        ],
      },
    ),

  component: AboutPage,
});

function AboutPage() {
  return (
    <SiteShell>
      {/* Purpose */}
      <PublicSection className="pt-24">
        <PublicPage className="max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
            About TaaSFlow
          </p>
          <h1 className="mt-3 font-[family-name:var(--brand-font-display)] text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            The team behind TaaSFlow.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-[color:var(--brand-navy)]/80">
            {OFFER_CATEGORY}. We exist to make recruiting explainable again. Sourcing agents do the
            outreach. Recruiters review the evidence. You make the hiring decision.
          </p>
        </PublicPage>
      </PublicSection>

      {/* Leadership */}
      <PublicSection className="border-t border-[color:var(--brand-navy)]/10 bg-[color:var(--brand-mist)]/40 py-16">
        <PublicPage>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
            Leadership
          </p>
          <h2 className="mt-3 max-w-2xl font-[family-name:var(--brand-font-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
            Meet the leadership
          </h2>
          <p className="mt-4 max-w-2xl text-[color:var(--brand-navy)]/80">
            Careers built advising global enterprises. Now applying the same rigor to the world of
            hiring.
          </p>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {LEADERS.map((leader) => {
              const initials = leader.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("");
              return (
                <figure
                  key={leader.name}
                  className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[color:var(--rule)] bg-[color:var(--background)]"
                >
                  <div className="flex flex-col gap-5">
                    {leader.photoUrl ? (
                      <img
                        src={leader.photoUrl}
                        alt={leader.name}
                        loading="eager"
                        width={640}
                        height={640}
                        className="aspect-square w-full object-cover object-top"
                      />
                    ) : (
                      <div
                        aria-hidden
                        className="flex h-20 w-20 items-center justify-center rounded-full bg-[color:var(--blue-600)] font-[family-name:var(--brand-font-display)] text-2xl font-semibold text-white"
                      >
                        {initials}
                      </div>
                    )}
                    <figcaption className="min-w-0 px-6">
                      <p className="font-[family-name:var(--brand-font-display)] text-xl font-semibold text-[color:var(--brand-navy)]">
                        {leader.name}
                      </p>
                      <p className="text-sm font-medium text-[color:var(--brand-navy)]/80">
                        {leader.title}
                      </p>
                      {leader.location ? (
                        <p className="mt-0.5 text-xs text-[color:var(--brand-navy)]/80">
                          {leader.location}
                        </p>
                      ) : null}
                    </figcaption>
                  </div>

                  <blockquote className="mx-6 mt-5 border-l-2 border-[color:var(--brand-navy)]/20 pl-4 text-[color:var(--brand-navy)]">
                    <p className="text-base leading-relaxed">"{leader.quote}"</p>
                  </blockquote>

                  <p className="mx-6 mt-5 text-sm text-[color:var(--brand-navy)]/80">
                    {leader.bio}
                  </p>

                  <ul className="mx-6 mb-6 mt-5 flex flex-wrap gap-1.5">
                    {leader.tags.map((tag) => (
                      <li
                        key={tag}
                        className="rounded-full border border-[color:var(--brand-navy)]/12 bg-[color:var(--brand-mist)]/60 px-2.5 py-1 text-xs font-medium text-[color:var(--brand-navy)]/80"
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>

                  <div className="mx-6 mb-6 flex flex-wrap gap-x-5">
                    {leader.linkedin ? (
                      <a
                        href={leader.linkedin}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-[color:var(--brand-navy)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
                      >
                        Connect on LinkedIn →
                      </a>
                    ) : null}
                    {"authorPage" in leader && leader.authorPage ? (
                      <Link
                        to={leader.authorPage}
                        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-[color:var(--brand-navy)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
                      >
                        Articles by John →
                      </Link>
                    ) : null}
                    {"email" in leader && leader.email ? (
                      <a
                        href={directContactMailto()}
                        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-[color:var(--brand-navy)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
                      >
                        Email {leader.name.includes("John") ? "John" : leader.name.split(" ")[0]} →
                      </a>
                    ) : null}
                  </div>
                </figure>
              );
            })}
          </div>

          <p className="mt-6 max-w-3xl text-xs text-[color:var(--brand-navy)]/70">
            {PRIOR_EXPERIENCE_DISCLAIMER}
          </p>
        </PublicPage>
      </PublicSection>

      {/* Operating principles */}
      <PublicSection>
        <PublicPage>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/80">
            Operating principles
          </p>
          <h2 className="mt-3 max-w-2xl font-[family-name:var(--brand-font-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
            Four principles the product enforces.
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {PRINCIPLES.map((p, i) => (
              <div key={p.title} className="flex gap-5 border-t border-[color:var(--rule)] py-6">
                <span className="font-[family-name:var(--brand-font-display)] text-3xl font-semibold text-[color:var(--brand-navy)]/80">
                  0{i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-[color:var(--brand-navy)]">
                    {p.title}
                  </h3>
                  <p className="mt-2 text-sm text-[color:var(--brand-navy)]/80">{p.body}</p>
                </div>
              </div>
            ))}
          </div>
        </PublicPage>
      </PublicSection>

      <PublicSection id="story" className="scroll-mt-24 border-t border-[color:var(--rule)]">
        <PublicPage>
          <h2 className="text-3xl font-semibold text-[color:var(--ink)] sm:text-4xl">
            Why we built TaaSFlow.
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[color:var(--slate)]">
            Hiring teams should not have to choose between software that leaves them doing all the
            work and an agency that hides the process. We bring the ATS, recruiting and outreach
            into one subscription, with a shared workspace and visible reasoning.
          </p>
          <Link
            to="/how-it-works"
            className="mt-6 inline-flex min-h-11 items-center font-semibold text-[color:var(--blue-600)] underline underline-offset-4"
          >
            See how the search works →
          </Link>
        </PublicPage>
      </PublicSection>
      <PageConnections
        commercial={{
          to: "/how-it-works",
          label: "See how it works",
          desc: "The four steps behind TaaSFlow.",
        }}
        explainer={{
          to: "/solutions",
          label: "Who TaaSFlow is for",
          desc: "HR teams, operators, founders and staffing agencies.",
        }}
        resource={{
          to: "/case-studies",
          label: "Example engagements",
          desc: "Example engagements and how we measure them.",
        }}
        audience={{
          to: "/enterprise",
          label: "Working with enterprise",
          desc: "How large orgs adopt TaaSFlow.",
        }}
      />
    </SiteShell>
  );
}
