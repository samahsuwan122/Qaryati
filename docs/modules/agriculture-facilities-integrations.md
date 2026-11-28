# Agriculture, Facilities and External API Integration

Owner: Zakiyya. Status: implemented on branch `feature/agriculture-facilities`, pending team review and Auth integration.

## 1. Scope

| Module | Responsibility |
|---|---|
| `agriculture` | Crops, livestock, crafts, industries and other economic activities of a village |
| `facilities` | Public facilities (schools, clinics, libraries, community centers, parks, sports facilities) |
| `integrations` | External geocoding provider (Nominatim / OpenStreetMap) behind an abstraction |

Facilities and agriculture are supporting context only. They are not a municipal service-management system.

## 2. Layers and dependency direction

Each module follows the agreed Modular Monolith + Layered Architecture:

```
routes -> controller -> service -> repository -> Prisma (shared client)
```

- Controllers parse and validate input (Zod) and format responses. They never touch the database.
- Services hold business rules and throw `AppError`.
- Repositories are the only layer that talks to the database.
- Shared code: `src/shared/database/prisma.ts`, `src/shared/errors/AppError.ts`, `src/shared/middleware/errorHandler.ts`.

## 3. Database tables used

`Agriculture` and `Facilities` (both linked to `Villages` and optionally to `Sources`). No table was changed by this work. The only change to `prisma/schema.prisma` is the generator `output` path (`../src/generated/prisma`), so the generated client sits inside `src` (required by `rootDir` in `tsconfig.json`).

## 4. API endpoints

All under `/api/v1`.

### Agriculture

| Method | Path | Purpose |
|---|---|---|
| GET | `/villages/:villageId/agriculture` | List with pagination, filter, search, sort |
| GET | `/villages/:villageId/agriculture/summary` | Count of activities per type (raw SQL) |
| POST | `/villages/:villageId/agriculture` | Create |
| GET | `/agriculture/:id` | Details |
| PATCH | `/agriculture/:id` | Partial update |
| DELETE | `/agriculture/:id` | Delete |

List query parameters: `page`, `limit` (max 100), `activity_type`, `search`, `sort_by` (`activity_name` or `created_at`), `order`.
Allowed `activity_type`: `crop`, `livestock`, `craft`, `industry`, `other`.

### Facilities

| Method | Path | Purpose |
|---|---|---|
| GET | `/villages/:villageId/facilities` | List with pagination, filter, search, sort |
| POST | `/villages/:villageId/facilities` | Create |
| GET | `/facilities/:id` | Details |
| PATCH | `/facilities/:id` | Partial update |
| DELETE | `/facilities/:id` | Delete |

Allowed `facility_type`: `school`, `clinic`, `library`, `community_center`, `park`, `sports_facility`, `other`.
`latitude` and `longitude` are optional but must be sent together.

### Geocoding

| Method | Path | Purpose |
|---|---|---|
| GET | `/geocoding/search?q=<text>` | Returns coordinates for a place name (read-only, does not modify villages) |

## 5. Business rules

- The village must exist (`404 VILLAGE_NOT_FOUND`).
- A referenced `source_id` must exist (`400 SOURCE_NOT_FOUND`).
- The same activity or facility name cannot be repeated in one village, case-insensitive (`409 DUPLICATE_ACTIVITY` / `409 DUPLICATE_FACILITY`). Enforced in the service, not by a database constraint.
- Unknown fields in request bodies are rejected. Empty PATCH bodies are rejected.

## 6. Error model

Every error uses the same JSON shape:

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": [{ "field": "activity_type", "message": "Invalid option" }]
  }
}
```

Unexpected errors return `500 INTERNAL_ERROR` with no internal details.

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Invalid body, params or query |
| `INVALID_JSON` | 400 | Malformed JSON body |
| `SOURCE_NOT_FOUND` | 400 | `source_id` does not exist |
| `VILLAGE_NOT_FOUND`, `AGRICULTURE_NOT_FOUND`, `FACILITY_NOT_FOUND`, `LOCATION_NOT_FOUND`, `ROUTE_NOT_FOUND` | 404 | Resource not found |
| `DUPLICATE_ACTIVITY`, `DUPLICATE_FACILITY` | 409 | Duplicate in the same village |
| `EXTERNAL_UNREACHABLE`, `EXTERNAL_PROVIDER_ERROR`, `EXTERNAL_BAD_RESPONSE` | 502 | Geocoding provider problem |
| `EXTERNAL_RATE_LIMITED` | 503 | Provider rate limit reached |
| `EXTERNAL_TIMEOUT` | 504 | Provider timed out |

## 7. External API integration design

```
GeocodingController -> GeocodingService -> GeocodingProvider (interface) -> NominatimProvider
                        (cache, retry,
                         rate limit)
