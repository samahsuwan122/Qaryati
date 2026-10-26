# Village & Geography: implemented API

This document describes the implementation, using Express 5, TypeScript, PostgreSQL 17 and Prisma 7. Routes call controllers, controllers call services, and services call repositories. Authentication remains owned by users-auth.

The module owns village identity, additional names, administrative-area retrieval and registered village-to-village relations. It does not own population, heritage, agriculture, source acquisition, user identity or audit workflows. `docs/architecture.md` remains the shared initial proposal (its database stack is still labeled planned); this document describes the implemented module without asserting completion of other modules.

Routes select operations and perform boundary validation; controllers translate HTTP calls and forward exceptions; services enforce business/reference/scope rules; repositories map DTOs and query Prisma. `server.ts` composes dependencies using `shared/prisma.ts`. No controller queries Prisma, and no new cross-module repository dependency was introduced.

## Database mappings

| Prisma model | PostgreSQL table | API mapping |
| --- | --- | --- |
| Village | Villages | governorate_id -> administrative_area_id; location_description -> description |
| AdministrativeArea | Administrative_Areas | Existing hierarchical area model; no Governorates table |
| VillageName | Village_Names | village_id, name, language, name_type, source_id, notes |
| VillageRelation | Village_Relations | village_id, related_village_id, relation_type, distance_km, notes |
| Source | Sources | Existing reference records; names never create sources |

GET governorates selects area_type = governorate, case insensitive. Other area types are excluded. Existing village writes continue accepting an existing administrative area via governorate_id for compatibility; restricting that field to governorates requires team agreement.

The existing migration already defines the ordered unique pair, the expression index village_unordered_pair_unique using LEAST/GREATEST, no-self and nonnegative-distance checks. No migration or conflicting constraint was added. VillageName has no unique database constraint: API writes lock the parent village row in a transaction and compare name + language + name_type case insensitively, excluding the updated record. Source and notes do not distinguish otherwise duplicate names. Direct database writers must follow this protocol; a database-wide normalized unique index needs team agreement.

## Routes and contracts

All paths below start with /api/v1. Resource responses are plain JSON objects; collection responses are arrays except the existing paginated village list.

| Method | Path | Result |
| --- | --- | --- |
| POST | /villages | 201 village |
| GET | /villages | 200 data and pagination |
| GET | /villages/:id | 200 village, existing response preserved |
| PATCH | /villages/:id | 200 updated village |
| DELETE | /villages/:id | Existing conditional local deletion policy |
| GET | /governorates | 200 actual AdministrativeArea records |
| GET | /villages/:id/geography | 200 complete available geography |
| GET | /villages/:villageId/names | 200 additional name array |
| POST | /villages/:villageId/names | 201 name |
| PATCH | /villages/:villageId/names/:nameId | 200 name |
| DELETE | /villages/:villageId/names/:nameId | 204 empty |
| GET | /villages/:villageId/neighbors | 200 relationship array |
| POST | /villages/:villageId/neighbors | 201 relationship |
| PATCH | /villages/:villageId/neighbors/:relationId | 200 relationship |
| DELETE | /villages/:villageId/neighbors/:relationId | 204 empty |

nameId and relationId identify child records, not the neighboring village. Names are scoped to their parent village. Relationships can be read, updated or deleted through either endpoint village. Deleting a relationship never deletes either village.

Existing village search/filter/sort/pagination is preserved: search (Arabic/English), governorate_id, sort=id|name_ar|name_en, order=asc|desc, page default 1, limit default 10 and maximum 100. Name sorts use ID as a stable tie breaker.

### Request examples (synthetic test fixtures)

Create name (all three text fields required):

```json
{"name":"Fixture alternate spelling","language":"en","name_type":"Alternative","notes":"Synthetic test data"}
```

source_id may reference an existing Sources.id; no source is inferred. PATCH accepts any nonempty subset of these fields. source_id and notes accept null to clear them. Response example:

```json
{"id":21,"village_id":10,"name":"Fixture alternate spelling","language":"en","name_type":"Alternative","source_id":null,"notes":"Synthetic test data","created_at":"2026-10-25T00:00:00.000Z","updated_at":"2026-10-25T00:00:00.000Z"}
```

Create relationship between synthetic test villages (IDs illustrative):

```json
{"related_village_id":11,"relation_type":"nearby","notes":"Synthetic test data"}
```

Response includes village and related_village, each containing id, name_ar, name_en, as well as the stored relationship fields and timestamps. distance_km is optional; no distance is calculated or invented. PATCH allows only relation_type, distance_km and notes; endpoints are immutable. distance_km and notes accept null. Both directions are included in each village's neighbor list. There is one relationship per unordered village pair, irrespective of relation_type.

Geography response example (synthetic; missing optional village fields are omitted):

