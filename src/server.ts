import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { isBlockedAgent } from "./lib/ai-bots";
import { CHECKOUT_PAGE, REF_COOKIE, REF_COOKIE_DAYS, SETTINGS_FEED, checkoutUrl, cleanRef, directCheckoutUrl, isPlanCode } from "./lib/bi-plans";
import { SITE_GATE_ON, SLOW_DOWN_HTML, gateExempt, gateRoute, isUnlocked, lockedRedirect, memberPageAllowed } from "./lib/site-gate";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/**
 * AdSense approval (6 Nov 2026): the free Workers plan stops a request at ~10 ms of CPU, and a
 * full page render needs ~20 ms, so about a third of renders failed with Cloudflare error 1102.
 * Public pages are the same for every visitor, so a rendered page is kept in Cloudflare's edge
 * cache for an hour and served from there without rendering again.
 */
// Speed (8 Nov 2026): a day, not an hour, so far fewer visitors wait for a fresh render (each deploy purges the cache anyway).
const EDGE_TTL_SECONDS = 86400;

function isCacheablePage(request: Request): boolean {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/_serverFn") || url.pathname.startsWith("/api")) return false;
  if (url.search) return false;
  const cookie = request.headers.get("cookie") ?? "";
  return !/sb-|auth|session/i.test(cookie);
}

// Each deploy gets its own cache shelf (10 Nov 2026): the commit is part of the cache key, so a new
// deploy never serves pages rendered by the old code and nobody has to purge Cloudflare by hand.
// Old entries are simply never asked for again and expire on their own.
declare const __BBI_COMMIT__: string | undefined;
function cacheKey(request: Request, variant = ""): Request {
  const url = new URL(request.url);
  url.searchParams.set("__bbi", typeof __BBI_COMMIT__ === "string" ? __BBI_COMMIT__.slice(0, 12) : "dev");
  if (variant) url.searchParams.set("__v", variant);
  return new Request(url.toString(), { method: "GET" });
}

function edgeCache(): Cache | undefined {
  const store = (globalThis as { caches?: { default?: Cache } }).caches;
  return store?.default;
}

async function renderAndMaybeCache(request: Request, env: unknown, ctx: unknown): Promise<Response> {
  const handler = await getServerEntry();
  const response = await normalizeCatastrophicSsrResponse(await handler.fetch(request, env, ctx));
  const cache = edgeCache();
  const type = response.headers.get("content-type") ?? "";
  const storable =
    (response.status === 200 && (type.includes("text/html") || type.includes("xml"))) ||
    response.status === 301;
  if (cache && storable && !response.headers.has("set-cookie")) {
    const copy = new Response(response.clone().body, response);
    copy.headers.set("cache-control", `public, max-age=${EDGE_TTL_SECONDS}`);
    // Awaited: under nitro the worker ctx is not always passed through, so waitUntil is unreliable.
    await cache.put(cacheKey(request), copy).catch((error: unknown) => console.error("edge cache put", error));
  }
  return response;
}

/**
 * Paid access (2026-12-15), answered here before any page renders, so they cost almost no CPU:
 * - /r/CODE        partner link: remembers CODE for 30 days, then shows /pricing.
 * - /buy/<plan>    Buy button: sends the buyer to the sales page on ethicalfounder.in with the
 *                  plan and the partner code (from ?ref= or the remembered one).
 */
