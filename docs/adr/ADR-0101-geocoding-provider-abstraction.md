# ADR-0101: Geocoding behind a provider abstraction, using Nominatim

Status: Accepted (pending team review)
Date: 2026-11-28
Owner: Zakiyya (Agriculture + Facilities + External API)

## Context

The course project requires at least one external API (geocoding or mapping) and asks that provider details stay isolated so the provider can be replaced with limited impact. Our budget is zero and the team has no paid API keys.

## Decision

- Define a `GeocodingProvider` interface (`geocode(query): Promise<GeocodeResult | null>`).
- Implement it with `NominatimProvider` (OpenStreetMap). Nominatim is free, needs no secret key, and its usage rules are clear (1 request per second, identifying User-Agent).
- Only `integrations/index.ts` creates the concrete provider. Controllers and services depend on the interface.
- Provider failures are converted to `ExternalServiceError` (a subclass of `AppError`) with a `retryable` flag, so the API returns the same structured error format.
- The endpoint is read-only. Saving coordinates into the `Villages` table belongs to the Villages module.

## Consequences

- Replacing the provider means writing one new class and changing one line.
- Unit tests can use a fake provider, so no internet is needed.
- Nominatim has no service guarantee and strict usage limits, so it is not suitable for heavy production traffic. This is acceptable because the goal is to show robust integration engineering.

## Alternatives considered

- Google Maps Geocoding: better quality, but needs a billing account and a secret key.
- Calling the provider directly from the controller: faster to write, but couples the API to one vendor and makes testing hard.
