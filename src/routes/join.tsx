import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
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

// Members-only mode (founder, 16 Dec 2026): the landing page every visitor without a pass sees.
// Home sends them here (src/lib/site-gate.ts). No idea counts, no tool names, and never how
// Validate works. Pass buttons go to /checkout/<plan>, straight to the shop checkout.
export const Route = createFileRoute("/join")({
  head: () =>
    metaFor(
      "BusinessIdea.io: researched business ideas for India, for members",
      "Thousands of researched business ideas for India. Pick a pass, pay once on ethicalfounder.in, and your login reaches your email in minutes.",
    ),
  component: JoinPage,
});

const LINES: Record<PlanCode, string> = {
  browse: "Read every idea, category, guide and calculator for 30 days.",
  full: "Everything in Browse Pass, plus Validate and side-by-side comparison of ideas, for 2 months.",
  lifetime: "Everything in Full Access, for life. One payment, no renewal, no auto-debit.",
};

const ANSWERS = [
  { title: "Who will pay you", text: "The exact customer for the idea, where you find them and why they would hand you money." },
  { title: "How the money works", text: "What you charge, what it costs you, and where the profit really comes from." },
  { title: "What hurts in year one", text: "The problems that sink a first year, said plainly before you spend a rupee." },
  { title: "A straight verdict", text: "Who should start it, who should not, and when the honest answer is do not build this one." },
];

function JoinPage() {
  const supportEmail = useSupportEmail();
  const [live, setLive] = useState<Partial<Record<PlanCode, LivePrice>> | null>(null);
  const [ref, setRef] = useState("");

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

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">MEMBERS ONLY</p>
          <h1>
            The address for business <em>ideas</em>
          </h1>
          <p>
            Thousands of researched business ideas for India, each written for someone starting from zero. The
            library is open to members: pick a pass, pay once, and your login reaches your email within minutes.
          </p>
          <div className="bi-paid bi-hero-cta">
            <a className="bi-btn is-primary" href="#passes">
              See the passes
            </a>
            <a className="bi-btn" href="/login">
              Already a member? Log in
            </a>
          </div>
        </V2PageHero>

        <div className="bi-paid">
          <div className="bi-wrap">
            <h2 className="bi-section-title">What every idea page answers</h2>
            <div className="bi-answers">
              {ANSWERS.map((a) => (
                <section key={a.title} className="bi-box">
                  <h3>{a.title}</h3>
                  <p>{a.text}</p>
                </section>
              ))}
            </div>

            <h2 className="bi-section-title" id="passes">
              Pick your pass
            </h2>
            <div className="bi-plans">
              {PLANS.map((plan) => {
                const price = live?.[plan.code];
                const now = price?.price ?? plan.price;
                const was = price?.on_sale && price.regular_price > now ? price.regular_price : null;
                const href = `/checkout/${plan.code}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`;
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
                    <p className="bi-pitch">{LINES[plan.code]}</p>
                    <a className="bi-btn" href={href}>
                      Get {plan.name}
                    </a>
                  </div>
                );
              })}
            </div>

            <p className="bi-note">
              Payment is handled by {SELLER_NAME} (ethicalfounder.in) through Cashfree, so your bank or UPI
              statement will show {SELLER_NAME}. Access is delivered at once, so payments are final except for
              duplicate payments; see the{" "}
              <a href={SELLER_REFUND_POLICY} rel="noopener">
                refund and cancellation policy
              </a>
              . Full details of each pass are on the <a href="/pricing">pricing page</a>.
            </p>

            <div className="bi-grid2">
              <section className="bi-box">
                <h2>How it works</h2>
                <ol>
                  <li>Pick a pass. Checkout on ethicalfounder.in asks only your name, email and phone number.</li>
                  <li>Your login ID and password reach your email within a few minutes.</li>
                  <li>
                    Log in at <a href="/login">businessidea.io/login</a> and the whole library opens.
                  </li>
                </ol>
              </section>
              <section className="bi-box bi-copy">
                <h2>Need help?</h2>
                <p>
                  Paid but no login in your inbox? Check spam first, then write to{" "}
                  <a href={`mailto:${supportEmail}`}>{supportEmail}</a> with your order number.
                </p>
                <p>BusinessIdea.io is built by Siva Charan.</p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
