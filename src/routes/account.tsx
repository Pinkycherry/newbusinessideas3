import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { useAuth, type PlanTier } from "@/hooks/use-auth";
import { authClient, signOut } from "@/lib/auth-client";
import { SUPPORT_EMAIL } from "@/lib/bi-plans";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";

// Paid access (2026-12-15): the signed-in user's plan and password.
export const Route = createFileRoute("/account")({
  head: () => metaFor("Your account | BusinessIdea.io", "Your BusinessIdea.io plan and password."),
  component: AccountPage,
});

const PLAN_LABEL: Record<PlanTier, string> = {
  none: "No active pass",
  browse: "Browse Pass",
  full: "Full Access",
  lifetime: "Lifetime Access",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function AccountPage() {
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Partner switch (19 Dec 2026): a partner gets a button to their dashboard, everyone else an invite.
  const [isPartner, setIsPartner] = useState(false);
  const signedIn = auth.status === "authenticated";
  useEffect(() => {
    if (!signedIn) return;
    void authClient.rpc("my_partner").then(({ data }) => setIsPartner(Boolean(data)));
  }, [signedIn]);

  async function onChangePassword(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8 || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setMessage({ ok: false, text: "Use at least 8 characters, with one number and one special character." });
      return;
    }
    if (password !== confirm) {
      setMessage({ ok: false, text: "The two passwords do not match." });
      return;
    }
    setBusy(true);
    const { error } = await authClient.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage({ ok: false, text: "Could not change the password just now. Please try again." });
      return;
    }
    setPassword("");
    setConfirm("");
    setMessage({ ok: true, text: "Password changed. Use the new one next time you log in." });
  }

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Account</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">ACCOUNT</p>
          <h1>
            Your <em>account</em>
          </h1>
          <p>Your pass, your password, and your partner earnings.</p>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap">
            {auth.status === "loading" ? <p className="bi-banner">Loading…</p> : null}
            {auth.status === "anonymous" ? (
              <p className="bi-banner">
                You are not logged in. <a href="/login?redirect=/account">Log in</a> or{" "}
                <a href="/pricing">see the passes</a>.
              </p>
            ) : null}
            {auth.status === "authenticated" ? (
              <div className="bi-grid2">
                <section className="bi-box bi-copy">
                  <h2>Your pass</h2>
                  <p className="bi-meta">
                    <strong>Login ID</strong> {auth.session.user.email}
                  </p>
                  <p className="bi-meta">
                    <strong>Pass</strong> {PLAN_LABEL[auth.planTier]}
                  </p>
                  {auth.planTier !== "none" ? (
                    <p className="bi-meta">
                      <strong>Valid</strong> {auth.expiresAt ? `until ${formatDate(auth.expiresAt)}` : "for life"}
                    </p>
                  ) : null}
                  <p className="bi-meta">
                    <strong>Validate</strong> {auth.canValidate ? "included" : "not included"}
                  </p>
                  <div className="bi-links">
                    {auth.planTier !== "lifetime" ? (
                      <a className="bi-btn is-primary" href="/pricing">
                        {auth.planTier === "none" ? "Buy a pass" : "Upgrade to Lifetime"}
                      </a>
                    ) : null}
                    <a className="bi-btn" href="/browse">
                      Browse ideas
                    </a>
                    <button
                      type="button"
                      className="bi-btn"
                      onClick={() => {
                        void signOut().then(() => window.location.assign("/"));
                      }}
                    >
                      Log out
                    </button>
                  </div>
                  <h2 style={{ marginTop: 24 }}>Earn with BBI</h2>
                  <p>
                    {isPartner
                      ? "You are a partner. Your link, coupon, clicks and earnings are on your partner dashboard."
                      : "Share your own link and coupon, and earn on every pass sold through them. Free to join."}
                  </p>
                  <div className="bi-links">
                    <a className="bi-btn" href={isPartner ? "/partner" : "/partners"}>
                      {isPartner ? "Partner dashboard" : "Become a partner"}
                    </a>
                  </div>
                  <p className="bi-note" style={{ marginTop: 18 }}>
                    Billing questions: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                  </p>
                </section>
                <section className="bi-box">
                  <h2>Change password</h2>
                  <form className="bi-form" onSubmit={onChangePassword}>
                    {message ? <p className={`bi-msg ${message.ok ? "is-ok" : "is-error"}`}>{message.text}</p> : null}
                    <label className="bi-field">
                      <span>New password</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                    <label className="bi-field">
                      <span>New password again</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                      />
                    </label>
                    <button className="bi-btn is-primary" type="submit" disabled={busy}>
                      {busy ? "Saving…" : "Change password"}
                    </button>
                  </form>
                </section>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
