/**
 * Members-only mode (founder, 16 Dec 2026 18:22 IST, PENDING #45): only people with an active
 * pass reach the library. Anyone else gets the pricing page (/pricing), the login page and the
 * policy pages; every other page sends them to /pricing (home) or /login (deep links).
 *
 * A member is recognised by the HttpOnly cookie `bi_member`: the Supabase access token of their
 * login, handed over by the browser after sign-in (POST /__member, see src/lib/member-sync.ts).
 * The server asks the database `my_access()` with that token, so an expired, forged or unpaid
 * login never opens a page. The founder's old Vault login cookie (`bi_gate`) still works too.
 *
 * Earlier: pre-launch private mode (founder, 15 Dec 2026): the whole site was locked until launch.
 *
 * A visitor without the founder's login sees every page behind a dark, blurred veil with a
 * login card, and no page script runs. The user ID and password are never in this repository:
 * Supabase checks them against the Vault secret `bi_site_gate` (function `bi_gate_login`,
 * migration bi_site_gate_001) and hands back a 30-day session token, kept in an HttpOnly cookie
 * and checked with `bi_gate_check`. Wrong logins are throttled in the database.
 *
 * Switched OFF on 15 Dec 2026 22:55 IST by the founder so footage of the site can be recorded for
 * the videos (PENDING #45). Set it back to true to lock the site again; the Vault login still works.
 */
import { OPEN_PAGES } from "./open-pages";

export const SITE_GATE_ON = true;

export const GATE_COOKIE = "bi_gate";
export const MEMBER_COOKIE = "bi_member";
const MEMBER_COOKIE_DAYS = 30;


const GATE_ERR_COOKIE = "bi_gate_err";
const SESSION_DAYS = 30;

// The same public project URL and publishable key the site already ships (src/lib/db.ts).
const DB_URL = "https://ubuavzcuwvvedojsrmux.supabase.co";
const DB_KEY = "sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD";

/** Paths that stay reachable while the site is locked: machine files and the gate itself. */
export function gateExempt(pathname: string): boolean {
  if (!SITE_GATE_ON) return true;
  if (pathname.startsWith("/__gate") || pathname.startsWith("/__member")) return true;
  const page = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (page !== "/" && OPEN_PAGES.has(page)) return true;
  // Files (scripts, styles, images, fonts) are not pages; only HTML pages are members-only.
  if (/\.[a-z0-9]{1,8}$/i.test(pathname) && !/\.html?$/i.test(pathname)) return true;
  if (pathname.startsWith("/api/")) return true;
  if (/^\/(robots\.txt|llms\.txt|ads\.txt|version\.json|manifest\.webmanifest|site\.webmanifest)$/.test(pathname)) return true;
  if (/^\/sitemap[^/]*\.xml$/.test(pathname)) return true;
  return false;
}

