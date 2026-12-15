import { createFileRoute, redirect } from "@tanstack/react-router";

// Paid access (2026-12-15): the login page is /login now.
export const Route = createFileRoute("/sign-in")({
  beforeLoad: () => {
    throw redirect({ href: "/login", replace: true, statusCode: 301 });
  },
});
