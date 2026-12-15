/**
 * SINGLE SOURCE OF TRUTH for this site's own canonical origin (schema.org
 * markup, sitemaps, absolute URLs). SITE_URL must be set in the environment at
 * BOTH build time and runtime; the fallback is the production domain so that a
 * missing variable degrades to the right site rather than an old preview one.
 */
export function siteUrl(): string {
  const fromEnv = typeof process !== "undefined" ? process.env?.["SITE_URL"] : undefined;
  // bbusiness.online is a separate WordPress site now; an old env value pointing there is ignored.
  const v = fromEnv?.trim() && !/bbusiness/i.test(fromEnv) ? fromEnv.trim() : "https://businessidea.io";
  return v.replace(/\/+$/, "");
}

/**
 * The canonical URL for a path on THIS site.
 *
 * Every public absolute URL is built from `siteUrl()`, so moving domains is one
 * environment variable and nothing else. A hand-typed domain anywhere in the
 * codebase survives a domain change silently and points crawlers at the old
 * site, which is what this exists to prevent.
 *
 * Query strings and fragments are dropped deliberately: `/browse?page=2` and
 * `/browse` are one page to a crawler, and a canonical that varies by query
 * parameter splits a single page into many in the index.
 */
export function canonicalUrl(pathname: string): string {
  const path = (pathname || "/").split("?")[0]!.split("#")[0]!;
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  // The homepage keeps its trailing slash so the canonical matches the URL the
  // server actually serves rather than a bare origin.
  return trimmed === "" ? `${siteUrl()}/` : `${siteUrl()}/${trimmed}`;
}

/**
 * SINGLE SOURCE OF TRUTH for the contact-address domain.
 *
 * Eight addresses were typed across `contact.tsx` and the policy pages, so
 * the trial deployment served a `hello@` address on the old domain — a
 * domain the visitor was not on, naming a mailbox nobody reads. A domain is
 * infrastructure, not a brand name; the brand is BusinessIdea.io,
 * and the host follows the deployment.
 *
 * `import.meta.env`, NOT `process.env`. These addresses render in the browser,
 * and `process` does not exist there — `siteUrl()` guards for that and falls
 * back, which is correct for a server-rendered canonical but would make the
 * server and the client disagree here and throw a hydration mismatch. A
 * `VITE_`-prefixed variable is inlined at build time and reads identically on
 * both sides.
 */
export function contactEmailDomain(): string {
  const fromEnv = import.meta.env["VITE_CONTACT_EMAIL_DOMAIN"] as string | undefined;
  const v = fromEnv?.trim() && !/bbusiness/i.test(fromEnv) ? fromEnv.trim() : "businessidea.io";
  return v.replace(/^@+/, "");
}

/**
 * The ONE public address. `contact@` and nothing else.
 *
 * There were four — hello@, research@, privacy@ and security@ — and none of
 * them was a mailbox anyone reads. A contact page that lists addresses which
 * bounce is worse than one that lists a single address that works, and on an
 * AdSense review a dead contact route is exactly the kind of thing that reads
 * as an unmaintained site.
 *
 * The local part is fixed and only the domain is configurable, so switching
 * deployments cannot silently invent `research@` on a host that has no such
 * mailbox.
 */
export function contactEmail(): string {
  return `contact@${contactEmailDomain()}`;
}

/**
 * SINGLE SOURCE OF TRUTH for whether this deployment may be indexed.
 *
 * Defaults to TRUE so the production site behaves normally with no variable
 * set. Setting `SITE_INDEXABLE=false` on a deployment turns the whole site
 * into a staging site in one move, read at request time with no rebuild:
 *
 *   - `robots.txt` becomes `Disallow: /`
 *   - every page emits `<meta name="robots" content="noindex,nofollow">`
 *   - every sitemap returns an empty urlset
 *
 * All three matter together. A `noindex` tag alone still lets crawlers walk
 * the site, and a `Disallow` alone is worse than nothing: a blocked page can
 * still be indexed from a link elsewhere, and because the crawler may not
 * fetch it, it never reads the `noindex` that would have removed it. The
 * teardown order that follows from this is deliberate -- serve `noindex` with
 * crawling still ALLOWED until the URLs have dropped out, and only then
 * block. Doing both at once is the usual reason a de-indexed domain stays in
 * the index for months.
 */
export function siteIndexable(): boolean {
  // Founder decision (1 Dec 2026): this app moves to the premium domain and must stay
  // noindex,nofollow everywhere, with no sitemaps, until the founder says otherwise.
  // bbusiness.online now runs on WordPress and is the only site under AdSense review.
  return false;
}

/**
 * SINGLE SOURCE OF TRUTH for the WordPress blog.
 *
 * To point the blog at a different WordPress instance, change this ONE line
 * (or set the WORDPRESS_SITE_URL environment variable, which wins over it).
 * Nothing else in the codebase hardcodes a WordPress URL.
 */
