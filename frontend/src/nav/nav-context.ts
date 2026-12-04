import { createContext, useContext } from "react";
import type { NavPayload } from "./types";

export type NavStatus = "loading" | "ready" | "error";

export interface NavContextValue {
  status: NavStatus;
  payload: NavPayload | null;
  error: string;
  /** Re-reads the sidebar from the backend (after an Admin saves, on focus, on approval). */
  reload: () => Promise<void>;
}

export const NavContext = createContext<NavContextValue | null>(null);

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavProvider>");
  return ctx;
}
