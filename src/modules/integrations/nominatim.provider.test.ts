import { afterEach, describe, expect, it, vi } from "vitest";
import { NominatimProvider } from "./nominatim.provider";

const provider = new NominatimProvider();

function mockFetch(impl: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(impl));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("NominatimProvider", () => {
  it("parses a successful response", async () => {
    mockFetch(async () =>
      new Response(JSON.stringify([{ lat: "32.18", lon: "35.32", display_name: "Beit Furik" }]), {
        status: 200,
      }),
    );
    expect(await provider.geocode("Beit Furik")).toEqual({
      latitude: 32.18,
      longitude: 35.32,
      displayName: "Beit Furik",
    });
  });

  it("returns null when nothing is found", async () => {
    mockFetch(async () => new Response("[]", { status: 200 }));
    expect(await provider.geocode("Nowhere")).toBeNull();
  });

  it("maps HTTP 429 to a non-retryable rate-limit error", async () => {
    mockFetch(async () => new Response("", { status: 429 }));
    await expect(provider.geocode("x1")).rejects.toMatchObject({
      code: "EXTERNAL_RATE_LIMITED",
      retryable: false,
    });
  });

  it("maps HTTP 500 to a retryable provider error", async () => {
    mockFetch(async () => new Response("", { status: 500 }));
    await expect(provider.geocode("x1")).rejects.toMatchObject({
      code: "EXTERNAL_PROVIDER_ERROR",
      retryable: true,
    });
  });

  it("maps a timeout to a retryable timeout error", async () => {
    mockFetch(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    await expect(provider.geocode("x1")).rejects.toMatchObject({
      code: "EXTERNAL_TIMEOUT",
      retryable: true,
    });
  });

  it("maps a network failure to a retryable unreachable error", async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(provider.geocode("x1")).rejects.toMatchObject({
      code: "EXTERNAL_UNREACHABLE",
      retryable: true,
    });
  });

  it("rejects invalid JSON from the provider", async () => {
    mockFetch(async () => new Response("not json", { status: 200 }));
    await expect(provider.geocode("x1")).rejects.toMatchObject({ code: "EXTERNAL_BAD_RESPONSE" });
  });
});