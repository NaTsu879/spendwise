import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError, buildUrl, getAccessToken, refreshAccessToken, setAccessToken, setAuthFailureHandler } from "./api";

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type FetchArgs = [string, RequestInit | undefined];

describe("api client", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setAccessToken(null);
    setAuthFailureHandler(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const calls = () => fetchMock.mock.calls as FetchArgs[];
  const authHeader = (i: number) => (calls()[i][1]?.headers as Record<string, string>).Authorization;

  it("sends the access token and parses JSON", async () => {
    setAccessToken("abc");
    fetchMock.mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api("/auth/me/")).resolves.toEqual({ id: 1 });
    expect(calls()[0][0]).toBe("/api/auth/me/");
    expect(authHeader(0)).toBe("Bearer abc");
  });

  it("refreshes an expired token once and retries the request", async () => {
    setAccessToken("expired");
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "token_not_valid", detail: "expired" }))
      .mockResolvedValueOnce(json(200, { access: "fresh" }))
      .mockResolvedValueOnce(json(200, { ok: true }));

    await expect(api("/summary/")).resolves.toEqual({ ok: true });

    expect(calls().map(([url]) => url)).toEqual(["/api/summary/", "/api/auth/refresh/", "/api/summary/"]);
    expect(calls()[1][1]?.method).toBe("POST");
    expect(authHeader(2)).toBe("Bearer fresh");
    expect(getAccessToken()).toBe("fresh");
  });

  it("shares one refresh between requests that fail at the same time", async () => {
    setAccessToken("expired");
    let resolveRefresh: (r: Response) => void = () => {};
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url === "/api/auth/refresh/") return new Promise<Response>((resolve) => (resolveRefresh = resolve));
      const auth = (init?.headers as Record<string, string>).Authorization;
      return Promise.resolve(auth === "Bearer fresh" ? json(200, { url }) : json(401, { error: "token_not_valid" }));
    });

    const both = Promise.all([api("/transactions/"), api("/budgets/")]);
    await vi.waitFor(() => expect(calls().filter(([u]) => u === "/api/auth/refresh/")).toHaveLength(1));
    resolveRefresh(json(200, { access: "fresh" }));

    await expect(both).resolves.toEqual([{ url: "/api/transactions/" }, { url: "/api/budgets/" }]);
    expect(calls().filter(([u]) => u === "/api/auth/refresh/")).toHaveLength(1);
  });

  it("reports an auth failure when the refresh cookie is no longer valid", async () => {
    const onFailure = vi.fn();
    setAuthFailureHandler(onFailure);
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "not_authenticated", detail: "No token" }))
      .mockResolvedValueOnce(json(401, { error: "token_not_valid" }));

    await expect(api("/summary/")).rejects.toMatchObject({ status: 401, code: "not_authenticated" });
    expect(onFailure).toHaveBeenCalledOnce();
    expect(getAccessToken()).toBeNull();
  });

  it("does not try to refresh after a failed login", async () => {
    fetchMock.mockResolvedValueOnce(json(401, { error: "authentication_failed", detail: "Incorrect email or password." }));
    const error = (await api("/auth/login/", { method: "POST", body: {} }).catch((e) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("Incorrect email or password.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("turns validation errors into field errors", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { error: "validation_error", detail: { amount: ["Too small."] } }));
    const error = (await api("/transactions/", { method: "POST", body: { amount: "0" } }).catch((e) => e)) as ApiError;
    expect(error.fieldErrors).toEqual({ amount: ["Too small."] });
    expect(error.message).toBe("Too small.");
    expect(calls()[0][1]?.body).toBe(JSON.stringify({ amount: "0" }));
  });

  it("handles 204 and non-JSON errors", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api("/transactions/1/", { method: "DELETE" })).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(api("/summary/")).rejects.toMatchObject({ status: 502, message: "Request failed (502)" });
  });

  it("treats a network error during refresh as logged out", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(refreshAccessToken()).resolves.toBeNull();
  });

  it("builds query strings and skips empty values", () => {
    expect(buildUrl("/transactions/", { month: "2026-12", type: "", category: undefined, page: 2 })).toBe(
      "/api/transactions/?month=2026-12&page=2",
    );
  });
});
