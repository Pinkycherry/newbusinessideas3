/** Pages anyone (and Google) can open while businessidea.io is members-only (founder, 16 Dec 2026). */
export const OPEN_PAGES = new Set([
  "/",
  "/join",
  "/login",
  "/sign-in",
  "/account",
  "/pricing",
  "/partner",
  "/partners",
  "/reset-password",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/cookie-policy",
  "/disclaimer",
  "/gdpr",
  "/contact",
  "/about",
  "/founders",
]);

/** True for a members-only page (the library), false for an open page. */
export function isMembersPage(pathname: string): boolean {
  const page = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return !OPEN_PAGES.has(page);
}
