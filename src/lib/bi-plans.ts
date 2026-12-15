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
  price: number;
  features: { text: string; included: boolean }[];
  best?: boolean;
};

export const PLANS: Plan[] = [
  {
    code: "browse",
    name: "Browse Pass",
    term: "30 days",
    price: 99,
    features: [
      { text: "Every business idea page", included: true },
      { text: "Who pays, the money, the risks, the verdict", included: true },
      { text: "Validate button", included: false },
    ],
  },
  {
    code: "full",
    name: "Full Access",
    term: "2 months",
    price: 199,
    features: [
      { text: "Every business idea page", included: true },
      { text: "Who pays, the money, the risks, the verdict", included: true },
      { text: "Validate button: test any idea against your own situation", included: true },
    ],
  },
  {
    code: "lifetime",
    name: "Lifetime Access",
    term: "Pay once, yours for life",
    price: 299,
    best: true,
    features: [
      { text: "Every business idea page", included: true },
      { text: "Every idea added later", included: true },
      { text: "Validate button: test any idea against your own situation", included: true },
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
export function checkoutUrl(plan: PlanCode, ref: string): string {
  const url = new URL(CHECKOUT_PAGE);
  url.searchParams.set("plan", plan);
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