```json
{
  "id":10,"name_ar":"Fixture A","name_en":"Fixture A","governorate_id":3,
  "location_description":"Synthetic location description","elevation":0,"land_area":0,
  "administrative_area":{"id":3,"name_ar":"Fixture area","name_en":null,"area_type":"governorate","parent_id":null,"created_at":"2026-10-25T00:00:00.000Z","updated_at":"2026-10-25T00:00:00.000Z"},
  "names":[],"neighbors":[]
}
```

When available, geography also includes name_origin, local_administration, latitude and longitude. One nested Prisma findUnique loads the administrative area, names, outgoing and incoming relationships with both village identities. There are no per-neighbor queries. Prisma may execute several batched SQL queries to fulfill this nested read. Village decimals are JSON numbers; relationship distance_km follows Prisma Decimal JSON serialization (string or null). Optional village values retain the existing omission convention. Child records retain null values and timestamps.

### Validation and errors

New resource IDs must be positive PostgreSQL Int values (maximum 2147483647). New request bodies must be JSON objects with supported fields only. Empty PATCH, unknown fields, blank required strings and wrong types return 400. Text is trimmed. language and name_type are free nonempty strings because the actual schema has no enums. Suggested categories Historical, Former, Alternative, AlternativeSpelling and Transliteration remain a team taxonomy proposal.

Both villages must exist; self-relations return 400. Missing villages or scoped children return 404. Duplicate/reverse pairs and duplicate name tuples return 409. Missing source references return 400 before writing; a racing foreign-key violation returns safe 409. P2002 -> 409, P2003 -> 409, P2025 -> 404. Unexpected errors reach the shared handler, are logged server-side and produce a generic structured 500 without database details. Malformed JSON returns 400. Disabled/unrecognized application endpoints return structured 404.

```json
{"error":{"code":"VALIDATION_ERROR","message":"Body must be an object."}}
```

Village creation/update retain required Arabic name, positive governorate_id, optional nonblank text, latitude [-90,90] and longitude [-180,180]. elevation is an optional signed 32-bit integer (negative elevations are valid); land_area is optional nonnegative Decimal(10,2), maximum 99999999.99. Both are now accepted and mapped on POST/PATCH and all village reads. distance_km is Decimal(8,2), 0 through 999999.99. Inputs with more than two decimal places are rejected instead of silently rounded. These new numeric fields do not accept null on village writes, matching existing optional village input conventions. The shared team must agree measurement units for elevation/land_area before data entry; schema alone does not specify them.

Existing village-specific controllers retain their legacy message responses where applicable to preserve compatibility. The new geography endpoints and central database error handler use the structured error object above.

The positive signed Int32 bound now also applies to existing village GET/PATCH IDs and village write governorate_id values. Village POST rejects unknown body keys just as PATCH does, including a mistaken source_id: silently dropping such a field would suggest provenance was saved. JSON over Express's default 100 KB limit returns structured 413/PAYLOAD_TOO_LARGE rather than an unexpected 500.

Unicode and Arabic text are preserved after trimming surrounding whitespace. No script restriction, transliteration, diacritic stripping, Arabic-letter folding or Unicode normalization is imposed. Zero coordinates and negative elevation remain valid. Coordinates are stored at six decimal places by PostgreSQL; additional fractional digits are rounded by the database. Case-insensitive additional-name comparison uses the database collation, which is not a complete linguistic matching policy. Current village names are not unique in the shared schema: homonymous villages are not automatically merged or rejected. Duplicate identity reconciliation requires human review rather than a new blanket constraint.

Unknown village-list query keys retain their existing ignored behavior. Repeated supported keys that become arrays are rejected by scalar validation. Positive integer query values cannot have leading zeroes. Blank search is treated as no search. Name sorts retain an ascending ID tie breaker in both directions; PostgreSQL default null ordering applies to English names. A page beyond the last page returns an empty array while preserving actual total and totalPages.

## Provenance and data-quality policy

| Geographic data | Current evidence support | Limitation |
| --- | --- | --- |
| Additional/historical/alternative names | Optional VillageName.source_id -> Sources.id, validated and returned by CRUD/list/geography | One reference per record; may be null. Presence does not assert verification. Source objects are not expanded. |
| Current Arabic/English names and name origin | No source FK on Village | Cannot currently trace these assertions to a source through this module. |
| Area membership, description and local administration | No source FK on Village or AdministrativeArea | A valid administrative FK does not mean the classification is verified. |
| Latitude, longitude, elevation and land area | No source FK, observation date, unit/method or verification column | Validated shape/ranges do not establish geographic truth. |
| Relations, relation_type and distance_km | No source FK or measurement-method field on VillageRelation | Real-world relationship and distance accuracy are not independently verified. |
| Landmark/facility coordinates in the shared schema | Landmark and Facility have source_id | These features belong to other modules and are not managed by this API. |

