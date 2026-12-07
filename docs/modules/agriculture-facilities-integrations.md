# Agriculture, Facilities and External API Integration

Owner: Zakiyya. Status: module implementation is present; pending team review and Auth integration.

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

`Agriculture` and `Facilities` (both linked to `Villages` and optionally to `Sources`). This work did not change those models or their tables. In `prisma/schema.prisma`, the Prisma Client generator outputs to `../src/generated/prisma`, keeping the generated client inside `src` (required by `rootDir` in `tsconfig.json`). The `Village.administrative_area` relation also explicitly maps its existing foreign key as `Villages_administrative_area_id_fkey`; this names the constraint used to identify that specific foreign-key error and does not add a table, column, or migration.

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

## 6. Importing the supplied pilot dataset

The dedicated importer is `npm.cmd run import:agriculture-facilities`; it defaults to a read-only dry-run. Use `npm.cmd run import:agriculture-facilities -- --apply` only after reviewing the dry-run report and arranging a write pause for the API. The importer's PostgreSQL advisory lock serializes cooperating importer runs; API writes do not acquire that lock. Therefore, pause or otherwise suspend API writes for the duration of Apply. No API behavior or database uniqueness constraint is added by the importer.

The importer resolves both the exported English alias and Arabic village name to one and the same unique `Village.id`; missing, ambiguous, or conflicting name matches abort planning. Record identity follows the API service rules: same resolved village and case-insensitive activity/facility name after trimming for comparison. Original imported text is retained when creating rows. Repeated identities and differing existing records are returned as conflicts; when any conflict exists, `writesWillOccur` is false and Apply creates nothing. The report distinguishes planned creations, exact skips, conflicts, and source reuse/creation. A source metadata conflict includes `fieldDifferences` with imported and database values for title, publisher, publication date, access time, and notes. Publication dates compare by calendar date; access times compare as instants after the importer's timezone normalization. Missing optional fields are not compared, while explicit `null` is compared with database `null`. Source rows are matched by exact URL and are never overwritten. No Audit Log rows are manufactured because the bulk import has no authenticated actor.

The import writes Sources, Agriculture, and Facilities in one transaction. The read-only dry-run uses a read-only transaction. Neither mode requires or creates schema changes.

## 7. Error model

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

## 8. External API integration design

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

## 9. Raw SQL

`agricultureRepository.countByType` uses `prisma.$queryRaw` with `Prisma.sql` to group activities by type for a village. Values are sent as bound parameters, so there is no string concatenation and no SQL injection risk. An aggregate with `GROUP BY` is a natural fit for direct SQL.

## 10. Testing

Run these module tests with `npm run test:modules` (Vitest). `npm test` runs the broader Node.js test suites and is not the command for these module tests.

| Level | What is covered | Approach |
|---|---|---|
| Unit: validation | Zod schemas for both modules | Pure functions, no mocks |
| Unit: services | Business rules (missing village, missing source, duplicates, pagination meta, summary) | Repository mocked |
| Unit: integration layer | Provider response mapping (success, empty, 429, 500, timeout, network failure, bad JSON); service cache, retry, no-retry on 429, failures not cached, minimum interval | `fetch` and provider mocked, no internet needed |

HTTP-level integration tests against a test database are not written yet (see open points).

## 11. Manual smoke test

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/v1/villages/1/agriculture -ContentType "application/json" -Body '{"activity_name":"Olives","activity_type":"crop"}'
Invoke-RestMethod http://localhost:3000/api/v1/villages/1/agriculture/summary
Invoke-RestMethod "http://localhost:3000/api/v1/geocoding/search?q=Huwara, Palestine"
```

## 12. Open points for the team

1. **Authentication and roles:** write endpoints (POST, PATCH, DELETE) are currently open. They must be protected once the Users/Auth module is ready.
2. **Audit log:** changes to agriculture and facilities should write to `Audit_Logs` through the Auth/Audit module (who and when).
3. **Duplicated helpers:** `villageExists` and `sourceExists` are repeated in both repositories and read the `Villages` and `Sources` tables directly. They should move behind the Villages module interface or into shared code.
4. **Verification status and conflicting data:** there is no field for verification status or for conflicting values. A team-wide strategy is needed.
5. **Crafts overlap:** crafts appear as an economic activity here (`craft`) and as heritage in `Heritage_Items`. Agreement needed on which module owns which case.
6. **No unique constraint** on (`village_id`, name) in either table. Duplicates are prevented only in the service.
7. **Cache and rate limit are in memory:** lost on restart and not shared between instances. Acceptable for a single-instance project.
8. **Indexes:** only the basic indexes from the initial migration exist. Further indexes should follow k6 measurements.
