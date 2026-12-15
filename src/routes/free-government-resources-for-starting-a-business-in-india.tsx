import { createFileRoute } from "@tanstack/react-router";

// 15 Dec 2026: the site no longer uses the word "free"; this page moved to /government-resources-for-starting-a-business-in-india.
export const Route = createFileRoute("/free-government-resources-for-starting-a-business-in-india")({
  server: {
    handlers: {
      GET: async () => new Response(null, { status: 301, headers: { Location: "/government-resources-for-starting-a-business-in-india" } }),
    },
  },
});
