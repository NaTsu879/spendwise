"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, refreshAccessToken, setAccessToken, setAuthFailureHandler } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

export const DEMO_CREDENTIALS = { email: "demo@spendwise.dev", password: "Demo@1234" } as const;

type Status = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: Status;
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
  /** Use a token pair returned by e.g. change-password. */
  acceptSession: (auth: AuthResponse) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);

  const acceptSession = useCallback((auth: AuthResponse) => {
    setAccessToken(auth.access);
    setUser(auth.user);
    setStatus("authenticated");
  }, []);

  const endSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus("unauthenticated");
    queryClient.clear();
  }, [queryClient]);

  // On first load the access token is gone (it was only in memory); use the refresh cookie to get a new one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await refreshAccessToken();
      if (cancelled) return;
      if (!token) return setStatus("unauthenticated");
      try {
        const me = await api<User>("/auth/me/");
        if (!cancelled) {
          setUser(me);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) setStatus("unauthenticated");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // If a request can't be retried because the session expired, send the user to the login page.
  useEffect(() => {
    setAuthFailureHandler(() => {
      endSession();
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    });
    return () => setAuthFailureHandler(null);
  }, [endSession, router]);

  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await api<AuthResponse>("/auth/login/", { method: "POST", body: { email, password } });
      queryClient.clear();
      acceptSession(auth);
      return auth.user;
    },
    [acceptSession, queryClient],
  );

  const register = useCallback(
    async (data: { name: string; email: string; password: string }) => {
      const auth = await api<AuthResponse>("/auth/register/", { method: "POST", body: data });
      queryClient.clear();
      acceptSession(auth);
      return auth.user;
    },
    [acceptSession, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout/", { method: "POST" });
    } finally {
      endSession();
      router.replace("/login");
    }
  }, [endSession, router]);

  const value = useMemo(
    () => ({ status, user, login, register, logout, setUser, acceptSession }),
    [status, user, login, register, logout, acceptSession],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
