import { ExternalServiceError } from "./externalServiceError";
import { integrationsConfig } from "./integrations.config";
import type { GeocodeResult, GeocodingProvider } from "./geocoding.types";

interface NominatimItem {
  lat: string;
  lon: string;
  display_name: string;
}

export class NominatimProvider implements GeocodingProvider {
  async geocode(query: string): Promise<GeocodeResult | null> {
    const { baseUrl, timeoutMs, userAgent } = integrationsConfig.geocoding;

    const url = new URL("/search", baseUrl);
    url.searchParams.set("q", query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": userAgent, Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new ExternalServiceError(504, "EXTERNAL_TIMEOUT", "Geocoding provider timed out", true);
      }
      throw new ExternalServiceError(502, "EXTERNAL_UNREACHABLE", "Geocoding provider is unreachable", true);
    }

    if (response.status === 429) {
      throw new ExternalServiceError(503, "EXTERNAL_RATE_LIMITED", "Geocoding provider rate limit reached", false);
    }
    if (response.status >= 500) {
      throw new ExternalServiceError(502, "EXTERNAL_PROVIDER_ERROR", "Geocoding provider failed", true);
    }
    if (!response.ok) {
      throw new ExternalServiceError(502, "EXTERNAL_BAD_RESPONSE", "Geocoding provider rejected the request", false);
    }

    let data: NominatimItem[];
    try {
      data = (await response.json()) as NominatimItem[];
    } catch {
      throw new ExternalServiceError(502, "EXTERNAL_BAD_RESPONSE", "Geocoding provider returned invalid data", false);
    }

    const first = data[0];
    if (!first) return null;

    const latitude = Number(first.lat);
    const longitude = Number(first.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new ExternalServiceError(502, "EXTERNAL_BAD_RESPONSE", "Geocoding provider returned invalid coordinates", false);
    }

    return { latitude, longitude, displayName: first.display_name };
  }
}