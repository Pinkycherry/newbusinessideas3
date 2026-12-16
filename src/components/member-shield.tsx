import { useEffect, useMemo } from "react";
import { useRouterState } from "@tanstack/react-router";

import { useAuth } from "@/hooks/use-auth";
import { isMembersPage } from "@/lib/open-pages";

/**
 * Content protection on members-only pages (founder, 16 Dec 2026):
 * - no text selection, copy, cut, right-click, image dragging, printing, Save page (Ctrl+S),
 *   Print (Ctrl+P) or View source (Ctrl+U) shortcuts;
 * - a faint watermark with the member's email over the page, so a screenshot shows who shared it.
 * Form fields keep normal copy and paste. Open pages (landing, login, policies) are untouched.
 */
export function MemberShield() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const auth = useAuth();
  const active = isMembersPage(pathname);
  const email = auth.status === "authenticated" ? (auth.session.user.email ?? "") : "";

  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.classList.add("bi-protect");
    const inField = (target: EventTarget | null) =>
      target instanceof HTMLElement && !!target.closest("input, textarea, [contenteditable='true']");
    const block = (event: Event) => {
      if (!inField(event.target)) event.preventDefault();
    };
    const keys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "s" || key === "p" || key === "u" || ((key === "c" || key === "x" || key === "a") && !inField(event.target))) {
        event.preventDefault();
      }
    };
    const dragImage = (event: DragEvent) => {
      if (event.target instanceof HTMLImageElement) event.preventDefault();
    };
    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("contextmenu", block);
    document.addEventListener("keydown", keys);
    document.addEventListener("dragstart", dragImage);
    return () => {
      root.classList.remove("bi-protect");
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("keydown", keys);
      document.removeEventListener("dragstart", dragImage);
    };
  }, [active]);

  const mark = useMemo(() => {
    if (!email) return "";
    const text = email.replace(/[<>&"']/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="200"><text x="20" y="110" transform="rotate(-24 180 100)" font-family="Arial, sans-serif" font-size="15" fill="#ffffff" fill-opacity="0.07">${text}</text></svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }, [email]);

  if (!active || !mark) return null;
  return <div className="bi-watermark" aria-hidden="true" style={{ backgroundImage: mark }} />;
}
