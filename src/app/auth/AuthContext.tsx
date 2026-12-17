import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { describeAuthError } from "@/utils/errors";
import type { OwnerStatus } from "@/modules/auth/access";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  ownerStatus: OwnerStatus;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<string | null>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [ownerStatus, setOwnerStatus] = useState<OwnerStatus>("unknown");

  useEffect(() => {
    let active = true;
    let authEventReceived = false;
    let requestSequence = 0;

    const checkOwner = async (nextSession: Session | null) => {
      const sequence = ++requestSequence;
      if (!nextSession) {
        if (active) setOwnerStatus("unknown");
        return;
      }
      if (active) setOwnerStatus("checking");
      try {
        const { data, error } = await supabase.rpc("is_current_app_owner");
        if (!active || sequence !== requestSequence) return;
        setOwnerStatus(error ? "error" : data === true ? "owner" : "not_owner");
      } catch {
        if (active && sequence === requestSequence) setOwnerStatus("error");
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      if (!active) return;
      setSession(nextSession);
      setLoading(false);
      void Promise.resolve().then(() => checkOwner(nextSession));
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (!authEventReceived) {
        const restored = error ? null : data.session;
        setSession(restored);
        void checkOwner(restored);
      }
      setLoading(false);
    }).catch(() => {
      if (!active) return;
      if (!authEventReceived) {
        setSession(null);
        setOwnerStatus("unknown");
      }
      setLoading(false);
    });

    return () => { active = false; requestSequence += 1; subscription.unsubscribe(); };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? describeAuthError(error).explanation : null;
    } catch (error) {
      return describeAuthError(error).explanation;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      return error ? "Unable to sign out. Please try again." : null;
    } catch {
      return "Unable to reach the sign-out service. Check your connection and try again.";
    }
  }, []);

  const value = useMemo(() => ({
    session, user: session?.user ?? null, loading, ownerStatus, signIn, signOut,
  }), [session, loading, ownerStatus, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