export const DEFAULT_WORDPRESS_SITE_URL = "https://nutrizoe.in";

/** Resolved at request time so an env override can swap sites with no rebuild. */
export function wordpressSiteUrl(): string {
  const fromEnv = typeof process !== "undefined" ? process.env?.["WORDPRESS_SITE_URL"] : undefined;
  return (fromEnv?.trim() || DEFAULT_WORDPRESS_SITE_URL).replace(/\/+$/, "");
}

export function wordpressApiBase(): string {
  return `${wordpressSiteUrl()}/wp-json/wp/v2`;
}

/**
 * SINGLE SOURCE OF TRUTH for the publishing entity behind this site.
 *
 * Every page asserts what it is about; none of them asserted who stands behind
 * it. `Organization` as `publisher` is the signal search engines and AI
 * crawlers use to attach authorship and accountability to content, and it was
 * absent from the whole codebase.
 *
 * `sameAs` is deliberately empty. It is meant to list profiles the same
 * organisation genuinely controls, and inventing URLs there is worse than
 * omitting it -- a broken or wrong profile is a trust signal pointing the
 * wrong way. Fill it in when the real accounts exist.
 */
/**
 * SINGLE SOURCE OF TRUTH for the community figure.
 *
 * The house rule is that every number traces to a real source. This one does
 * — it is the founder's own count of groups he owns — but a membership count
 * is true on the day it is taken and wrong the day after, so it is published
 * WITH the date it was counted. A dated snapshot stays honest forever; a bare
 * figure quietly becomes a false claim the moment someone joins.
 *
 * Update both fields together, or not at all.
 */
export const COMMUNITY = {
  members: 5737,
  groups: 2,
  /** ISO date the count was taken. */
  countedOn: "2026-09-20",
  countedOnLabel: "20 September 2026",
} as const;

/** `5,737` — grouped the way a reader expects, not the way JS prints it. */
export function communityMembers(): string {
  return COMMUNITY.members.toLocaleString("en-IN");
}

/**
 * The people behind the content, declared once.
 *
 * This is the half of E-E-A-T the site had no answer for. Every page named
 * its publisher and none of them named a human, so 409 researched blueprints
 * published with nobody accountable for them. Google's guidance on
 * AI-assisted content asks who, how and why; this is the who, and `/about`
 * is the how and the why.
 *
 * Every credential here is checkable. Nothing is added that cannot be.
 */
export type TeamMember = {
  name: string;
  /** What they actually do here, not a title for its own sake. */
  role: string;
  credential: string;
};

/**
 * 15 Dec 2026, founder's instruction: the founder is Siva Charan V, who owns
 * BusinessIdea.io through his company Ethical Founder. Everyone else named on
 * the site is a supporter, never a co-founder. Nothing is said about him here
 * that he has not stated himself.
 */
export const FOUNDER: TeamMember = {
  name: "Siva Charan V",
  role: "Founder. Owns BusinessIdea.io through Ethical Founder, and every blueprint is published under his name.",
  credential: "Founder, Ethical Founder (ethicalfounder.in)",
};

/** The editorial supporter named as reviewer on blog posts. */
export const EDITOR: TeamMember = {
  name: "Chandini",
  role: "Supporter. Editorial and quality review, and the first reader of every idea.",
  credential: "B.E. Electronics and MBA, Anna University Regional Campus, Madurai",
};

export const RESEARCHER: TeamMember = {
  name: "Kartik Ramaswamy",
  role: "Supporter. Researches and checks the blueprints before the founder signs them off.",
  credential: "B.E. Computer Science and MBA, Anna University Regional Campus, Madurai",
};

export const TEAM: TeamMember[] = [
  FOUNDER,
  RESEARCHER,
  EDITOR,
  {
    name: "Muthuraj Iyer",
    role: "Supporter. Research and verification. Volunteers his time and takes nothing for it.",
    credential: "B.E. Computer Science and MBA, Anna University Regional Campus, Madurai",
  },
  {
    name: "Prathap Purohit",
    role: "Supporter. Replies to roughly half the email that reaches us, and is learning the rest of it as he goes.",
    credential: "B.E. Computer Science, Anna University Regional Campus, Madurai",
  },
];

/**
 * The brand is one name, everywhere: logo, titles, meta, footer and schema.
 * A short abbreviation alone reads as one with nothing behind it, and "BBusiness"
 * came from the domain rather than the brand — a reader seeing three variants
 * cannot form a stable idea of who this is, and neither can Google.
 */
export const ORGANISATION_NAME = "BusinessIdea.io";
export const ORGANISATION_LEGAL_NAME = "BusinessIdea.io";

