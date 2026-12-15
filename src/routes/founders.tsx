import { createFileRoute, Link } from "@tanstack/react-router";

import { ContentPage, Section, metaFor } from "@/components/glass-editorial";
import { SocialLinks } from "@/components/social-links";
import { JsonLd, personSchema } from "@/lib/schema";
import { FOUNDER_PROFILES, contactEmail } from "@/lib/site-config";

/**
 * The byline's destination.
 *
 * Every blueprint on this site is signed "Researched and signed off by" the
 * founder (Siva Charan V since 15 Dec 2026), and once that name went nowhere — 409 pages carrying an
 * author claim with no author page behind it, which is the weaker of the two
 * available signals. This is that page: `personUrl()` in schema.tsx resolves
 * both founders here, and the visible signature on every idea page links to
 * the same anchor the JSON-LD points at.
 *
 * `/about` is untouched and stays the home of the whole story and all four
 * people. This page is narrower on purpose: the two founders, their
 * credentials, and what each of them is actually accountable for. Every
 * sentence rendered here comes from `FOUNDER_PROFILES` in site-config, which
 * is drawn from `/about` and adds nothing to it.
 *
 * Two profiles today, four later. The page maps whatever is in the array.
 */
export const Route = createFileRoute("/founders")({
  head: () =>
    metaFor(
      "Founder and team | BusinessIdea.io",
      "Siva Charan V founded BusinessIdea.io and signs off every blueprint. His supporters Kartik Ramaswamy and Chandini research and review them.",
    ),
  component: FoundersPage,
});

function FoundersPage() {
  return (
    <>
      <JsonLd schema={FOUNDER_PROFILES.map((profile) => personSchema(profile))} />
      <ContentPage
        tone="brief"
        wide
        eyebrow="Founder and team"
        title="One founder signs off on"
        highlight="every blueprint here."
        intro="Not a company name, not a research team, not a model. The founder, Siva Charan V, signs every idea page on this site. His supporters research and review the work, and this is the page that backs it up."
      >
        {FOUNDER_PROFILES.map((profile) => (
          <Section key={profile.slug} heading={profile.name}>
            {/* The anchor sits on an empty span rather than the heading so the
                fragment lands above the card's own top padding instead of
                clipping the name under the sticky header. */}
            <span id={profile.slug} className="block scroll-mt-32" aria-hidden />
            <p className="text-lg font-semibold leading-snug text-foreground">
              {profile.standfirst}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {profile.credential}
            </p>
            <div className="mt-5 space-y-4 text-[1.05rem] leading-[1.75]">
              {profile.bio.map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
            </div>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{profile.role}</p>
          </Section>
        ))}

        <Section heading="Who else is behind this">
          <p className="text-[1.05rem] leading-[1.75]">
            Two more supporters work on BusinessIdea.io — Muthuraj Iyer, who does research and verification and has
            never taken a rupee for it, and Prathap Purohit, who answers roughly half the email that
            reaches us. They are on the{" "}
            <Link
              to="/about"
              className="font-semibold text-primary underline decoration-border underline-offset-4 hover:text-accent"
            >
              About page
            </Link>
            , along with the full story of why this site exists and how an idea actually gets made
            here.
          </p>
          <p className="mt-4 text-[1.05rem] leading-[1.75]">
            If something on a blueprint looks wrong, write to{" "}
            <a href={`mailto:${contactEmail()}`} className="mo-link font-semibold text-accent">
              {contactEmail()}
            </a>{" "}
            and a human reads it. That is the whole process.
          </p>
        </Section>

        <Section heading="Find BusinessIdea.io elsewhere">
          <p className="text-[1.05rem] leading-[1.75]">BusinessIdea.io's official profiles.</p>
          <SocialLinks />
        </Section>
      </ContentPage>
    </>
  );
}
