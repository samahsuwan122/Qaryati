# ADR-0102: Timeout, retry, rate limiting and caching for external calls

Status: Accepted (pending team review)
Date: 2026-11-28
Owner: Zakiyya

## Context

The assignment asks us to handle timeouts and external failures without crashing, to define retry behavior (or explain why retries are not suitable), to respect rate limits, and to cache when useful. Nominatim allows at most 1 request per second.

## Decision

| Concern | Decision | Reason |
|---|---|---|
| Timeout | 5 s per call (`AbortSignal.timeout`) | A slow provider must not hold requests open |
| Retry | Max 2 retries, delays 500 ms then 1000 ms, only when `retryable` (timeout, unreachable, HTTP 5xx) | Temporary failures often recover; permanent ones do not |
| HTTP 429 | Never retried | Retrying adds pressure on a provider that asked us to slow down |
| Rate limit | Single queue, at least 1100 ms between provider calls | Respects the provider limit even with concurrent requests |
| Cache | In-memory map, 24 h TTL, normalized key (trimmed, lowercase); "not found" is cached, failures are not | Place coordinates rarely change; caching an error would hide recovery |

All numbers are read from environment variables with defaults in `integrations.config.ts`.

## Consequences

- Manual check: first request about 470 ms, repeated request about 10 ms (cache hit).
- When the provider is unreachable, the API answers with `EXTERNAL_UNREACHABLE` after the retries and the server keeps running.
- Cache and rate limit live in process memory. They reset on restart and are not shared between several instances. A shared store (for example Redis) would be needed for a multi-instance deployment.
- The queue serializes provider calls, so a burst of different queries waits in line. This is intentional.

## Alternatives considered

- No cache: simpler, but wastes the provider quota and is slower.
- Redis cache: shared and persistent, but adds infrastructure not required for this project.
- Retry on 429: rejected for the reason above.