function readCookie(request: Request, name: string): string {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

async function rpc(name: string, args: Record<string, unknown>, bearer = DB_KEY): Promise<unknown> {
  const response = await fetch(`${DB_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: DB_KEY,
      Authorization: `Bearer ${bearer}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`gate rpc ${name}: ${response.status}`);
  return response.json();
}

// A valid token is remembered in this worker for five minutes, so a logged-in visit does not
// ask the database on every page.
const known = new Map<string, number>();

export async function isUnlocked(request: Request): Promise<boolean> {
  if (await memberUnlocked(readCookie(request, MEMBER_COOKIE))) return true;
  return founderUnlocked(request);
}

/** Seconds since 1970 when a Supabase access token expires, or 0 if it is not one. */
function tokenExpiry(token: string): number {
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 4096) return 0;
  try {
    const json = atob(parts[1]!.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp : 0;
  } catch {
    return 0;
  }
}

type Tier = "browse" | "full" | "lifetime";

/** The member's active pass, asked of the database with their own login token; null = none. */
async function memberTier(token: string): Promise<Tier | null> {
  const exp = tokenExpiry(token);
  if (!exp || exp * 1000 <= Date.now()) return null;
  try {
    const data = await rpc("my_access", {}, token);
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
    const tier = row?.["tier"];
    return tier === "browse" || tier === "full" || tier === "lifetime" ? tier : null;
  } catch {
    return null;
  }
}

const knownMembers = new Map<string, number>();

async function memberUnlocked(token: string): Promise<boolean> {
  if (!token) return false;
  const exp = tokenExpiry(token) * 1000;
  if (exp <= Date.now()) return false;
  const until = knownMembers.get(token);
  if (until && until > Date.now()) return true;
  const ok = (await memberTier(token)) !== null;
  if (ok) knownMembers.set(token, Math.min(exp, Date.now() + 5 * 60 * 1000));
  if (knownMembers.size > 5000) knownMembers.clear();
  return ok;
}

/**
 * Anti-scraping (founder, 16 Dec 2026): every library page a member opens is counted in the
 * database (bi_page_hit(), table bi_page_views). Too many pages too fast, or too many in a day,
 * and the account is paused for a while. Fails open if the database cannot answer.
 */
export async function memberPageAllowed(request: Request): Promise<boolean> {
  const token = readCookie(request, MEMBER_COOKIE);
  if (!token || tokenExpiry(token) * 1000 <= Date.now()) return true;
  try {
    return (await rpc("bi_page_hit", {}, token)) !== false;
  } catch {
    return true;
  }
}

export const SLOW_DOWN_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Slow down | BusinessIdea.io</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0606;color:#fff;font-family:Poppins,system-ui,sans-serif;padding:24px}div{max-width:440px;text-align:center}h1{font-size:30px;margin:0 0 12px}p{color:rgba(255,255,255,.75);line-height:1.6}a{color:#ff4d4d}</style></head><body><div><h1>Too many pages, too fast.</h1><p>Your account opened far more pages than a person reads, so it is paused for a while. Please come back later. If you think this is a mistake, write to Admin@ethicalfounder.in.</p><p><a href="/account">Your account</a></p></div></body></html>`;

/** Where a visitor without an active pass is sent: home goes to the landing page, others log in. */
export function lockedRedirect(url: URL): string {
  if (url.pathname === "/" || url.pathname === "") return "/pricing";
  return `/login?redirect=${encodeURIComponent((url.pathname + url.search).slice(0, 500))}`;
}

const memberCookie = (token: string, days: number) =>
  `${MEMBER_COOKIE}=${token}; Max-Age=${days * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`;

/** POST /__member {access_token}: remember a signed-in member. POST /__member/out: forget. */
async function memberRoute(request: Request, pathname: string): Promise<Response> {
  const json = (body: unknown, cookie?: string) => {
    const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
    if (cookie) headers.append("set-cookie", cookie);
    return new Response(JSON.stringify(body), { status: 200, headers });
  };
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (pathname === "/__member/out") return json({ ok: true }, memberCookie("", 0));
  let token = "";
  try {
    const body = (await request.json()) as { access_token?: unknown };
    token = typeof body.access_token === "string" ? body.access_token : "";
  } catch {
    // A broken body is simply no login.
  }
  const tier = token ? await memberTier(token) : null;
  if (!tier) return json({ ok: false }, memberCookie("", 0));
  knownMembers.set(token, Math.min(tokenExpiry(token) * 1000, Date.now() + 5 * 60 * 1000));
  return json({ ok: true, tier }, memberCookie(token, MEMBER_COOKIE_DAYS));
}

async function founderUnlocked(request: Request): Promise<boolean> {
  const token = readCookie(request, GATE_COOKIE);
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const until = known.get(token);
  if (until && until > Date.now()) return true;
  try {
    const ok = (await rpc("bi_gate_check", { p_token: token })) === true;
    if (ok) known.set(token, Date.now() + 5 * 60 * 1000);
    return ok;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function safeNext(raw: unknown): string {
  const next = typeof raw === "string" ? raw : "/";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/__gate") ? next.slice(0, 500) : "/";
}

/** POST /__gate (login) and GET /__gate/out (logout). */
export async function gateRoute(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === "/__member" || url.pathname === "/__member/out") return memberRoute(request, url.pathname);
  if (url.pathname === "/__gate/out") {
    const token = readCookie(request, GATE_COOKIE);
    if (token) await rpc("bi_gate_logout", { p_token: token }).catch(() => undefined);
    known.delete(token);
    return new Response(null, {
      status: 303,
      headers: { location: "/", "cache-control": "no-store", "set-cookie": `${GATE_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax` },
    });
  }
  if (url.pathname !== "/__gate") return null;
  if (request.method !== "POST") {
    return new Response(null, { status: 303, headers: { location: "/", "cache-control": "no-store" } });
  }
  let user = "";
  let pass = "";
  let next = "/";
  try {
    const form = await request.formData();
    user = String(form.get("u") ?? "").slice(0, 100);
    pass = String(form.get("p") ?? "").slice(0, 100);
    next = safeNext(form.get("next"));
  } catch {
    // An empty or broken form is simply a wrong login.
  }
  let token: unknown = null;
  try {
    token = await rpc("bi_gate_login", {
      p_user: user,
      p_pass: pass,
      p_ip: request.headers.get("cf-connecting-ip") ?? "",
      p_ua: request.headers.get("user-agent") ?? "",
    });
  } catch (error) {
    console.error(error);
  }
  const headers = new Headers({ location: next, "cache-control": "no-store" });
  if (typeof token === "string" && /^[a-f0-9]{64}$/.test(token)) {
    known.set(token, Date.now() + 5 * 60 * 1000);
    headers.append("set-cookie", `${GATE_COOKIE}=${token}; Max-Age=${SESSION_DAYS * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`);
  } else {
    headers.append("set-cookie", `${GATE_ERR_COOKIE}=1; Max-Age=60; Path=/; Secure; SameSite=Lax`);
  }
  return new Response(null, { status: 303, headers });
}

export function gateError(request: Request): boolean {
  return readCookie(request, GATE_ERR_COOKIE) === "1";
}

export const CLEAR_GATE_ERROR = `${GATE_ERR_COOKIE}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

const GATE_CSS = `<style id="bi-gate-css">
html,body{overflow:hidden!important;height:100%!important}
body>*:not(#bi-gate){filter:blur(18px) saturate(1.2) brightness(.42)!important;pointer-events:none!important;user-select:none!important;transform:scale(1.04);transform-origin:50% 20%}
#bi-gate{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;overflow-y:auto;font-family:Poppins,"Segoe UI",system-ui,-apple-system,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
#bi-gate *{box-sizing:border-box}
#bi-gate .big-veil{position:fixed;inset:0;background:radial-gradient(110% 70% at 50% -10%,rgba(202,8,8,.42),transparent 62%),radial-gradient(80% 60% at 50% 115%,rgba(150,6,6,.38),transparent 65%),linear-gradient(180deg,rgba(12,2,2,.45),rgba(8,1,1,.82));box-shadow:inset 0 0 220px 60px rgba(0,0,0,.85)}
#bi-gate .big-streak{position:fixed;top:-20%;left:-30%;width:60%;height:140%;background:linear-gradient(100deg,transparent 40%,rgba(255,70,70,.10) 50%,transparent 60%);transform:rotate(12deg);animation:bigSweep 9s ease-in-out infinite}
@keyframes bigSweep{0%{left:-60%}55%{left:110%}100%{left:110%}}
@media (prefers-reduced-motion:reduce){#bi-gate .big-streak{animation:none;display:none}}
#bi-gate .big-card{position:relative;width:min(440px,100%);padding:34px 30px 26px;border-radius:26px;background:linear-gradient(160deg,rgba(255,255,255,.11),rgba(255,255,255,.035));border:1px solid rgba(255,255,255,.16);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 40px 90px -25px rgba(0,0,0,.9),inset 0 1px 0 rgba(255,255,255,.18),0 0 0 1px rgba(202,8,8,.18)}
#bi-gate .big-brand{margin:0;font-weight:700;font-size:15px;letter-spacing:.02em;color:#fff}
#bi-gate .big-brand span{color:#ff4d4d}
#bi-gate .big-eyebrow{display:inline-block;margin:18px 0 0;padding:6px 12px;border-radius:999px;background:rgba(202,8,8,.22);border:1px solid rgba(255,90,90,.35);font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#ffd6d6}
#bi-gate h2{margin:14px 0 0;font-size:clamp(30px,7vw,40px);line-height:1.05;font-weight:800;letter-spacing:-.02em;color:#fff}
#bi-gate .big-lede{margin:12px 0 0;font-size:15px;line-height:1.6;color:rgba(255,255,255,.72)}
#bi-gate form{margin:22px 0 0;display:grid;gap:12px}
#bi-gate label{display:grid;gap:6px;font-size:13px;font-weight:600;color:rgba(255,255,255,.85)}
#bi-gate input{width:100%;min-height:50px;padding:0 16px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.38);color:#fff;font:inherit;font-size:16px;outline:none;transition:border-color .2s,box-shadow .2s}
#bi-gate input:focus{border-color:#ff4d4d;box-shadow:0 0 0 3px rgba(255,77,77,.28)}
#bi-gate button{margin-top:6px;min-height:52px;border:0;border-radius:14px;background:linear-gradient(135deg,#ca0808,#ff3b3b);color:#fff;font:inherit;font-size:16px;font-weight:700;letter-spacing:.02em;cursor:pointer;box-shadow:0 14px 34px -12px rgba(202,8,8,.85),inset 0 1px 0 rgba(255,255,255,.25);transition:transform .15s,filter .15s}
#bi-gate button:hover{filter:brightness(1.08)}
#bi-gate button:active{transform:translateY(1px)}
#bi-gate button:focus-visible{outline:3px solid #fff;outline-offset:3px}
#bi-gate .big-err{margin:0;padding:10px 12px;border-radius:12px;background:rgba(255,60,60,.16);border:1px solid rgba(255,90,90,.45);font-size:14px;color:#ffd0d0}
#bi-gate .big-foot{margin:20px 0 0;font-size:12px;line-height:1.5;color:rgba(255,255,255,.5);text-align:center}
@media (max-width:380px){#bi-gate .big-card{padding:28px 20px 22px}}
</style>`;

/** The page as a locked visitor gets it: scripts removed, page blurred, login card on top. */
export function lockHtml(html: string, next: string, error: boolean): string {
  const card = `<div id="bi-gate" role="dialog" aria-modal="true" aria-labelledby="bi-gate-title"><div class="big-veil"></div><div class="big-streak" aria-hidden="true"></div><div class="big-card"><p class="big-brand">businessidea<span>.io</span></p><p class="big-eyebrow">Private preview</p><h2 id="bi-gate-title">Opening soon.</h2><p class="big-lede">Researched business ideas for India. The library is locked while we get ready for launch.</p><form method="post" action="/__gate">${error ? '<p class="big-err" role="alert">That user ID or password is not right. Try again.</p>' : ""}<label>User ID<input name="u" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Password<input name="p" type="password" autocomplete="current-password" required></label><input type="hidden" name="next" value="${escapeAttr(next)}"><button type="submit">Unlock</button></form><p class="big-foot">BusinessIdea.io by Ethical Founder · founded by Siva Charan V</p></div></div>`;
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (tag) => (/application\/ld\+json/i.test(tag.slice(0, 120)) ? tag : ""))
    .replace(/<link\b[^>]*rel=["']?modulepreload["']?[^>]*>/gi, "")
    .replace(/<\/head>/i, `${GATE_CSS}</head>`)
    .replace(/<body\b[^>]*>/i, (open) => `${open}${card}`);
}
