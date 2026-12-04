/**
 * Single HTTP client for the NestJS backend.
 *
 * Token handling (matches the backend's bearer-token design):
 *  - access token: kept in memory only
 *  - refresh token: sessionStorage (cleared when the tab closes). Never localStorage.
 * On a 401 the client rotates the refresh token once (shared by concurrent requests)
 * and retries; if that fails the session is cleared and the app is told to sign out.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const REFRESH_KEY = "opulent.refresh_token";

export interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: string[];
}

export class ApiError extends Error {
  status: number;
  errors: string[];

  constructor(status: number, message: string, errors: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

// ---------------------------------------------------------------- token store

let accessToken: string | null = null;
let authFailureHandler: (() => void) | null = null;
let refreshing: Promise<boolean> | null = null;

export function getRefreshToken(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setTokens(access: string, refresh: string): void {
  accessToken = access;
  try {
    sessionStorage.setItem(REFRESH_KEY, refresh);
  } catch {
    /* storage unavailable: session lasts until reload */
  }
}

export function clearTokens(): void {
  accessToken = null;
  try {
    sessionStorage.removeItem(REFRESH_KEY);
  } catch {
    /* ignore */
  }
}

/** Registered by the auth provider; called when a session can no longer be recovered. */
export function onAuthFailure(handler: (() => void) | null): void {
  authFailureHandler = handler;
}

// ------------------------------------------------------------------- helpers

const NETWORK_MESSAGE = "Cannot reach the server. Check your connection and try again.";

function friendlyMessage(status: number, serverMessage?: string): string {
  // Unexpected server faults get a generic text; deliberate 503s (e.g. "could not send the
  // email") carry a useful backend message that should reach the user.
  if (status === 500 || status === 502 || (status === 503 && !serverMessage)) {
    return "Something went wrong on the server. Please try again in a moment.";
  }
  if (serverMessage) return serverMessage;
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "The requested item was not found.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  return "The request could not be completed.";
}

async function send(path: string, init: RequestInit, auth: boolean): Promise<Response> {
  const headers = new Headers(init.headers);
  if (auth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  try {
    return await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
  }
}

/** Rotates the refresh token. Concurrent callers share one in-flight request. */
export function restoreSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  const rt = getRefreshToken();
  if (!rt) return Promise.resolve(false);

  refreshing = (async () => {
    try {
      const res = await send(
        "/auth/refresh",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: rt }) },
        false,
      );
      if (!res.ok) return false;
      const json = (await res.json()) as Envelope<{ access_token: string; refresh_token: string }>;
      setTokens(json.data.access_token, json.data.refresh_token);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function readError(res: Response): Promise<ApiError> {
  let body: Partial<Envelope<unknown>> = {};
  try {
    body = (await res.json()) as Partial<Envelope<unknown>>;
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, friendlyMessage(res.status, body.message), body.errors ?? []);
}

async function execute(path: string, init: RequestInit, auth: boolean): Promise<Response> {
  let res = await send(path, init, auth);
  if (res.status === 401 && auth && getRefreshToken()) {
    if (await restoreSession()) {
      res = await send(path, init, auth);
    } else {
      clearTokens();
      authFailureHandler?.();
      throw new ApiError(401, "Your session has expired. Please sign in again.");
    }
  }
  return res;
}

// -------------------------------------------------------------------- public

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  /** Set false for public endpoints (login, forgot/reset password, accept invitation, setup). */
  auth?: boolean;
  headers?: Record<string, string>;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<{ data: T; message: string }> {
  const { method = "GET", body, form, auth = true, headers = {} } = opts;
  const init: RequestInit = { method, headers: { ...headers } };
  if (form) {
    init.body = form; // the browser sets the multipart boundary
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
  }

  const res = await execute(path, init, auth);
  if (!res.ok) throw await readError(res);

  try {
    const json = (await res.json()) as Envelope<T>;
    return { data: (json.data ?? {}) as T, message: json.message ?? "" };
  } catch {
    return { data: {} as T, message: "" };
  }
}

/** Authenticated file download (the API requires the Bearer header, so plain links cannot be used). */
export async function downloadFile(path: string): Promise<{ blob: Blob; filename: string }> {
  const res = await execute(path, { method: "GET" }, true);
  if (!res.ok) throw await readError(res);
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return { blob: await res.blob(), filename: match?.[1] ?? "document" };
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Maps backend validation strings ("phone must be a valid phone number") to
 * { phone: "phone must be ..." } so forms can show field-level messages.
 */
export function fieldErrors(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!(err instanceof ApiError)) return out;
  for (const message of err.errors) {
    const words = message.split(" ");
    const key = words[0] === "property" ? words[1] : words[0];
    if (key && !(key in out)) out[key] = message;
  }
  return out;
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}
