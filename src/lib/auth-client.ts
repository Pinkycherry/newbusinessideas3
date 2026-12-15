import { createClient } from "@supabase/supabase-js";

/**
 * SINGLE SOURCE OF TRUTH for the browser Supabase client. Unlike db() in
 * db.ts (server-only, no session storage), this one persists a
 * session in the browser — it's what Google sign-in and the plan-gate
 * actually run on. Uses the public anon key, which is safe to ship to the
 * browser: RLS on public.profiles is what actually enforces access.
 */
/* Paid access (2026-12-15): accounts are created in the new database
 * (ubuavzcuwvvedojsrmux) by the ef-order function when an order is paid on
 * ethicalfounder.in, so sign-in must use that database, not the old
 * VITE_IDEAVAULT_DB_* one. The URL and publishable key are public by design;
 * RLS and the my_access() function decide what a signed-in user may see. */
const AUTH_URL = "https://ubuavzcuwvvedojsrmux.supabase.co";
const AUTH_PUBLISHABLE_KEY = "sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD";

export const authClient = createClient(
  (import.meta.env["VITE_BI_AUTH_URL"] as string | undefined) || AUTH_URL,
  (import.meta.env["VITE_BI_AUTH_KEY"] as string | undefined) || AUTH_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  },
);

/**
 * redirectTo must be an absolute URL back into this app (Supabase rejects/
 * falls back otherwise). Callers pass where the user actually was — never
 * omit it, or Google drops them back on whatever page called this function
 * (e.g. /sign-in itself) instead of where they started.
 */
export async function signInWithGoogle(redirectTo: string) {
  return authClient.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
}

export async function signOut() {
  return authClient.auth.signOut();
}
