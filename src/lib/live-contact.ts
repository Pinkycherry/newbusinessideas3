import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { SUPPORT_EMAIL } from "@/lib/bi-plans";

/**
 * Official emails (19 Dec 2026): the founder sets the support and partners
 * emails once, in the CMS Business column ("Official emails"). They live in
 * Supabase bi_settings and are read here through the public rpc bi_contact(),
 * so a change shows on the site with no deploy. SUPPORT_EMAIL is only the
 * fallback for the first paint and for when the database is unreachable.
 */
type Contact = { support_email: string; partners_email: string };

let cached: Contact | null = null;
let pending: Promise<Contact | null> | null = null;

function loadContact(): Promise<Contact | null> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = Promise.resolve(authClient.rpc("bi_contact"))
      .then(({ data }) => {
        const d = data as Partial<Contact> | null;
        if (d?.support_email && d?.partners_email) cached = { support_email: d.support_email, partners_email: d.partners_email };
        return cached;
      })
      .catch(() => null)
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

function useContact(field: keyof Contact): string {
  const [email, setEmail] = useState<string>(cached?.[field] ?? SUPPORT_EMAIL);
  useEffect(() => {
    let live = true;
    void loadContact().then((c) => {
      if (live && c?.[field]) setEmail(c[field]);
    });
    return () => {
      live = false;
    };
  }, [field]);
  return email;
}

/** Support email shown to buyers and members. */
export function useSupportEmail(): string {
  return useContact("support_email");
}

/** Email shown to partners on /partner. */
export function usePartnersEmail(): string {
  return useContact("partners_email");
}