```

- `GeocodingProvider` is the abstraction. Only `src/modules/integrations/index.ts` knows the concrete provider, so replacing it changes one line.
- `NominatimProvider` sets a timeout and a `User-Agent` and maps every failure to an `ExternalServiceError` with a `retryable` flag.
- `GeocodingService` adds cache, retry and rate limiting.

| Concern | Decision |
|---|---|
| Timeout | 5000 ms per call |
| Retry | Up to 2 retries (3 attempts), delay 500 ms then 1000 ms, only for retryable errors (timeout, unreachable, HTTP 5xx) |
| HTTP 429 | Not retried (retrying would increase pressure on the provider) |
| Rate limit | Calls run one at a time, at least 1100 ms apart (Nominatim allows 1 request per second) |
| Cache | In-memory, 24 h TTL, key is the normalized query; "not found" is cached, failures are not |
| Failure behavior | The API returns a structured error and keeps running |

All values are configurable through environment variables (`GEOCODING_BASE_URL`, `GEOCODING_TIMEOUT_MS`, `GEOCODING_USER_AGENT`, `GEOCODING_MAX_RETRIES`, `GEOCODING_RETRY_DELAY_MS`, `GEOCODING_MIN_INTERVAL_MS`, `GEOCODING_CACHE_TTL_MS`). Defaults are in `integrations.config.ts`.

Manual verification on a local machine (single run, not a load test):

| Check | Result |
|---|---|
| First request for "Huwara" (real provider) | about 470 ms |
| Same request again (cache hit) | about 10 ms |
| Provider address set to an unreachable host | API returned `EXTERNAL_UNREACHABLE`, server stayed up |

## 8. Raw SQL

`agricultureRepository.countByType` uses `prisma.$queryRaw` with `Prisma.sql` to group activities by type for a village. Values are sent as bound parameters, so there is no string concatenation and no SQL injection risk. An aggregate with `GROUP BY` is a natural fit for direct SQL.

## 9. Testing

Run with `npm test` (Vitest). 51 tests in 6 files at the time of writing.

| Level | What is covered | Approach |
|---|---|---|
| Unit: validation | Zod schemas for both modules | Pure functions, no mocks |
| Unit: services | Business rules (missing village, missing source, duplicates, pagination meta, summary) | Repository mocked |
| Unit: integration layer | Provider response mapping (success, empty, 429, 500, timeout, network failure, bad JSON); service cache, retry, no-retry on 429, failures not cached, minimum interval | `fetch` and provider mocked, no internet needed |

HTTP-level integration tests against a test database are not written yet (see open points).

## 10. Manual smoke test

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/v1/villages/1/agriculture -ContentType "application/json" -Body '{"activity_name":"Olives","activity_type":"crop"}'
Invoke-RestMethod http://localhost:3000/api/v1/villages/1/agriculture/summary
Invoke-RestMethod "http://localhost:3000/api/v1/geocoding/search?q=Huwara, Palestine"
```

## 11. Open points for the team

1. **Authentication and roles:** write endpoints (POST, PATCH, DELETE) are currently open. They must be protected once the Users/Auth module is ready.
2. **Audit log:** changes to agriculture and facilities should write to `Audit_Logs` through the Auth/Audit module (who and when).
3. **Duplicated helpers:** `villageExists` and `sourceExists` are repeated in both repositories and read the `Villages` and `Sources` tables directly. They should move behind the Villages module interface or into shared code.
4. **Verification status and conflicting data:** there is no field for verification status or for conflicting values. A team-wide strategy is needed.
5. **Crafts overlap:** crafts appear as an economic activity here (`craft`) and as heritage in `Heritage_Items`. Agreement needed on which module owns which case.
6. **No unique constraint** on (`village_id`, name) in either table. Duplicates are prevented only in the service.
7. **Cache and rate limit are in memory:** lost on restart and not shared between instances. Acceptable for a single-instance project.
8. **Indexes:** only the basic indexes from the initial migration exist. Further indexes should follow k6 measurements.
