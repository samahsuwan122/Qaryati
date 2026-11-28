import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "./externalServiceError";
import { GeocodingService } from "./geocoding.service";
import type { GeocodeResult, GeocodingProvider } from "./geocoding.types";

const result: GeocodeResult = { latitude: 32.18, longitude: 35.32, displayName: "Beit Furik" };

const fast = { minIntervalMs: 0, retryDelayMs: 0, maxRetries: 2, cacheTtlMs: 60_000 };

function makeProvider(impl: GeocodingProvider["geocode"]) {
  const geocode = vi.fn(impl);
  return { provider: { geocode } as GeocodingProvider, geocode };
}

const temporary = () => new ExternalServiceError(504, "EXTERNAL_TIMEOUT", "timeout", true);

describe("GeocodingService", () => {
  it("returns the provider result", async () => {
    const { provider } = makeProvider(async () => result);
    const service = new GeocodingService(provider, fast);
    expect(await service.geocode("Beit Furik")).toEqual(result);
  });

  it("serves repeated queries from the cache", async () => {
    const { provider, geocode } = makeProvider(async () => result);
    const service = new GeocodingService(provider, fast);
    await service.geocode("Beit Furik");
    await service.geocode("  beit furik ");
    expect(geocode).toHaveBeenCalledTimes(1);
  });

  it("caches a 'not found' answer too", async () => {
    const { provider, geocode } = makeProvider(async () => null);
    const service = new GeocodingService(provider, fast);
    expect(await service.geocode("Nowhere")).toBeNull();
    await service.geocode("Nowhere");
    expect(geocode).toHaveBeenCalledTimes(1);
  });

  it("retries temporary failures and then succeeds", async () => {
    let calls = 0;
    const { provider, geocode } = makeProvider(async () => {
      calls++;
      if (calls < 3) throw temporary();
      return result;
    });
    const service = new GeocodingService(provider, fast);
    expect(await service.geocode("Beit Furik")).toEqual(result);
    expect(geocode).toHaveBeenCalledTimes(3);
  });

  it("gives up after the maximum number of retries", async () => {
    const { provider, geocode } = makeProvider(async () => {
      throw temporary();
    });
    const service = new GeocodingService(provider, fast);
    await expect(service.geocode("Beit Furik")).rejects.toMatchObject({ code: "EXTERNAL_TIMEOUT" });
    expect(geocode).toHaveBeenCalledTimes(3);
  });

  it("does not retry when the provider rate limit is reached", async () => {
    const { provider, geocode } = makeProvider(async () => {
      throw new ExternalServiceError(503, "EXTERNAL_RATE_LIMITED", "limited", false);
    });
    const service = new GeocodingService(provider, fast);
    await expect(service.geocode("Beit Furik")).rejects.toMatchObject({ code: "EXTERNAL_RATE_LIMITED" });
    expect(geocode).toHaveBeenCalledTimes(1);
  });

  it("does not cache failures", async () => {
    let calls = 0;
    const { provider, geocode } = makeProvider(async () => {
      calls++;
      if (calls === 1) throw new ExternalServiceError(502, "EXTERNAL_BAD_RESPONSE", "bad", false);
      return result;
    });
    const service = new GeocodingService(provider, fast);
    await expect(service.geocode("Beit Furik")).rejects.toBeDefined();
    expect(await service.geocode("Beit Furik")).toEqual(result);
    expect(geocode).toHaveBeenCalledTimes(2);
  });

  it("rejects a query that is too short", async () => {
    const { provider, geocode } = makeProvider(async () => result);
    const service = new GeocodingService(provider, fast);
    await expect(service.geocode(" a ")).rejects.toMatchObject({ statusCode: 400, code: "INVALID_QUERY" });
    expect(geocode).not.toHaveBeenCalled();
  });

  it("keeps a minimum interval between provider calls", async () => {
    const times: number[] = [];
    const { provider } = makeProvider(async () => {
      times.push(Date.now());
      return result;
    });
    const service = new GeocodingService(provider, { ...fast, minIntervalMs: 80 });
    await Promise.all([service.geocode("Huwara"), service.geocode("Jamma'in")]);
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(70);
  });
});