import { useEffect, useState } from "react";
import { errorMessage, request } from "../api/client";

/** GET a path (re-fetching when `path` or `version` changes). Keeps the previous data visible while the next loads. */
export function useApi<T>(path: string | null, version = 0) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string } | null>(null);
  const [last, setLast] = useState<T | undefined>(undefined);
  const key = `${path}|${version}`;
  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<T>(path);
        if (!cancelled) {
          setState({ key, data });
          setLast(data);
        }
      } catch (err) {
        if (!cancelled) setState({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [path, key]);
  const current = state?.key === key ? state : null;
  return { data: current?.data ?? last, error: current?.error, loading: !current };
}

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
};