function readCookie(request: Request, name: string): string {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

/** Partner program (19 Dec 2026): one row in partner_clicks per /r/CODE visit; unknown codes are ignored. */
async function logPartnerClick(request: Request, code: string): Promise<void> {
  const country = (request as Request & { cf?: { country?: string } }).cf?.country ?? null;
  const referrer = request.headers.get("referer");
  await fetch("https://ubuavzcuwvvedojsrmux.supabase.co/rest/v1/rpc/bi_log_partner_click", {
    method: "POST",
    headers: {
      apikey: "sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD",
      Authorization: "Bearer sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_code: code, p_country: country, p_referrer: referrer }),
    signal: AbortSignal.timeout(1500),
  }).catch((error: unknown) => console.error("partner click", error));
}

/**
 * Owner access (19 Dec 2026): the founder's own tools and devices get past the AI-crawler block,
 * the members lock and the page limit with the owner key. Switched on/off and the key rotated in
 * the Cherrry CMS Writing Desk (bi_settings.owner_access_on / owner_key). The key arrives as the
 * x-bbi-owner-key header, ?bbi_key= once (then a cookie), or the bbi_owner cookie.
 */
const ownerChecks = new Map<string, { ok: boolean; at: number }>();
function ownerKeyFrom(request: Request): string {
  const url = new URL(request.url);
  return (request.headers.get("x-bbi-owner-key") || url.searchParams.get("bbi_key") || readCookie(request, "bbi_owner") || "").trim();
}
async function isOwnerKey(key: string): Promise<boolean> {
  if (key.length < 20 || key.length > 100) return false;
  const seen = ownerChecks.get(key);
  if (seen && Date.now() - seen.at < 120_000) return seen.ok;
  const ok = await fetch("https://ubuavzcuwvvedojsrmux.supabase.co/rest/v1/rpc/bi_check_owner_key", {
    method: "POST",
    headers: {
      apikey: "sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD",
      Authorization: "Bearer sb_publishable_jjA0oFdaqraLaCTY_AqUIw_hKOVV8mD",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_key: key }),
    signal: AbortSignal.timeout(1500),
  })
    .then((r) => (r.ok ? r.json() : false))
    .then((v) => v === true)
    .catch(() => false);
  if (ownerChecks.size > 50) ownerChecks.clear();
  ownerChecks.set(key, { ok, at: Date.now() });
  return ok;
}

/** Checkout page from BBI Settings on the shop, remembered for five minutes; CHECKOUT_PAGE if unreachable. */
let checkoutPage = { url: CHECKOUT_PAGE, at: 0 };
async function currentCheckoutPage(): Promise<string> {
  if (Date.now() - checkoutPage.at < 300_000) return checkoutPage.url;
  try {
    const res = await fetch(SETTINGS_FEED, { signal: AbortSignal.timeout(1500) });
    const url = res.ok ? ((await res.json()) as { checkout_url?: string }).checkout_url : undefined;
    checkoutPage = { url: url && /^https:\/\//.test(url) ? url : CHECKOUT_PAGE, at: Date.now() };
  } catch {
    checkoutPage = { url: checkoutPage.url, at: Date.now() };
  }
  return checkoutPage.url;
}

async function paidAccessRoute(request: Request): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const partner = /^\/r\/([^/]+)\/?$/.exec(url.pathname);
  if (partner) {
    const ref = cleanRef(decodeURIComponent(partner[1]!));
    const headers = new Headers({ location: "/pricing", "cache-control": "no-store" });
    if (ref) {
      await logPartnerClick(request, ref);
      headers.append(
        "set-cookie",
        `${REF_COOKIE}=${ref}; Max-Age=${REF_COOKIE_DAYS * 86400}; Path=/; SameSite=Lax; Secure`,
      );
    }
    return new Response(null, { status: 302, headers });
  }
  const buy = /^\/(buy|checkout)\/([a-z]+)\/?$/.exec(url.pathname);
  if (buy) {
    const plan = buy[2]!;
    if (!isPlanCode(plan)) {
      return new Response(null, { status: 302, headers: { location: "/pricing", "cache-control": "no-store" } });
    }
    const ref = cleanRef(url.searchParams.get("ref")) || cleanRef(readCookie(request, REF_COOKIE));
    const page = await currentCheckoutPage();
    return new Response(null, {
      status: 302,
      // /checkout/<plan> (landing page, 16 Dec 2026) goes straight to the shop checkout.
      headers: { location: buy[1] === "checkout" ? directCheckoutUrl(plan, ref, page) : checkoutUrl(plan, ref, page), "cache-control": "no-store" },
    });
  }
  return null;
}

function isHtml(response: Response): boolean {
  return (response.headers.get("content-type") ?? "").includes("text/html");
}

function servedFromCache(hit: Response): Response {
  const served = new Response(hit.body, hit);
  served.headers.set("cache-control", "public, max-age=0, must-revalidate");
  served.headers.set("x-bbi-edge", "hit");
  return served;
}

async function getPage(request: Request, env: unknown, ctx: unknown): Promise<Response> {
  const handler = await getServerEntry();
  return normalizeCatastrophicSsrResponse(await handler.fetch(request, env, ctx));
}

async function servePage(request: Request, env: unknown, ctx: unknown): Promise<Response> {
  try {
    if (isCacheablePage(request)) {
      const cache = edgeCache();
      const hit = cache ? await cache.match(cacheKey(request)) : undefined;
      return hit ? servedFromCache(hit) : await renderAndMaybeCache(request, env, ctx);
    }
    return await getPage(request, env, ctx);
  } catch (error) {
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const ownerKey = ownerKeyFrom(request);
    const owner = ownerKey ? await isOwnerKey(ownerKey) : false;
    if (owner && new URL(request.url).searchParams.has("bbi_key")) {
      const clean = new URL(request.url);
      clean.searchParams.delete("bbi_key");
      return new Response(null, {
        status: 302,
        headers: {
          location: clean.pathname + clean.search,
          "set-cookie": `bbi_owner=${encodeURIComponent(ownerKey)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
          "cache-control": "no-store",
        },
      });
    }
    // Content protection: AI crawlers and site downloaders get a 403 (robots.txt stays readable).
    if (!owner && isBlockedAgent(request.headers.get("user-agent")) && new URL(request.url).pathname !== "/robots.txt") {
      return new Response("Automated copying of businessidea.io is not allowed.", {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
    // In-app navigation check (19 Dec 2026): the browser asks this before showing a members-only
    // page it opened without a full page load (header menu, links). Same rule as the page lock.
    if (new URL(request.url).pathname === "/__member/check") {
      const ok = !SITE_GATE_ON || owner || (await isUnlocked(request));
      return new Response(JSON.stringify({ ok }), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }
    // One page for the passes (founder, 19 Dec 2026): /join now lives on /pricing.
    const joinUrl = new URL(request.url);
    if (joinUrl.pathname === "/join" || joinUrl.pathname === "/join/") {
      return new Response(null, { status: 301, headers: { location: "/pricing" + joinUrl.search, "cache-control": "no-store" } });
    }
    const paid = await paidAccessRoute(request);
    if (paid) return paid;
    const gate = await gateRoute(request);
    if (gate) return gate;
    if (owner) return servePage(request, env, ctx);
    const url = new URL(request.url);
    // Members-only mode (16 Dec 2026): src/lib/site-gate.ts. No pass, no page: home goes to
    // the landing page, any other page to the login page, before anything renders.
    if (!gateExempt(url.pathname)) {
      if (!(await isUnlocked(request))) {
        // Data calls from the browser (server functions) are members-only too.
        if (url.pathname.startsWith("/_serverFn")) {
          return new Response("Members only.", { status: 403, headers: { "cache-control": "no-store" } });
        }
        if (request.method === "GET" || request.method === "HEAD") {
          return new Response(null, {
            status: 302,
            headers: { location: lockedRedirect(url), "cache-control": "no-store", "x-bbi-gate": "members" },
          });
        }
      } else if (request.method === "GET" && !url.pathname.startsWith("/_serverFn") && !(await memberPageAllowed(request))) {
        return new Response(SLOW_DOWN_HTML, {
          status: 429,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "1800" },
        });
      }
    }
    return servePage(request, env, ctx);
  },
};
