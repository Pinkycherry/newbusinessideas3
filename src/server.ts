import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { isBlockedAgent } from "./lib/ai-bots";
import { REF_COOKIE, REF_COOKIE_DAYS, checkoutUrl, cleanRef, isPlanCode } from "./lib/bi-plans";
import { CLEAR_GATE_ERROR, gateError, gateExempt, gateRoute, isUnlocked, lockHtml } from "./lib/site-gate";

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

function paidAccessRoute(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const partner = /^\/r\/([^/]+)\/?$/.exec(url.pathname);
  if (partner) {
    const ref = cleanRef(decodeURIComponent(partner[1]!));
    const headers = new Headers({ location: "/pricing", "cache-control": "no-store" });
    if (ref) {
      headers.append(
        "set-cookie",
        `${REF_COOKIE}=${ref}; Max-Age=${REF_COOKIE_DAYS * 86400}; Path=/; SameSite=Lax; Secure`,
      );
    }
    return new Response(null, { status: 302, headers });
  }
  const buy = /^\/buy\/([a-z]+)\/?$/.exec(url.pathname);
  if (buy) {
    const plan = buy[1]!;
    if (!isPlanCode(plan)) {
      return new Response(null, { status: 302, headers: { location: "/pricing", "cache-control": "no-store" } });
    }
    const ref = cleanRef(url.searchParams.get("ref")) || cleanRef(readCookie(request, REF_COOKIE));
    return new Response(null, {
      status: 302,
      headers: { location: checkoutUrl(plan, ref), "cache-control": "no-store" },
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

/** A locked visitor gets any HTML page blurred behind the login card (src/lib/site-gate.ts). */
async function lockResponse(response: Response, url: URL, error: boolean): Promise<Response> {
  if (!isHtml(response)) return response;
  const html = lockHtml(await response.text(), url.pathname + url.search, error);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("cache-control", "no-store");
  headers.set("x-bbi-gate", "locked");
  if (error) headers.append("set-cookie", CLEAR_GATE_ERROR);
  return new Response(html, { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Content protection: AI crawlers and site downloaders get a 403 (robots.txt stays readable).
    if (isBlockedAgent(request.headers.get("user-agent")) && new URL(request.url).pathname !== "/robots.txt") {
      return new Response("Automated copying of businessidea.io is not allowed.", {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
    const paid = paidAccessRoute(request);
    if (paid) return paid;
    const gate = await gateRoute(request);
    if (gate) return gate;
    const url = new URL(request.url);
    // Pre-launch private mode (15 Dec 2026): src/lib/site-gate.ts.
    const locked = !gateExempt(url.pathname) && !(await isUnlocked(request));
    try {
      if (locked && gateError(request)) {
        const response = await getPage(request, env, ctx);
        return await lockResponse(response, url, true);
      }
      if (isCacheablePage(request)) {
        const cache = edgeCache();
        if (locked) {
          const lockedKey = cacheKey(request, "locked");
          const lockedHit = cache ? await cache.match(lockedKey) : undefined;
          if (lockedHit) return servedFromCache(lockedHit);
        }
        const hit = cache ? await cache.match(cacheKey(request)) : undefined;
        const page = hit ? servedFromCache(hit) : await renderAndMaybeCache(request, env, ctx);
        if (!locked) return page;
        const lockedPage = await lockResponse(page, url, false);
        if (cache && lockedPage.status === 200 && isHtml(lockedPage)) {
          const copy = new Response(lockedPage.clone().body, lockedPage);
          copy.headers.set("cache-control", `public, max-age=${EDGE_TTL_SECONDS}`);
          await cache.put(cacheKey(request, "locked"), copy).catch((error: unknown) => console.error("edge cache put", error));
        }
        return lockedPage;
      }
      const response = await getPage(request, env, ctx);
      return locked ? await lockResponse(response, url, false) : response;
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