Source stores title, optional publisher/source_url/publication_date/accessed_at/notes and timestamps. This module validates an existing Source ID; it does not create reference material, invent URLs or fetch/endorse source contents. Other shared models with source_id include population records, historical events, heritage items and agriculture; their endpoints were not changed.

Policy for data entry and review:

- **Unknown values:** omit unknown optional village attributes. Never use zero, an empty string, a guessed coordinate or a fabricated origin as an unknown-value placeholder. Zero is a real value. Nullable name source_id/notes and relation distance_km/notes can be cleared with null. Village PATCH cannot currently clear columns with null; that API extension needs an agreed contract.
- **Missing evidence:** leave source_id null/omitted and record uncertainty in an existing notes field when appropriate. Do not create a fictitious Source. Attributes without a source FK remain explicitly unprovenanced; notes are not a structured evidence relationship.
- **Conflicting claims:** do not silently replace one claim or duplicate a name solely to hold another source ID. Keep existing data until reviewed; collect competing references and rationale in the team's agreed review record. This module cannot store multiple evidence links or dated competing values for one attribute.
- **Corrections:** apply a scoped PATCH after review and preserve rationale/reference in available notes or the agreed team review record. Reviewer identity, prior values and complete audit history require shared users-auth/audit integration. No automatic audit entry or approval workflow is claimed.
- **Verification:** there is no verification-status column or API filter. A saved record, non-null source_id, FK, timestamp, seed or successful validation must not be described as independently verified. Labels need an agreed schema and reviewer ownership first.
- **Source removal:** ON DELETE SET NULL clears VillageName.source_id while preserving the name; integration tests verify this. No Source deletion endpoint is exposed here. Evidence retention/deactivation policy needs coordination with the source owner.

Richer provenance needs a team-reviewed claim/evidence association with attribute/value, Source links, observation/validity dates, units or distance method, verification status and authenticated reviewer identity. This is a proposal in the [focused ADR](adr/0001-village-geography-integrity-and-provenance.md), not a migration. No shared tables, FKs or migrations changed in this QA batch.

## Transactions, indexes and tradeoffs

| Operation | Boundary and reason |
| --- | --- |
| Name create/update | Transaction locks parent village with SELECT FOR UPDATE, re-reads the scoped updated name, checks tuple and writes. Serializes API duplicates without an unapproved migration. |
| Relationship create | Existence/pair checks provide useful messages; existing unordered-pair index handles races (P2002 -> 409). A pre-check alone is insufficient. |
| Relationship update/delete | Service verifies either endpoint matches the path village. Concurrent removal becomes P2025/404; villages are never deleted by a relation mutation. |
| Village list | Existing Prisma transaction reads page/count. Default Read Committed can observe different committed snapshots under concurrent writes. Snapshot consistency and keyset pagination remain future decisions. |
| Geography | One nested Prisma operation; potentially several batched SQL queries, without a per-neighbor request loop. |
| Seed | One transaction and advisory transaction lock serialize seed invocations. Identity conflict aborts all inserts. No reset, deletes or updates. |

Existing indexes, in addition to primary-key B-trees:

| Table | Indexes |
| --- | --- |
| Administrative_Areas | parent_id |
| Villages | administrative_area_id |
| Village_Names | village_id and source_id |
| Village_Relations | Unique ordered (village_id, related_village_id), related_village_id, expression unique unordered LEAST/GREATEST pair |

No new index was added. There is no dedicated substring/trigram search index or case-insensitive name-tuple unique index. Query-plan benchmarking and load tests were not performed; indexes alone do not establish production throughput. Unpaginated name/neighbor collections preserve the current contract; large-collection behavior needs review.

Foreign keys restrict deleting villages/areas with dependencies. Database checks enforce coordinate bounds, nonnegative area/distance and no-self relations. API validation improves feedback; database constraints remain the final authority for concurrent/external writers. Neither proves factual accuracy.

## OpenAPI and review evidence

The [OpenAPI 3.0.3 specification](api/villages-geography.openapi.yaml) covers all 15 module operations, request/query/path fields, exact response shapes, legacy/structured errors, nullable/omitted fields and conditional routes. Examples are synthetic. Import into Apidog as OpenAPI 3.0 and set the server port to PORT. A live Apidog import was not performed.

```powershell
npm.cmd run docs:validate
```

This checks YAML syntax/duplicate keys, OpenAPI schema/references, unique operation IDs and endpoint count with development-only tooling. No Swagger UI or runtime documentation dependency was added. The tooling requires Node >=22.19; review used Node 24.18.0. Structural validation does not itself prove every runtime example; HTTP tests separately exercise actual responses.

The [requirements checklist](villages-geography-requirements-checklist.md) maps features to files/tests, partial requirements and shared responsibilities. This module and its ADR do not claim project-wide authentication, external integrations, load testing or Docker deployment are complete.

