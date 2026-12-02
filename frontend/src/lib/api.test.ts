import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorMessage, getToken, setToken } from "./api";

const fetchMock = vi.fn();
let stored: Record<string, string> = {};
const storageMock = {
  getItem: (key: string) => stored[key] ?? null,
  setItem: (key: string, value: string) => {
    stored[key] = value;
  },
  removeItem: (key: string) => {
    delete stored[key];
  },
  clear: () => {
    stored = {};
  },
};

function jsonResponse(status: number, body: string) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  } as Response;
}

describe("API client", () => {
  beforeEach(() => {
    stored = {};
    fetchMock.mockReset();
    vi.stubGlobal("localStorage", storageMock);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores and clears the access token", () => {
    expect(getToken()).toBeNull();
    setToken("demo-token");
    expect(getToken()).toBe("demo-token");
    setToken(null);
    expect(getToken()).toBeNull();
  });

  it("sends the bearer token and parses a successful JSON response", async () => {
    setToken("demo-token");
    fetchMock.mockResolvedValue(jsonResponse(200, '{"status":"ok"}'));

    await expect(api<{ status: string }>("/health")).resolves.toEqual({ status: "ok" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/health");
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer demo-token");
    expect((init.headers as Headers).get("Accept")).toBe("application/json");
  });

  it("surfaces backend detail messages as ApiError", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, '{"detail":"Request validation failed."}'),
    );

    await expect(api("/profile")).rejects.toMatchObject({
      name: "ApiError",
      status: 422,
      message: "Request validation failed.",
    });
  });

  it("clears an invalid session on 401 responses", async () => {
    setToken("expired-token");
    fetchMock.mockResolvedValue(jsonResponse(401, '{"detail":"Invalid or expired session."}'));

    await expect(api("/auth/me")).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
  });

  it("returns a friendly network error when the backend is unreachable", async () => {
    fetchMock.mockRejectedValue(new Error("connection refused"));

    await expect(api("/health")).rejects.toMatchObject({
      status: 0,
      message: "Cannot reach the CareerPilot API. Check that the backend is running.",
    });
  });

  it("formats unknown errors and ApiError messages", () => {
    expect(errorMessage(new ApiError("Useful message", 400))).toBe("Useful message");
    expect(errorMessage(new Error("Standard error"))).toBe("Standard error");
    expect(errorMessage("unexpected")).toBe("Something went wrong. Please try again.");
  });
});