/** The official social profiles, given by the founder on 2026-10-02. */
export const X_PROFILE_URL = "https://x.com/bbusinessidea";
export const PINTEREST_PROFILE_URL = "https://in.pinterest.com/bbusinessideaonline/";
export const FACEBOOK_PROFILE_URL = "https://www.facebook.com/profile.php?id=61594714933614";
/** Discord user profile, from the account ID the founder gave on 2026-10-02. */
export const DISCORD_PROFILE_URL = "https://discord.com/users/1555678143233130547";

export function organisationSameAs(): string[] {
  const fromEnv = typeof process !== "undefined" ? process.env?.["SITE_SAME_AS"] : undefined;
  const extra = (fromEnv ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return Array.from(
    new Set([X_PROFILE_URL, PINTEREST_PROFILE_URL, FACEBOOK_PROFILE_URL, ...extra]),
  );
}

/**
 * The founder and supporter profiles, for `/founders`.
 *
 * Every sentence below is already published on `/about` — the corporate job
 * in Delhi, the three platforms and four ideas, the campus and the year, the
 * curry point, the WhatsApp communities. Nothing is added
 * here that is not already written there, because a second page making a
 * larger claim than the first is exactly the drift this file exists to stop.
 *
 * `slug` is the anchor on `/founders` AND the fragment every author link and
 * every `Person` reference resolves to, so a byline always lands on the
 * paragraph that backs it up rather than at the top of a long page.
 *
 * The founder first, then the supporters. `FOUNDER_PROFILES` is the whole
 * list and the page renders whatever it finds, so adding Muthuraj and Prathap
 * is one entry each and no layout work.
 */
export type FounderProfile = TeamMember & {
  slug: string;
  /** One line under the name — what they are, not a job title. */
  standfirst: string;
  /** The bio, one string per paragraph. */
  bio: string[];
};

export const FOUNDER_PROFILES: FounderProfile[] = [
  {
    ...FOUNDER,
    slug: "siva-charan-v",
    standfirst: "Founder. BusinessIdea.io is his, run through his company, Ethical Founder.",
    bio: [
      "Siva Charan V is the founder of BusinessIdea.io and of Ethical Founder (ethicalfounder.in). BusinessIdea.io is an official website of the Ethical Founder ecosystem: Ethical Founder creates the database, operates it and sells access to it, and the site is not affiliated with any other company.",
      "Every blueprint here is published under his name, and the final say on what goes live is his. The people below support the work: they research, check, read and answer email, and he signs off.",
    ],
  },
  {
    ...RESEARCHER,
    slug: "kartik-ramaswamy",
    standfirst: "Supporter. Researches and checks the blueprints.",
    bio: [
      "Kartik Ramaswamy is an engineer. He is from Tamil Nadu, he works a corporate job in Delhi, and like a few million other people he spent years quietly wanting to start something of his own. He is the son of Veerabhadra Swami and Manikyamba. He studied computer science and then an MBA at Anna University Regional Campus, Madurai, passing out in 2012.",
      "His own story is one reason this library is built the way it is. He paid a platform twenty dollars plus tax to validate a business idea, wrote his prompts properly, and got a generic answer back. He assumed the platform was the problem rather than the pattern, so he tried a second at twenty euros plus tax, and a third at five to nine dollars with add-on credits. Four ideas, three platforms, the same shape of answer every time, and the credits spent the moment he pressed the button. One had no refund policy at all. Another, several emails in, offered half the money back.",
      "He could absorb it. That was the part that stayed with him — if this is what it costs someone with a salary to find out an answer is useless, what happens to someone with nothing to spend in the first place? He and Chandini run two WhatsApp communities between them, and when they started asking, the same story came back from all directions.",
      "He researches and checks blueprints around the corporate job — evenings, weekends, and the hours nobody else wanted — before the founder signs them off.",
    ],
  },
  {
    ...EDITOR,
    slug: "chandini",
    standfirst:
      "Supporter. The first reader of every idea, and the only one of us with real customers.",
    bio: [
      "Chandini supports the editorial side of BusinessIdea.io. She and Kartik met at Anna University Regional Campus, Madurai, doing the same MBA; her engineering is in electronics.",
      "She runs a curry point she started herself, near his office — which makes her the only one of the team currently running a business with real customers, real margins and real days when nobody turns up. She does not let the rest of us forget it, and she is right not to.",
      "A lot of what this site says about first customers comes from her rather than from a spreadsheet. She does the editorial and quality review here and reads every idea before anyone else does, which is the check that keeps a blueprint from going out sounding confident about something nobody has actually done.",
    ],
  },
];

/** The profile a byline points at. Falls back to the founder, who signs off. */
export function founderProfile(name: string): FounderProfile {
  return FOUNDER_PROFILES.find((profile) => profile.name === name) ?? FOUNDER_PROFILES[0]!;
}
