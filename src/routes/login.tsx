import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { useAuth } from "@/hooks/use-auth";
import { authClient } from "@/lib/auth-client";
import { SUPPORT_EMAIL } from "@/lib/bi-plans";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";

// Paid access (2026-12-15): log in with the email and password sent after payment.
export const Route = createFileRoute("/login")({
  head: () => metaFor("Log in | BusinessIdea.io", "Log in to BusinessIdea.io with the email and password sent after payment."),
  component: LoginPage,
});

/** Only a path on this site, never another origin. */
function safeRedirect(): string {
  if (typeof window === "undefined") return "/account";
  const to = new URLSearchParams(window.location.search).get("redirect") ?? "";
  return to.startsWith("/") && !to.startsWith("//") ? to : "/account";
}

function LoginPage() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: signInError } = await authClient.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError) {
      setBusy(false);
      setError(
        /invalid/i.test(signInError.message)
          ? "That email and password do not match. Use the login ID and password from your email."
          : "Could not log in just now. Please try again in a minute.",
      );
      return;
    }
    window.location.assign(safeRedirect());
  }

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Log in</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">LOG IN</p>
          <h1>
            Welcome <em>back</em>
          </h1>
          <p>Use the login ID (your email) and the password we emailed you after payment.</p>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap bi-grid2">
            <section className="bi-box">
              {auth.status === "authenticated" ? (
                <>
                  <p className="bi-meta">You are logged in as {auth.session.user.email}.</p>
                  <div className="bi-links">
                    <a className="bi-btn is-primary" href={safeRedirect()}>
                      Continue
                    </a>
                  </div>
                </>
              ) : (
                <form className="bi-form" onSubmit={onSubmit}>
                  {error ? <p className="bi-msg is-error">{error}</p> : null}
                  <label className="bi-field">
                    <span>Email</span>
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label className="bi-field">
                    <span>Password</span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button className="bi-btn is-primary" type="submit" disabled={busy}>
                    {busy ? "Logging in…" : "Log in"}
                  </button>
                </form>
              )}
            </section>
            <section className="bi-box bi-copy">
              <h2>No login yet?</h2>
              <p>
                Logins are created when you buy a pass. <a href="/pricing">See the passes</a>.
              </p>
              <h3>Forgot your password?</h3>
              <p>
                Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the email you paid with, with
                your order number, and we will send you a new password.
              </p>
            </section>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
