# Village & Geography: implemented API

This document describes the implementation, using Express 5, TypeScript, PostgreSQL 17 and Prisma 7. Routes call controllers, controllers call services, and services call repositories. Authentication remains owned by users-auth.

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

The optional script uses the configured local DATABASE_URL. It never runs at app startup or as part of unit tests. It serializes concurrent seed invocations with an advisory transaction lock, finds governorates by Arabic or English name and governorate type, and finds villages by Arabic or English name before inserting. All changes are transactional. Existing records are never updated or deleted. A village found under a different area aborts the transaction for manual review. No primary-key constants, coordinates, historical names, distances or sources are seeded. It ensures only these identities and their governorates: Beit Furik, Jamma'in, Huwara (Nablus); Immatin (Qalqilya). Integration tests run this script twice exclusively in the disposable database. The current development database is not seeded automatically.

## Decisions awaiting team approval

- Production authentication, roles and write authorization; existing village deletion policy.
- Controlled vocabulary and normalization for additional names and languages; database-wide name uniqueness for writers outside this API.
- Representation of towns/cities not registered in Villages.
- Meaning of nearby/relation_type, distance measurement (road vs straight line), evidence requirements and units of elevation/land_area.
- Whether governorate_id should be restricted to governorate-type administrative areas.
- Final cross-module response conventions and pagination policy for child collections.

Undirected pairs are already enforced by the existing migration and are no longer an unresolved storage decision.
