import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { authClient } from "@/lib/auth-client";
import { SETTINGS_FEED } from "@/lib/bi-plans";
import { usePartnersEmail } from "@/lib/live-contact";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";

/**
 * Partner program (19 Dec 2026): open page, the same shape big affiliate programs use: what it pays,
 * four steps, who it is for, FAQ, then the apply form. The form calls rpc bi_partner_apply (pending row
 * in partners); the owner approves it in the CMS Business column, which creates the code, login,
 * coupon and welcome email. Rules (share, coupon, hold days, minimum payout) are read live from
 * BBI Settings, so nothing here goes stale when the owner changes them.
 */
export const Route = createFileRoute("/partners")({
  head: () =>
    metaFor(
      "Partner program | BusinessIdea.io",
      "Join the BusinessIdea.io partner program free: share your link and coupon, and earn on every pass sold through them.",
    ),
  component: PartnersPage,
});

type Rules = { partner_pct?: number; coupon_pct?: number; hold_days?: number; min_payout?: number };

function PartnersPage() {
  const partnersEmail = usePartnersEmail();
  const [rules, setRules] = useState<Rules>({});
  const [f, setF] = useState({ name: "", email: "", phone: "", platform: "YouTube", url: "", language: "", state: "", upi: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    void fetch(SETTINGS_FEED, { credentials: "omit" })
      .then((r) => (r.ok ? (r.json() as Promise<Rules>) : {}))
      .then(setRules)
      .catch(() => undefined);
  }, []);

  const share = rules.partner_pct ? `${rules.partner_pct}%` : "a share";
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function apply(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { data, error: e } = await authClient.rpc("bi_partner_apply", {
      p_full_name: f.name,
      p_email: f.email,
      p_phone: f.phone,
      p_platform: f.platform,
      p_channel_url: f.url,
      p_language: f.language,
      p_state: f.state,
      p_upi_id: f.upi,
    });
    setBusy(false);
    const r = data as { ok?: boolean; error?: string } | null;
    if (e || !r?.ok) {
      setError(r?.error || "Could not send your application just now. Please try again.");
      return;
    }
    setDone(true);
  }

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Partner program</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">PARTNER PROGRAM</p>
          <h1>
            Earn with <em>BBI</em>
          </h1>
          <p>
            Free to join. Share your own link and coupon, and earn {share} of every pass sold through them. Your buyers save
            {rules.coupon_pct ? ` ${rules.coupon_pct}%` : ""} with your coupon.
          </p>
          <div className="bi-links">
            <a className="bi-btn is-primary" href="#apply">
              Become a partner
            </a>
            <a className="bi-btn" href="/login">
              Partner log in
            </a>
          </div>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap">
            <h2 className="bi-section-title">Join in four steps</h2>
            <div className="bi-grid2">
              <section className="bi-box bi-copy">
                <h3>1. Apply</h3>
                <p>Fill the short form below with your channel link. It takes a minute.</p>
                <h3>2. Get approved</h3>
                <p>We open every channel by hand. Once approved, your login, link and coupon reach your email.</p>
              </section>
              <section className="bi-box bi-copy">
                <h3>3. Share</h3>
                <p>Post your link or coupon in your videos, posts and groups. Every click and order shows on your dashboard.</p>
                <h3>4. Get paid</h3>
                <p>
                  Each paid order earns you {share}, once per order.
                  {rules.hold_days ? ` It is held ${rules.hold_days} days for refunds,` : ""} then paid to your UPI
                  {rules.min_payout ? ` once you reach ₹${rules.min_payout}` : ""}.
                </p>
              </section>
            </div>

            <h2 className="bi-section-title">Who it is for</h2>
            <section className="bi-box bi-copy">
              <p>
                Creators who talk about business, side income, stocks, SaaS or AI tools, on YouTube, Instagram, WhatsApp, Telegram or a
                blog. Any language, any state. You need an active channel with real followers; we check each one.
              </p>
            </section>

            <h2 className="bi-section-title">Questions</h2>
            <section className="bi-box bi-copy">
              <h3>Does it cost anything?</h3>
              <p>No. Joining is free, and there is nothing to buy.</p>
              <h3>Where do I see my earnings?</h3>
              <p>On your partner dashboard: clicks, paid orders, money on hold, money ready to pay, and every payout.</p>
              <h3>Do I get the library free?</h3>
              <p>No. Partners share the site; the idea library stays for paid members.</p>
              <h3>What is not allowed?</h3>
              <p>Buying through your own link, fake orders, spam and misleading claims. Those orders earn nothing and can end the partnership.</p>
            </section>

            <h2 className="bi-section-title" id="apply">
              Apply now
            </h2>
            <section className="bi-box">
              {done ? (
                <p className="bi-msg">
                  Thanks. We check every channel by hand and reply by email
                  {partnersEmail ? ` from ${partnersEmail}` : ""}. Keep an eye on your spam folder.
                </p>
              ) : (
                <form className="bi-form" onSubmit={apply}>
                  {error ? <p className="bi-msg is-error">{error}</p> : null}
                  <label className="bi-field">
                    <span>Full name</span>
                    <input required autoComplete="name" value={f.name} onChange={set("name")} />
                  </label>
                  <label className="bi-field">
                    <span>Email</span>
                    <input type="email" required autoComplete="email" value={f.email} onChange={set("email")} />
                  </label>
                  <label className="bi-field">
                    <span>Phone (WhatsApp)</span>
                    <input inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} />
                  </label>
                  <label className="bi-field">
                    <span>Main platform</span>
                    <select value={f.platform} onChange={set("platform")}>
                      <option>YouTube</option>
                      <option>Instagram</option>
                      <option>WhatsApp</option>
                      <option>Telegram</option>
                      <option>Blog</option>
                      <option>Other</option>
                    </select>
                  </label>
                  <label className="bi-field">
                    <span>Channel or page link</span>
                    <input type="url" required placeholder="https://" value={f.url} onChange={set("url")} />
                  </label>
                  <label className="bi-field">
                    <span>Language</span>
                    <input placeholder="Telugu" value={f.language} onChange={set("language")} />
                  </label>
                  <label className="bi-field">
                    <span>State</span>
                    <input placeholder="Andhra Pradesh" value={f.state} onChange={set("state")} />
                  </label>
                  <label className="bi-field">
                    <span>UPI ID for payouts</span>
                    <input value={f.upi} onChange={set("upi")} />
                  </label>
                  <button className="bi-btn is-primary" type="submit" disabled={busy}>
                    {busy ? "Sending…" : "Send application"}
                  </button>
                </form>
              )}
            </section>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
