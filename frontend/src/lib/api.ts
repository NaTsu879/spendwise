/**
 * API client.
 *
 * - The access token lives only in memory (this module), never in localStorage.
 * - The refresh token is an httpOnly cookie that JavaScript can't read; the browser sends it to
 *   /api/auth/refresh/ automatically because /api/* is served from our own domain (Next.js rewrite).
 * - When a request gets 401, the client refreshes once and retries. Concurrent 401s share one refresh.
 */

export const API_BASE = "/api";

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onAuthFailure: (() => void) | null = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Called when the session can't be renewed (refresh failed): the app redirects to /login. */
export function setAuthFailureHandler(handler: (() => void) | null) {
  onAuthFailure = handler;
}

export class ApiError extends Error {
  status: number;
  code: string;
  detail: unknown;

  constructor(status: number, code: string, detail: unknown) {
    super(typeof detail === "string" ? detail : ApiError.firstMessage(detail) ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }

  /** Field errors from a 400 response, e.g. {"amount": ["Amount must be greater than zero."]}. */
  get fieldErrors(): Record<string, string[]> {
    if (this.detail && typeof this.detail === "object" && !Array.isArray(this.detail)) {
      return this.detail as Record<string, string[]>;
    }
    return {};
  }

  static firstMessage(detail: unknown): string | undefined {
    if (!detail || typeof detail !== "object") return undefined;
    for (const value of Object.values(detail as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
      if (typeof value === "string") return value;
    }
    return undefined;
  }
}

/** Get a new access token using the refresh cookie. Returns null if the session is gone. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/auth/refresh/`, { method: "POST", credentials: "same-origin" })
      .then(async (res) => (res.ok ? ((await res.json()) as { access: string }).access : null))
      .catch(() => null)
      .then((token) => {
        accessToken = token;
        return token;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Return the raw Response (e.g. for CSV downloads) instead of parsed JSON. */
  raw?: boolean;
}

export function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ""}`;
}

async function toApiError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    return new ApiError(res.status, body.error ?? "error", body.detail ?? body);
  } catch {
    return new ApiError(res.status, "error", `Request failed (${res.status})`);
  }
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, raw } = options;
  const url = buildUrl(path, query);

  const send = () =>
    fetch(url, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: raw ? "*/*" : "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res = await send();

  // Login/register/refresh answer 401 for bad credentials; only retry real API calls.
  if (res.status === 401 && !path.startsWith("/auth/login") && !path.startsWith("/auth/register")) {
    const token = await refreshAccessToken();
    if (token) {
      res = await send();
    } else {
      onAuthFailure?.();
    }
  }

  if (!res.ok) throw await toApiError(res);
  if (raw) return res as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
