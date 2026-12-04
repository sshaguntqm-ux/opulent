import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  clearTokens,
  getRefreshToken,
  onAuthFailure,
  request,
  restoreSession,
  setTokens,
} from "../api/client";
import type { LoginResult, SessionUser } from "../api/types";
import { AuthContext, type AuthContextValue, type AuthStatus } from "./auth-context";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (getRefreshToken() ? "loading" : "anonymous"));

  // A session that cannot be refreshed any more: drop to the login screen.
  useEffect(() => {
    onAuthFailure(() => {
      setUser(null);
      setStatus("anonymous");
    });
    return () => onAuthFailure(null);
  }, []);

  // Restore the session after a page reload using the tab's refresh token.
  useEffect(() => {
    if (!getRefreshToken()) return;
    let cancelled = false;
    void (async () => {
      try {
        if (!(await restoreSession())) throw new Error("no session");
        const { data } = await request<{ user: SessionUser }>("/auth/me");
        if (cancelled) return;
        setUser(data.user);
        setStatus("authenticated");
      } catch {
        if (cancelled) return;
        clearTokens();
        setUser(null);
        setStatus("anonymous");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await request<LoginResult>("/auth/login", {
      method: "POST",
      body: { email: email.trim(), password },
      auth: false,
    });
    setTokens(data.access_token, data.refresh_token);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const rt = getRefreshToken();
    try {
      if (rt) await request("/auth/logout", { method: "POST", body: { refresh_token: rt }, auth: false });
    } catch {
      /* the local session is cleared regardless */
    }
    clearTokens();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await request<{ user: SessionUser }>("/auth/me");
      setUser(data.user);
      return data.user;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, logout, refreshUser }),
    [user, status, login, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
