/**
 * Paid access (2026-12-15). BusinessIdea.io is sold and billed by Ethical Founder:
 * every Buy button goes to /buy/<plan> on this site, which sends the buyer to the
 * BusinessIdea.io sales page on ethicalfounder.in (WooCommerce + Cashfree). When a
 * separate payment account for businessidea.io is approved, only CHECKOUT_PAGE
 * changes; every Buy button and every partner link (/r/CODE) keeps working.
 *
 * Prices are set on the three WooCommerce products only. The numbers below are the
 * fallback shown until the live prices load from PRICES_FEED.
 */
export const CHECKOUT_PAGE = "https://ethicalfounder.in/business-ideas-database-subscription/";
export const PRICES_FEED = "https://ethicalfounder.in/wp-json/ef-bi/v1/prices";
/** BBI Settings (19 Dec 2026): WooCommerce > BBI Settings on the shop; its checkout page overrides CHECKOUT_PAGE. */
export const SETTINGS_FEED = "https://ethicalfounder.in/wp-json/ef-bi/v1/settings";
export const SELLER_NAME = "Ethical Founder";
export const SELLER_REFUND_POLICY = "https://ethicalfounder.in/refund-and-cancellation-policy/";
export const SUPPORT_EMAIL = "Admin@ethicalfounder.in";

/** Partner code cookie set by /r/CODE, read by /buy/<plan>. */
export const REF_COOKIE = "bi_ref";
export const REF_COOKIE_DAYS = 30;

export type PlanCode = "browse" | "full" | "lifetime";

export type Plan = {
  code: PlanCode;
  name: string;
  term: string;
  /** One line under the price: what the pass is for. */
  pitch: string;
  price: number;
  features: { text: string; included: boolean }[];
  best?: boolean;
  /** Square 3D pass image (public/images/plans), also the WooCommerce product image. */
  image: string;
  imageAlt: string;
};

/*
 * 15 Dec 2026, founder: each pass must show its full value. Browse is reading only, with no AI
 * checks; Full Access adds instant Validate on the reader's own AI tool (no API key, no credits)
 * and comparing up to four ideas (MAX_SHORTLIST in founder-workspace.ts); Lifetime is everything,
 * for life. Every line here must stay true of the site. The sales page on ethicalfounder.in
 * (page 19903) carries the same lists.
 */
export const PLANS: Plan[] = [
  {
    code: "browse",
    image: "/images/plans/bbi-browse-pass-30-days-india-business-ideas.webp",
    imageAlt: "BBI Browse Pass card for reading every business idea page for 30 days",
    name: "Browse Pass",
    term: "30 days",
    pitch: "Just the ideas: read and browse, no AI checks.",
    price: 199,
    features: [
      { text: "Every business idea page in the library", included: true },
      { text: "The four answers on each idea: who pays you, how the money works, what hurts in year one, the verdict", included: true },
      { text: "Every category and topic, with search", included: true },
      { text: "Startup calculators", included: true },
      { text: "Guides, case studies and the failed-startups library", included: true },
      { text: "Validate (AI checks on an idea)", included: false },
      { text: "AI comparison of ideas", included: false },
    ],
  },
  {
    code: "full",
    image: "/images/plans/bbi-full-access-2-months-business-ideas-validate-india.webp",
    imageAlt: "BBI Full Access card with business ideas and the Validate button for two months",
    name: "Full Access",
    term: "2 months",
    pitch: "Read, check and compare: instant Validate on your own AI tool.",
    price: 299,
    features: [
      { text: "Everything in Browse Pass", included: true },
      { text: "Instant Validate on any idea: one tap sends the idea and its research to the AI tool you already use", included: true },
      { text: "Runs on your own account: no API key, no credits, nothing extra to pay", included: true },
      { text: "Checks fitted to your town, budget and time", included: true },
      { text: "Compare up to four ideas side by side, then continue the comparison with AI", included: true },
      { text: "Founder tools: customer persona, interview, lean canvas, one-page plan, competitor check", included: true },
      { text: "Unlimited checks for 2 months", included: true },
    ],
  },
  {
    code: "lifetime",
    image: "/images/plans/bbi-lifetime-access-business-ideas-india-best-value.webp",
    imageAlt: "BBI Lifetime Access card, best value, every business idea for life",
    name: "Lifetime Access",
    term: "Pay once, yours for life",
    pitch: "Everything in Full Access, for life. One payment.",
    price: 399,
    best: true,
    features: [
      { text: "Everything in Full Access, for life", included: true },
      { text: "Every idea and category added later", included: true },
      { text: "Unlimited Validate and comparisons, for life", included: true },
      { text: "One payment: no renewal, no auto-debit", included: true },
    ],
  },
];

export function isPlanCode(value: string): value is PlanCode {
  return value === "browse" || value === "full" || value === "lifetime";
}

/** A partner code as stored everywhere: A–Z, 0–9, _ and -, upper case, at most 30. */
export function cleanRef(raw: string | null | undefined): string {
  return (raw ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30).toUpperCase();
}

/** Where /buy/<plan> sends the buyer. */
export function checkoutUrl(plan: PlanCode, ref: string, page: string = CHECKOUT_PAGE): string {
  const url = new URL(page);
  url.searchParams.set("plan", plan);
  if (ref) url.searchParams.set("ref", ref);
  return url.toString();
}

/** WooCommerce product of each pass on ethicalfounder.in (checked 16 Dec 2026). */
export const PRODUCT_IDS: Record<PlanCode, number> = { browse: 19894, full: 19895, lifetime: 19896 };

/** Where /checkout/<plan> sends the buyer: the shop checkout with that pass already in the cart. */
export function directCheckoutUrl(plan: PlanCode, ref: string, page: string = CHECKOUT_PAGE): string {
  const url = new URL("/checkout/", page);
  url.searchParams.set("add-to-cart", String(PRODUCT_IDS[plan]));
  if (ref) url.searchParams.set("ref", ref);
  return url.toString();
}

export type LivePrice = { price: number; regular_price: number; on_sale: boolean; sale_ends: string | null };

/** Live prices from the products on ethicalfounder.in, or null if the feed is unreachable. */
export async function fetchLivePrices(): Promise<Partial<Record<PlanCode, LivePrice>> | null> {
  try {
    const res = await fetch(PRICES_FEED, { credentials: "omit" });
    if (!res.ok) return null;
    return (await res.json()) as Partial<Record<PlanCode, LivePrice>>;
  } catch {
    return null;
  }
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
