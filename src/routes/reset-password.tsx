import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { authClient } from "@/lib/auth-client";
import { useSupportEmail } from "@/lib/live-contact";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";

/**
 * Password reset (19 Dec 2026). Step 1: the member enters their email and gets a reset link
 * (Supabase Auth resetPasswordForEmail). Step 2: the link opens this page with a recovery session,
 * and the member sets a new password: at least 8 characters, one number and one special character.
 * Emails go out through the Supabase Auth email sender (custom SMTP: PENDING #50).
 */
export const Route = createFileRoute("/reset-password")({
  head: () => metaFor("Reset your password | BusinessIdea.io", "Get a link by email and set a new password for your BusinessIdea.io login."),
  component: ResetPasswordPage,
});

function passwordProblem(pw: string): string {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (!/\d/.test(pw)) return "Add at least one number.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Add at least one special character, like @ # $ or !.";
  return "";
}

function ResetPasswordPage() {
  const supportEmail = useSupportEmail();
  const [mode, setMode] = useState<"ask" | "sent" | "set" | "done">("ask");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { data } = authClient.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("set");
    });
    const p = new URLSearchParams(window.location.search);
    if (p.has("code") || window.location.hash.includes("type=recovery")) setMode("set");
    const err = p.get("error_description");
    if (err) setError("That reset link has expired or was already used. Ask for a new one below.");
    return () => data.subscription.unsubscribe();
  }, []);

  async function ask(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    await authClient.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    // Same answer whether or not the email has a login, so nobody can test which emails exist.
    setBusy(false);
    setMode("sent");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(pw);
    if (problem) return setError(problem);
    if (pw !== pw2) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    const { error: e } = await authClient.auth.updateUser({ password: pw });
    setBusy(false);
    if (e) {
      setError("Could not save the new password. Open the link from your email again, or ask for a new one.");
      return;
    }
    setMode("done");
  }

  const eye = (
    <button
      type="button"
      onClick={() => setShow((v) => !v)}
      aria-pressed={show}
      aria-label={show ? "Hide password" : "Show password"}
      style={{ position: "absolute", top: 0, right: 0, height: "100%", minWidth: 44, padding: "0 1rem", background: "transparent", border: 0, color: "inherit", fontWeight: 600, cursor: "pointer" }}
    >
      {show ? "Hide" : "Show"}
    </button>
  );

  return (
    <GlassShell>
      <div className="gl-page gl-editorial">
        <nav className="gl-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/login">Log in</a>
          <span>/</span>
          <span>Reset password</span>
        </nav>
        <V2PageHero className="gl-editorial-hero">
          <p className="gh-eyebrow">ACCOUNT</p>
          <h1>
            Reset your <em>password</em>
          </h1>
          <p>{mode === "set" ? "Choose a new password for your login." : "We email you a link. Open it and choose a new password."}</p>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap bi-grid2">
            <section className="bi-box">
              {error ? <p className="bi-msg is-error">{error}</p> : null}
              {mode === "ask" ? (
                <form className="bi-form" onSubmit={ask}>
                  <label className="bi-field">
                    <span>Your login email</span>
                    <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <button className="bi-btn is-primary" type="submit" disabled={busy}>
                    {busy ? "Sending…" : "Email me a reset link"}
                  </button>
                  <p className="bi-meta">
                    <a href="/login">Back to log in</a>
                  </p>
                </form>
              ) : null}
              {mode === "sent" ? (
                <>
                  <p className="bi-msg">If that email has a login, a reset link is on its way. Check your inbox and spam folder. The link works once.</p>
                  <p className="bi-meta">
                    <a href="/login">Back to log in</a>
                  </p>
                </>
              ) : null}
              {mode === "set" ? (
                <form className="bi-form" onSubmit={save}>
                  <label className="bi-field">
                    <span>New password</span>
                    <div style={{ position: "relative" }}>
                      <input
                        type={show ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={pw}
                        onChange={(e) => setPw(e.target.value)}
                        style={{ width: "100%", paddingRight: "5.5rem" }}
                      />
                      {eye}
                    </div>
                  </label>
                  <label className="bi-field">
                    <span>Type it again</span>
                    <input type={show ? "text" : "password"} autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} />
                  </label>
                  <p className="bi-meta">At least 8 characters, with one number and one special character.</p>
                  <button className="bi-btn is-primary" type="submit" disabled={busy}>
                    {busy ? "Saving…" : "Save new password"}
                  </button>
                </form>
              ) : null}
              {mode === "done" ? (
                <>
                  <p className="bi-msg">Your new password is saved.</p>
                  <div className="bi-links">
                    <a className="bi-btn is-primary" href="/account">
                      Go to my account
                    </a>
                  </div>
                </>
              ) : null}
            </section>
            <section className="bi-box bi-copy">
              <h2>No email arrived?</h2>
              <p>Wait a few minutes and check spam. Still nothing? Write to <a href={`mailto:${supportEmail}`}>{supportEmail}</a> from your login email.</p>
              <h3>New here?</h3>
              <p>
                <a href="/pricing">Get a pass</a> or <a href="/partners">become a partner</a>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
