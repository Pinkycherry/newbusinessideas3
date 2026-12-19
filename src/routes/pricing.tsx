import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { useAuth } from "@/hooks/use-auth";
import {
  PLANS,
  SELLER_NAME,
  SELLER_REFUND_POLICY,
  cleanRef,
  fetchLivePrices,
  formatRupees,
  type LivePrice,
  type PlanCode,
} from "@/lib/bi-plans";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";
import { useSupportEmail } from "@/lib/live-contact";

// Paid access (2026-12-15): the three passes. Buy buttons go to /buy/<plan> (src/server.ts),
// which sends the buyer to the BusinessIdea.io sales page on ethicalfounder.in.
export const Route = createFileRoute("/pricing")({
  head: () =>
    metaFor(
      "Pricing | BusinessIdea.io",
      "Browse Pass, Full Access or Lifetime Access to every BusinessIdea.io idea page. Pay once, login by email in minutes.",
    ),
  component: PricingPage,
});

const PLAN_NAMES: Record<PlanCode, string> = { browse: "Browse Pass", full: "Full Access", lifetime: "Lifetime Access" };

function PricingPage() {
  const supportEmail = useSupportEmail();
  const [live, setLive] = useState<Partial<Record<PlanCode, LivePrice>> | null>(null);
  const [ref, setRef] = useState("");
  const auth = useAuth();

  useEffect(() => {
    setRef(cleanRef(new URLSearchParams(window.location.search).get("ref")));
    let cancelled = false;
    void fetchLivePrices().then((prices) => {
      if (!cancelled) setLive(prices);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signedInPlan = auth.status === "authenticated" && auth.planTier !== "none" ? auth : null;

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Pricing</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">PRICING</p>
          <h1>
            Pick your <em>pass</em>
          </h1>
          <p>
            Every idea page answers who will pay you, how the money actually works, what will hurt in the first
            year, and a straight verdict on who should and should not start it. Pay once, and your login reaches
            your email within minutes.
          </p>
        </V2PageHero>

        <div className="bi-paid">
          <div className="bi-wrap">
            {signedInPlan ? (
              <p className="bi-banner">
                You have {PLAN_NAMES[signedInPlan.planTier as PlanCode]}
                {signedInPlan.expiresAt
                  ? ` until ${new Date(signedInPlan.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`
                  : " for life"}
                . <a href="/account">Go to your account</a>
              </p>
            ) : null}

            <div className="bi-plans">
              {PLANS.map((plan) => {
                const price = live?.[plan.code];
                const now = price?.price ?? plan.price;
                const was = price?.on_sale && price.regular_price > now ? price.regular_price : null;
                const href = `/buy/${plan.code}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`;
                return (
                  <div key={plan.code} className={`bi-plan${plan.best ? " is-best" : ""}`}>
                    {plan.best ? <span className="bi-tag">Best value</span> : null}
                    <img className="bi-plan-img" src={plan.image} alt={plan.imageAlt} width={1080} height={1350} loading="lazy" decoding="async" />
                    <h2>{plan.name}</h2>
                    <p className="bi-price">
                      {was ? <del>{formatRupees(was)}</del> : null}
                      {formatRupees(now)}
                    </p>
                    <p className="bi-term">{plan.term}</p>
                    <p className="bi-pitch">{plan.pitch}</p>
                    {was && price?.sale_ends ? (
                      <p className="bi-sale">
                        Offer ends{" "}
                        {new Date(price.sale_ends).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}
                      </p>
                    ) : null}
                    <ul>
                      {plan.features.map((f) => (
                        <li key={f.text} className={f.included ? undefined : "is-no"}>
                          {f.included ? f.text : `No ${f.text}`}
                        </li>
                      ))}
                    </ul>
                    <a className="bi-btn" href={href}>
                      Buy {plan.name}
                    </a>
                  </div>
                );
              })}
            </div>

            <p className="bi-note">
              Payment is handled by {SELLER_NAME} (ethicalfounder.in) through Cashfree, so your bank or UPI
              statement will show {SELLER_NAME}. No GST is added. Access is delivered at once, so payments are final
              except for duplicate payments; see the{" "}
              <a href={SELLER_REFUND_POLICY} rel="noopener">
                refund and cancellation policy
              </a>
              . Already bought? <a href="/login">Log in</a>.
            </p>

            <div className="bi-grid2">
              <section className="bi-box">
                <h2>What happens after you pay</h2>
                <ol>
                  <li>Checkout on ethicalfounder.in asks only your name, email and phone number.</li>
                  <li>Your login ID and password show on the next page and reach your email within a few minutes.</li>
                  <li>
                    Log in at <a href="/login">businessidea.io/login</a> and change your password if you like.
                  </li>
                </ol>
              </section>
              <section className="bi-box bi-copy">
                <h2>Questions</h2>
                <h3>What is the Validate button?</h3>
                <p>
                  On every idea page, it sends that idea to your own AI assistant account so you can test it against
                  your money, time and city. Full Access and Lifetime Access include it.
                </p>
                <h3>I paid but did not get my login.</h3>
                <p>
                  Check your spam folder first. If it is not there, write to{" "}
                  <a href={`mailto:${supportEmail}`}>{supportEmail}</a> with your order number.
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
