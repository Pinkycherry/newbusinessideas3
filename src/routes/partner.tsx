import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { useAuth } from "@/hooks/use-auth";
import { authClient, signOut } from "@/lib/auth-client";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";
import { usePartnersEmail } from "@/lib/live-contact";

/*
 * Partner dashboard (19 Dec 2026). A partner logs in with the login sent when the owner added
 * them in the Cherrry CMS (no pass needed) and sees only their own link, coupon, clicks, orders
 * and earnings, read through rpc my_partner() (security definer, matched to the signed-in user).
 */
export const Route = createFileRoute("/partner")({
  head: () => metaFor("Partner dashboard | BusinessIdea.io", "Your BBI partner link, coupon, clicks, orders and earnings."),
  component: PartnerPage,
});

type Partner = {
  name: string;
  status: string;
  rate_pct: number;
  coupon_pct: number;
  hold_days: number;
  min_payout_paise: number;
  upi_id: string | null;
  codes: string[];
  clicks_30d: number;
  clicks_all: number;
  orders: number;
  on_hold_paise: number;
  payable_paise: number;
  paid_paise: number;
  recent: { day: string; order_amount_paise: number; commission_paise: number; status: string; hold_until: string | null }[];
  payouts: { day: string; amount_paise: number; upi_reference: string | null }[];
};

const rupees = (paise: number) =>
  "₹" + (Number(paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const STATUS: Record<string, string> = {
  on_hold: "On hold",
  payable: "Ready to pay",
  paid: "Paid",
  void: "Not counted",
};

function PartnerPage() {
  const partnersEmail = usePartnersEmail();
  const auth = useAuth();
  const [data, setData] = useState<Partner | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const signedIn = auth.status === "authenticated";
  useEffect(() => {
    if (!signedIn) return;
    void authClient.rpc("my_partner").then(({ data: d }) => setData((d as Partner | null) ?? null));
  }, [signedIn]);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: e } = await authClient.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (e) setError("That email and password do not match. Use the login from your partner email.");
  }

  function copy(text: string, what: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    });
  }

  const code = data?.codes?.[0] ?? "";
  const link = code ? `https://businessidea.io/r/${code}` : "";

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Partner dashboard</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">PARTNERS</p>
          <h1>
            Your <em>earnings</em>
          </h1>
          <p>Your link, your coupon, and every order that came through them.</p>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap">
            {auth.status === "loading" ? <p className="bi-banner">Loading…</p> : null}

            {auth.status === "anonymous" ? (
              <section className="bi-box bi-copy" style={{ maxWidth: 460 }}>
                <h2>Partner log in</h2>
                <form onSubmit={onLogin} className="bi-form">
                  {error ? <p className="bi-msg is-error">{error}</p> : null}
                  <label className="bi-field">
                    <span>Email</span>
                    <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <label className="bi-field">
                    <span>Password</span>
                    <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                  </label>
                  <button className="bi-btn" type="submit" disabled={busy}>
                    {busy ? "Logging in…" : "Log in"}
                  </button>
                </form>
                <p className="bi-meta">Your login was emailed when you joined. Lost it? Write to {partnersEmail}.</p>
              </section>
            ) : null}

            {signedIn && data === null ? (
              <p className="bi-banner">
                This login is not a partner account. Write to {partnersEmail} if you joined as a partner.
              </p>
            ) : null}

            {signedIn && data ? (
              <>
                {data.status !== "approved" ? (
                  <p className="bi-banner">Your partner account is paused. Write to {partnersEmail}.</p>
                ) : null}
                <div className="bi-grid2">
                  <section className="bi-box bi-copy">
                    <h2>Share these</h2>
                    <p className="bi-meta"><strong>Your link</strong></p>
                    <p className="pt-copy">
                      <code>{link}</code>
                      <button className="bi-btn" type="button" onClick={() => copy(link, "link")}>
                        {copied === "link" ? "Copied" : "Copy"}
                      </button>
                    </p>
                    <p className="bi-meta"><strong>Your coupon</strong> ({data.coupon_pct}% off for the buyer)</p>
                    <p className="pt-copy">
                      <code>{code}</code>
                      <button className="bi-btn" type="button" onClick={() => copy(code, "code")}>
                        {copied === "code" ? "Copied" : "Copy"}
                      </button>
                    </p>
                    <p className="bi-meta">
                      You earn {data.rate_pct}% of every paid order through your link or coupon, once per order. Each
                      earning is held {data.hold_days} days, then paid to your UPI
                      {data.upi_id ? ` (${data.upi_id})` : ""} once you have {rupees(data.min_payout_paise)} ready.
                    </p>
                  </section>
                  <section className="bi-box bi-copy">
                    <h2>Your numbers</h2>
                    <div className="pt-nums">
                      <div><b>{data.clicks_30d}</b><span>clicks, 30 days</span></div>
                      <div><b>{data.orders}</b><span>paid orders</span></div>
                      <div><b>{rupees(data.on_hold_paise)}</b><span>on hold</span></div>
                      <div><b>{rupees(data.payable_paise)}</b><span>ready to pay</span></div>
                      <div><b>{rupees(data.paid_paise)}</b><span>paid to you</span></div>
                      <div><b>{data.clicks_all}</b><span>clicks, all time</span></div>
                    </div>
                  </section>
                </div>

                <section className="bi-box bi-copy">
                  <h2>Orders</h2>
                  {data.recent.length ? (
                    <table className="pt-table">
                      <thead><tr><th>Date</th><th>Order</th><th>You earn</th><th>Status</th></tr></thead>
                      <tbody>
                        {data.recent.map((r, i) => (
                          <tr key={i}>
                            <td>{r.day}</td>
                            <td>{rupees(r.order_amount_paise)}</td>
                            <td>{rupees(r.commission_paise)}</td>
                            <td>{STATUS[r.status] ?? r.status}{r.status === "on_hold" && r.hold_until ? ` till ${r.hold_until}` : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="bi-meta">No orders yet. Share your link or coupon, and every paid order shows up here.</p>
                  )}
                </section>

                {data.payouts.length ? (
                  <section className="bi-box bi-copy">
                    <h2>Payouts</h2>
                    <table className="pt-table">
                      <thead><tr><th>Date</th><th>Amount</th><th>UPI reference</th></tr></thead>
                      <tbody>
                        {data.payouts.map((p, i) => (
                          <tr key={i}><td>{p.day}</td><td>{rupees(p.amount_paise)}</td><td>{p.upi_reference}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ) : null}

                <p className="bi-meta">
                  Logged in as {auth.session.user.email}.{" "}
                  <button className="pt-link" type="button" onClick={() => void signOut().then(() => window.location.reload())}>
                    Log out
                  </button>
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
