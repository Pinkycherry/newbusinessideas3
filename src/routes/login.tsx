import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { GlassShell } from "@/components/glass-shell";
import { metaFor } from "@/components/glass-editorial";
import { V2PageHero } from "@/components/v2/page-sections";
import { useAuth } from "@/hooks/use-auth";
import { authClient } from "@/lib/auth-client";
import { syncMember } from "@/lib/member-sync";
import "@/components/glass-library.css";
import "@/components/bi-paid.css";
import { useSupportEmail } from "@/lib/live-contact";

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

const NO_PASS = "This login has no active pass right now. Pick a pass to open the library.";

function LoginPage() {
  const supportEmail = useSupportEmail();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [membersOnly, setMembersOnly] = useState(false);
  const [noPass, setNoPass] = useState(false);

  useEffect(() => {
    setMembersOnly(new URLSearchParams(window.location.search).has("redirect"));
  }, []);

  // Members-only mode (16 Dec 2026): someone already logged in who was sent here from a locked
  // page (a renewed login, or a new browser tab) is let straight back in.
  const sessionToken = auth.status === "authenticated" ? auth.session.access_token : "";
  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    void syncMember(sessionToken).then((ok) => {
      if (cancelled) return;
      if (ok && new URLSearchParams(window.location.search).has("redirect")) window.location.replace(safeRedirect());
      if (!ok) setNoPass(true);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { data, error: signInError } = await authClient.auth.signInWithPassword({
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
    const token = data.session?.access_token ?? "";
    if (!token || !(await syncMember(token))) {
      setBusy(false);
      setNoPass(true);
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
          <p>
            {membersOnly
              ? "That page is for members. Log in with the login ID (your email) and the password we emailed you after payment."
              : "Use the login ID (your email) and the password we emailed you after payment."}
          </p>
        </V2PageHero>
        <div className="bi-paid">
          <div className="bi-wrap bi-grid2">
            <section className="bi-box">
              {noPass ? (
                <p className="bi-msg is-error">
                  {NO_PASS} <a href="/pricing">See the passes</a>.
                </p>
              ) : null}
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
                    <div style={{ position: "relative" }}>
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        style={{ width: "100%", paddingRight: "5.5rem" }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-pressed={showPassword}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        style={{ position: "absolute", top: 0, right: 0, height: "100%", minWidth: 44, padding: "0 1rem", background: "transparent", border: 0, color: "inherit", fontWeight: 600, cursor: "pointer" }}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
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
                Write to <a href={`mailto:${supportEmail}`}>{supportEmail}</a> from the email you paid with, with
                your order number, and we will send you a new password.
              </p>
            </section>
          </div>
        </div>
      </div>
    </GlassShell>
  );
}
