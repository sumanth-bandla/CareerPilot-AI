import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { apiClient, getToken, setToken } from "@/lib/api";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { User } from "@/types";

type AuthMode = "supabase" | "demo" | null;

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authMode: AuthMode;
  supabaseConfigured: boolean;
  loginDemo: (email: string, name: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string, name: string) => Promise<{ needsEmailConfirmation: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AUTH_MODE_KEY = "careerpilot.auth_mode";

function getStoredAuthMode(): AuthMode {
  const value = localStorage.getItem(AUTH_MODE_KEY);
  return value === "supabase" || value === "demo" ? value : null;
}

function setStoredAuthMode(mode: AuthMode) {
  if (mode) localStorage.setItem(AUTH_MODE_KEY, mode);
  else localStorage.removeItem(AUTH_MODE_KEY);
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>(getStoredAuthMode());

  const clearLocalAuth = useCallback(() => {
    setToken(null);
    setStoredAuthMode(null);
    setAuthMode(null);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    // If we have a Supabase session, prefer its access token.
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (session?.access_token) {
        setToken(session.access_token);
        setStoredAuthMode("supabase");
        setAuthMode("supabase");
      }
    }

    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const me = await apiClient.me();
      setUser(me);
      // Keep auth mode aligned with token source.
      if (!getStoredAuthMode() && supabaseConfigured) {
        setStoredAuthMode("supabase");
        setAuthMode("supabase");
      }
    } catch {
      // Stale/invalid token.
      clearLocalAuth();
      if (supabase) {
        // Avoid leaving a broken Supabase session around.
        await supabase.auth.signOut().catch(() => undefined);
      }
    } finally {
      setLoading(false);
    }
  }, [clearLocalAuth]);

  useEffect(() => {
    void refresh();

    const onUnauthorized = () => {
      clearLocalAuth();
      if (supabase) void supabase.auth.signOut().catch(() => undefined);
    };
    window.addEventListener("careerpilot:unauthorized", onUnauthorized);

    let subscription: { unsubscribe: () => void } | null = null;
    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange(
        async (_event: AuthChangeEvent, session: Session | null) => {
          if (session?.access_token) {
            setToken(session.access_token);
            setStoredAuthMode("supabase");
            setAuthMode("supabase");
            // Refresh profile in background; don't block UI.
            try {
              const me = await apiClient.me();
              setUser(me);
            } catch {
              // If backend can't verify the token (misconfigured), surface as signed-out state.
              clearLocalAuth();
            }
          } else if (getStoredAuthMode() === "supabase") {
            clearLocalAuth();
          }
        },
      );
      subscription = data.subscription;
    }

    return () => {
      window.removeEventListener("careerpilot:unauthorized", onUnauthorized);
      subscription?.unsubscribe();
    };
  }, [refresh, clearLocalAuth]);

  const loginDemo = useCallback(async (email: string, name: string) => {
    const result = await apiClient.demoLogin(email, name);
    setStoredAuthMode("demo");
    setAuthMode("demo");
    setUser(result.user);
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const token = data.session?.access_token;
    if (!token) throw new Error("Login succeeded but no session token was returned.");
    setToken(token);
    setStoredAuthMode("supabase");
    setAuthMode("supabase");
    setUser(await apiClient.me());
  }, []);

  const signUpWithPassword = useCallback(async (email: string, password: string, name: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const redirectTo = `${window.location.origin}/login`;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: redirectTo,
      },
    });
    if (error) throw error;

    // If email confirmation is disabled, Supabase returns a session immediately.
    const token = data.session?.access_token;
    if (token) {
      setToken(token);
      setStoredAuthMode("supabase");
      setAuthMode("supabase");
      // Give the backend a moment-agnostic call; /auth/me creates the profile row.
      setUser(await apiClient.me());
      return { needsEmailConfirmation: false };
    }
    return { needsEmailConfirmation: true };
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const logout = useCallback(async () => {
    const mode = getStoredAuthMode();
    clearLocalAuth();
    apiClient.logout();
    if (mode === "supabase" && supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
  }, [clearLocalAuth]);

  const value = useMemo(
    () => ({
      user,
      loading,
      authMode,
      supabaseConfigured,
      loginDemo,
      signInWithPassword,
      signUpWithPassword,
      sendPasswordReset,
      updatePassword,
      logout,
      refresh,
    }),
    [user, loading, authMode, loginDemo, signInWithPassword, signUpWithPassword, sendPasswordReset, updatePassword, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
