import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { authClient } from "@/lib/auth-client";

/** Paid plans sold through ethicalfounder.in (2026-12-15). "none" = no active plan. */
export type PlanTier = "none" | "browse" | "full" | "lifetime";

export type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | {
      status: "authenticated";
      session: Session;
      planTier: PlanTier;
      hasActivePlan: boolean;
      /** The Validate button: Full and Lifetime only. */
      canValidate: boolean;
      /** ISO date the plan ends; null for lifetime or no plan. */
      expiresAt: string | null;
    };

type Access = { tier: PlanTier; canValidate: boolean; expiresAt: string | null };
const NO_ACCESS: Access = { tier: "none", canValidate: false, expiresAt: null };

/**
 * The signed-in user and their best active plan. The plan comes from the
 * my_access() database function (purchases written by the ef-order function)
 * and fails closed to "none" on any error rather than assuming access.
 */
export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [access, setAccess] = useState<Access>(NO_ACCESS);

  useEffect(() => {
    authClient.auth
      .getSession()
      .then(({ data }: { data: { session: Session | null } }) => setSession(data.session));
    const { data: sub } = authClient.auth.onAuthStateChange(
      (_event: string, next: Session | null) => setSession(next),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      setAccess(NO_ACCESS);
      return;
    }
    let cancelled = false;
    authClient.rpc("my_access").then(
      ({ data }: { data: unknown }) => {
        if (cancelled) return;
        const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
        const tier = row?.["tier"];
        if (tier === "browse" || tier === "full" || tier === "lifetime") {
          setAccess({
            tier,
            canValidate: row?.["can_validate"] === true,
            expiresAt: (row?.["expires_at"] as string | null | undefined) ?? null,
          });
        } else {
          setAccess(NO_ACCESS);
        }
      },
      () => {
        if (!cancelled) setAccess(NO_ACCESS);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  if (session === undefined) return { status: "loading" };
  if (!session) return { status: "anonymous" };
  return {
    status: "authenticated",
    session,
    planTier: access.tier,
    hasActivePlan: access.tier !== "none",
    canValidate: access.canValidate,
    expiresAt: access.expiresAt,
  };
}
