import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { errorMessage, request } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { NavContext, type NavContextValue, type NavStatus } from "./nav-context";
import type { NavPayload } from "./types";

const REFRESH_AFTER_MS = 20_000;

/**
 * Loads the sidebar the BACKEND computed for the signed-in user (role, clinic, approval state and
 * the Admin's visibility settings are all resolved server-side). Mount it with key={user.id}.
 */
export default function NavProvider({ children }: { children: ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState<{ status: NavStatus; payload: NavPayload | null; error: string }>({
    status: "loading",
    payload: null,
    error: "",
  });
  const lastLoaded = useRef(0);
  // the access state this session believes in; compared with the server's on every menu load
  const sessionRestricted = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    sessionRestricted.current = user?.access_restricted;
  }, [user?.access_restricted]);

  const load = useCallback(async () => {
    try {
      const { data } = await request<NavPayload>("/navigation/me");
      lastLoaded.current = Date.now();
      setState({ status: "ready", payload: data, error: "" });
      // e.g. a clinic was approved or suspended while this tab was open: refresh the session too
      if (sessionRestricted.current !== undefined && sessionRestricted.current !== data.restricted) void refreshUser();
    } catch (err) {
      // keep showing the last good sidebar if a background refresh fails
      setState((s) => ({ status: s.payload ? "ready" : "error", payload: s.payload, error: errorMessage(err) }));
    }
  }, [refreshUser]);

  // first load, and again whenever access changes (e.g. a Doctor's profile gets approved)
  const restricted = user?.access_restricted;
  useEffect(() => {
    void load();
  }, [load, restricted]);

  // pick up an Admin's changes without logout/login: refresh when the tab regains focus
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoaded.current > REFRESH_AFTER_MS) void load();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const value = useMemo<NavContextValue>(() => ({ ...state, reload: load }), [state, load]);
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}