The module now also has a [GitHub Actions CI foundation](villages-geography-ci.md) and an [isolated k6 read-testing harness](../tests/performance/README.md). Actual availability, estimated query-plan observations and unmeasured baseline fields are recorded in the [performance analysis](villages-geography-performance.md). Functional CI does not imply a completed load test or production deployment; authenticated write testing remains dependent on users-auth. No repository query, index or public API contract was changed for these foundations.

## Local execution and write restrictions

Configure DATABASE_URL locally in .env (never commit credentials). Install existing lockfile dependencies with npm ci. Generate the ignored Prisma client only if missing or stale:

```powershell
npx.cmd prisma generate --config prisma7.config.ts
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:typecheck
npm.cmd test
npm.cmd run test:integration
```

Run normally with npm run dev, or npm start after building. New name/relationship write routes are registered only when BOTH NODE_ENV=development and ENABLE_GEOGRAPHY_LOCAL_WRITES=true. The standalone server then binds to 127.0.0.1 and those writes require a loopback socket peer. No fake identity or authorization is provided. Never publish or reverse-proxy the development write mode. These routes remain unavailable in production, even with the flag. A team-provided auth/role middleware must replace this mechanism before production writes can be enabled. Existing village POST/PATCH behavior and ENABLE_VILLAGE_DELETE_TEST are preserved; their shared authorization remains a separate coordination item.

```powershell
$env:NODE_ENV='development'
$env:ENABLE_GEOGRAPHY_LOCAL_WRITES='true'
npm.cmd run dev
```

Exact read commands in a second PowerShell terminal (select an existing village without hardcoded IDs):

```powershell
$api='http://127.0.0.1:3000/api/v1'
Invoke-RestMethod "$api/governorates"
$list=Invoke-RestMethod "$api/villages?limit=1"
$villageId=$list.data[0].id
Invoke-RestMethod "$api/villages/$villageId/geography"
Invoke-RestMethod "$api/villages/$villageId/names"
Invoke-RestMethod "$api/villages/$villageId/neighbors"
```

Use the isolated automated suite for write testing, including complete HTTP CRUD, without inserting synthetic claims against pilot villages:

```powershell
npm.cmd run test:integration
```

The test runner creates a fresh qaryati_test_<random> database, applies the existing migration there, runs HTTP tests with synthetic villages/sources, and drops only that database in finally. It never resets or deletes records in DATABASE_URL. The connection role needs CREATEDB and ownership of its new database. TEST_ADMIN_DATABASE_URL optionally supplies a separate database-creation connection; do not commit it. TEST_DATABASE_URL is set internally to the newly created database. Direct execution of the integration test refuses databases without the runner's random test-name format. An interrupted process may leave its randomly named database for manual administrator cleanup. Tests cover original village CRUD reads/writes, filtering, validation, child CRUD, source checks, scope, reverse pairs, the actual unordered index, concurrent duplicate names, geography, governorates and repeated seed execution. Unit/HTTP tests use no database.

## Optional pilot seed

```powershell
npm.cmd run seed:pilot
```

Updated 2026-10-26: this command now defaults to a READ ONLY dry-run and requires an explicitly set PILOT_DATABASE_URL targeting only 127.0.0.1:5433/qaryati_db. It does not read .env or fall back to DATABASE_URL. The [PCBS-backed pilot dataset and operating instructions](villages-geography-pilot-dataset.md) supersede the original four-identity seed: 11 West Bank governorates, three selected localities each, 33 total. The actual dry-run found the original 2 governorates / 4 villages and proposes 9 / 29 additions; no application to that database was performed.

Only explicit `npm.cmd run seed:pilot -- --apply` enables writes. One transaction locks the two affected tables, rechecks ambiguous/duplicate/bilingual/area conflicts, inserts only missing identities and verifies the final selected set. Existing IDs and all field values are preserved. New optional geography values remain null; no historical names, neighbors, distances or source rows are invented. Isolated tests exercise the same transaction core, including concurrent repeat runs and rollback, without adding a CLI target-check bypass. See the pilot report for evidence URLs, classification/code metadata (kept outside the unchanged schema), tests, SQL and the exact deferred apply command.

## Decisions awaiting team approval

- Production authentication, roles and write authorization; existing village deletion policy.
- Controlled vocabulary and normalization for additional names and languages; database-wide name uniqueness for writers outside this API.
- Representation of towns/cities not registered in Villages.
- Meaning of nearby/relation_type, distance measurement (road vs straight line), evidence requirements and units of elevation/land_area.
- Whether governorate_id should be restricted to governorate-type administrative areas.
- Final cross-module response conventions and pagination policy for child collections.

Undirected pairs are already enforced by the existing migration and are no longer an unresolved storage decision.
