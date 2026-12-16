import type { Session } from "@supabase/supabase-js";

import { authClient } from "@/lib/auth-client";

/**
 * Members-only mode (16 Dec 2026, src/lib/site-gate.ts): the server only sees cookies, while a
 * login lives in the browser. After sign-in, and each time the login token is renewed, the
 * browser hands the token to POST /__member, which checks the pass and keeps it in an HttpOnly
 * cookie. Signing out clears it. Each token is sent once per tab, not on every page view.
 */
const LAST_KEY = "bi_member_synced";

function lastSynced(): string {
  try {
    return sessionStorage.getItem(LAST_KEY) ?? "";
  } catch {
    return "";
  }
}

function remember(token: string) {
  try {
    if (token) sessionStorage.setItem(LAST_KEY, token);
    else sessionStorage.removeItem(LAST_KEY);
  } catch {
    // Storage can be off in private windows; the next page simply syncs again.
  }
}

/** Hand a login token to the server. True when it belongs to an active pass. */
export async function syncMember(token: string): Promise<boolean> {
  try {
    const response = await fetch("/__member", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ access_token: token }),
    });
    const body = (await response.json()) as { ok?: unknown };
    const ok = body.ok === true;
    remember(ok ? token : "");
    return ok;
  } catch {
    return false;
  }
}

export async function forgetMember(): Promise<void> {
  remember("");
  await fetch("/__member/out", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
}

let started = false;

/** Keep the server cookie in step with the browser login (called once from the root layout). */
export function startMemberSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  authClient.auth.onAuthStateChange((event: string, session: Session | null) => {
    if (event === "SIGNED_OUT") {
      void forgetMember();
      return;
    }
    const token = session?.access_token;
    if (token && token !== lastSynced()) void syncMember(token);
  });
}
