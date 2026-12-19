import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

import { useAuth } from "@/hooks/use-auth";
import { isMembersPage } from "@/lib/open-pages";

/**
 * Members-only lock for in-app navigation (19 Dec 2026). The server locks every full page load and
 * every data call, but a tap on a header link changes the page inside the browser without a page
 * load. Before such a page shows, this asks the server (/__member/check, same rule as the page
 * lock). No pass: a full page load, which the server sends to /login. The page stays covered until
 * the answer comes. A members page that the server itself rendered is already allowed.
 */
let confirmed = false;
let firstPath: string | null = null;

export function MemberNavGuard() {
  const location = useRouterState({ select: (s) => s.location });
  const auth = useAuth();
  const path = location.pathname;
  const members = isMembersPage(path);
  if (firstPath === null) {
    firstPath = path;
    if (members) confirmed = true;
  }
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (auth.status === "anonymous" && firstPath !== path) confirmed = false;
  }, [auth.status, path]);

  useEffect(() => {
    if (!members || confirmed) return;
    let live = true;
    setChecking(true);
    fetch("/__member/check", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ ok?: boolean }>) : { ok: false }))
      .catch(() => ({ ok: false }))
      .then((d) => {
        if (!live) return;
        if (d.ok) {
          confirmed = true;
          setChecking(false);
        } else {
          window.location.replace(path + (location.searchStr ?? ""));
        }
      });
    return () => {
      live = false;
    };
  }, [members, path, location.searchStr]);

  if (!members || confirmed) return null;
  void checking;
  return <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 2147483646, background: "#0c0606" }} />;
}
