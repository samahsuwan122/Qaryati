# Village & Geography: implemented API

Handoff documentation updated 2026-10-27 after the backed-up, approved missing-information enrichment. The populated-data snapshot below supersedes earlier coverage counts. No schema, migration or runtime API behavior changed in this batch.

This document describes the implementation, using Express 5, TypeScript, PostgreSQL 17 and Prisma 7. Routes call controllers, controllers call services, and services call repositories. Authentication remains owned by users-auth.

The module owns village identity, additional names, administrative-area retrieval and registered village-to-village relations. It does not own population, heritage, agriculture, source acquisition, user identity or audit workflows. `docs/architecture.md` remains the shared initial proposal (its database stack is still labeled planned); this document describes the implemented module without asserting completion of other modules.

Routes select operations and perform boundary validation; controllers translate HTTP calls and forward exceptions; services enforce business/reference/scope rules; repositories map DTOs and query Prisma. `server.ts` composes dependencies using `shared/prisma.ts`. No controller queries Prisma, and no new cross-module repository dependency was introduced.

## Completed pilot and data coverage

The selected West Bank pilot has **11 governorates and 33 registered localities**, three per governorate. It has **33 Arabic descriptions, 33 coordinate pairs, 33 local administrations, one name origin, 30 elevations, four additional names, 12 neighbor relations and 41 Source records**. IDs remain the actual primary keys **1–33 grouped by governorate**, with unchanged governorate IDs. Qalqilya is 4 Immatin, 5 Jit, 6 Kafr Qaddum. See the [current ID map](village-governorate-id-order.md), [reproducible mapping](../prisma/data/west-bank-village-id-order.json) and [latest apply verification](data/west-bank-missing-geography-apply.json). The earlier [grouping verification](data/village-governorate-id-order.json) remains historical evidence of FK preservation and sequence restart to next ID 34.

The [pilot report](villages-geography-pilot-dataset.md), [living geographic evidence index](data/west-bank-geography-enrichment.md), [live enrichment manifest](../prisma/data/west-bank-geography-enrichment.json) and [description revision](locality-descriptions.md) document the applied content. Original event reports remain historical and retain their event-specific IDs; resolve evidence by PCBS code and current mapping, not an older numeric ID. API examples below remain explicitly synthetic.

| Capability | Actual populated data | Remaining unknowns or limits |
| --- | --- | --- |
| Names and governorate identity | 33 bilingual localities, correctly assigned across 11 governorates; PCBS 2017 classification documented | 25 Rural / eight Urban is statistical, not legal municipality status; this is a selected pilot, not all West Bank places |
| Location description and coordinates | 33 short Arabic descriptions and WGS84 decimal-degree latitude/longitude pairs | Points are approximate locality references: 30 OSM locality nodes and three GeoNames populated places, not surveyed centers, boundaries or polygons |
| Elevation and land area | 30 source-reported locality elevations in meters relative to sea level | IDs 4, 7, 27 and all land_area values remain NULL; locality elevations are not sampled coordinate elevations. Preserve Beit Furik 520m and Qalqas 850m despite conflicting reports. Area unit/scope needs agreement |
| Name origin and additional names | Artas 29 has an academic Latin-root explanation; four sourced spelling/transliteration variants | Other 32 origins remain NULL; no historical-name claim. Original rejected narratives remain historical evidence |
| Local administration | 33 short official authority names, matched by locality code in the 2025 directory | Text is not a separate municipality FK. Kafa belongs to Tulkarm, Beit Einun to Sa'ir, Beit Maqdum to El Kum Al Muwarraq, Qalqas to Hebron |
| Nearby localities | 12 source-backed land/border-neighbor relationships among 18 registered localities | Rummana–Zububa added; all distances NULL; not a complete nearby-city list or a nearest-distance search; endpoints must already be registered |
| Evidence | 41 bibliographic Source records plus documented field/relation evidence; four variant-name Source FKs | Most scalar geography and relations have no direct Source FK or verification-status column; documented provenance does not imply such columns exist |

Software support, populated content and shared integration readiness are separate assessments. Unknown optional data stays NULL; it is not a reason to fabricate etymologies, distances, historical names or administrative links. Authenticated production writes and audit attribution remain dependent on Aya's module.

## Database mappings

| Prisma model | PostgreSQL table | API mapping |
| --- | --- | --- |
| Village | Villages | governorate_id -> administrative_area_id; location_description -> description |
| AdministrativeArea | Administrative_Areas | Existing hierarchical area model; no Governorates table |
| VillageName | Village_Names | village_id, name, language, name_type, source_id, notes |
| VillageRelation | Village_Relations | village_id, related_village_id, relation_type, distance_km, notes |
| Source | Sources | Existing reference records; names never create sources |

**Agreed field meaning:** governorate_id represents the governorate. Do not supply municipality IDs or reinterpret the field as a generic administrative-area selector. GET governorates selects area_type = governorate, case insensitive, and excludes other area types. All 33 pilot assignments use governorates.

**Current enforcement limit:** village writes map governorate_id directly to administrative_area_id and still accept an existing non-governorate area; they do not yet enforce area_type=governorate. This documentation records the contract without claiming a validator fix. AdministrativeArea.parent_id can represent a hierarchy, but the geography read loads only the directly linked area and does not derive a governorate through a municipality. Changing the link to a municipality would therefore break the intended field meaning and filter behavior. A separate municipality/local-council relationship requires team-level design and approval; local_administration is optional text, not that relationship. No shared schema/migration change is authorized here.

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

Both relationship endpoints reference registered Village records. A registered urban locality can participate, but the schema/API does not distinguish a city from a rural locality through a dedicated locality-type field. Cities outside the registered set cannot be linked; their representation requires an agreed model/data decision, not an invented record or a free-text replacement for a foreign key.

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
| Current Arabic/English names and name origin | PCBS identity evidence and two academic Artas-origin references; no source FK on Village | Other 32 origins remain NULL; four variants are not historical names. |
| Area membership, description and local administration | PCBS membership, institutional location evidence and CEC 2025 authority mappings documented per locality | Administrative FK alone is not provenance; scalar administration text has no source FK or municipality relation. |
| Latitude, longitude, elevation and land area | All 33 point matches and 30 altitude values have source locators, methods and limitations | No direct source FK/status/unit column; points are approximate, elevations are historical locality reports, all land_area remains NULL. |
| Relations, relation_type and distance_km | All 12 pilot relations have source URLs/locators and attribution in stored notes | No direct source FK or measurement-method field; adjacency is source-reported and all distances remain NULL. |
| Landmark/facility coordinates in the shared schema | Landmark and Facility have source_id | These features belong to other modules and are not managed by this API. |

Source stores title, optional publisher/source_url/publication_date/accessed_at/notes and timestamps. Runtime name APIs validate existing Source IDs and expose no Source CRUD. The enrichment seed reused all 34 earlier bibliography records unchanged and added seven documented sources, totaling 41. Four variant names reference real matched Source IDs. No publication dates or provenance FKs are invented. Other shared models with source_id include population records, historical events, heritage items and agriculture; their endpoints were not changed.

Policy for data entry and review:

- **Unknown values:** omit unknown optional village attributes. Never use zero, an empty string, a guessed coordinate or a fabricated origin as an unknown-value placeholder. Zero is a real value. Nullable name source_id/notes and relation distance_km/notes can be cleared with null. Village PATCH cannot currently clear columns with null; that API extension needs an agreed contract.
- **Missing evidence:** preserve NULL for unverified optional facts, including name_origin. Do not create a fictitious Source. Where a scalar/relation has no source FK, retain source URLs, field locators, units/method and uncertainty in the documented dataset/evidence index; distinguish this documented provenance from a structured database association. Absence of a source FK does not erase the pilot's documented evidence, and notes alone are not a structured association.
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
| Pilot seed | One transaction and SHARE ROW EXCLUSIVE table locks on Administrative_Areas and Villages serialize inserts. Rechecked identity conflicts abort the transaction. No reset, deletion, renumbering or update of existing rows. |
| Geography enrichment seed | One transaction locks its affected tables, checks identities/conflicts and fills approved missing values while preserving existing non-null values and timestamps; reuses bibliography and existing unordered relations. |

Existing indexes, in addition to primary-key B-trees:

| Table | Indexes |
| --- | --- |
| Administrative_Areas | parent_id |
| Villages | administrative_area_id |
| Village_Names | village_id and source_id |
| Village_Relations | Unique ordered (village_id, related_village_id), related_village_id, expression unique unordered LEAST/GREATEST pair |

No new index was added. There is no dedicated substring/trigram search index or case-insensitive name-tuple unique index. The [performance investigation](villages-geography-performance.md) records the original k6 baseline, three equivalent 2-VU/30-second repeats and actual captured Prisma SQL / EXPLAIN ANALYZE. No capacity-limiting bottleneck or justified optimization was demonstrated under that bounded synthetic workload; there is no before/after improvement claim. These measurements are not a benchmark of the 33-locality development database or proof of production throughput. Unpaginated name/neighbor collections preserve the current contract; large-collection behavior needs review.

Foreign keys restrict deleting villages/areas with dependencies. Database checks enforce coordinate bounds, nonnegative area/distance and no-self relations. API validation improves feedback; database constraints remain the final authority for concurrent/external writers. Neither proves factual accuracy.

## OpenAPI and review evidence

The [OpenAPI 3.0.3 specification](api/villages-geography.openapi.yaml) covers all 15 module operations, request/query/path fields, exact response shapes, legacy/structured errors, nullable/omitted fields and conditional routes. Examples are synthetic. Import into Apidog as OpenAPI 3.0 and set the server port to PORT. A live Apidog import was not performed.

```powershell
npm.cmd run docs:validate
```

This checks YAML syntax/duplicate keys, OpenAPI schema/references, unique operation IDs and endpoint count with development-only tooling. No Swagger UI or runtime documentation dependency was added. The tooling requires Node >=22.19; review used Node 24.18.0. Structural validation does not itself prove every runtime example; HTTP tests separately exercise actual responses.

The [requirements checklist](villages-geography-requirements-checklist.md) maps features to files/tests, partial requirements and shared responsibilities. This module and its ADR do not claim project-wide authentication, external integrations, load testing or Docker deployment are complete.

The module also has a [GitHub Actions CI foundation](villages-geography-ci.md) and an [isolated k6 read-testing harness](../tests/performance/README.md), with completed bounded read measurements in the [performance analysis](villages-geography-performance.md). Authenticated write-load testing remains unexecuted and depends on Aya's real authentication, permissions and audit integration. Functional CI and read benchmarks do not establish a completed production deployment or project-wide acceptance. No benchmark was rerun for this documentation update.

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

The test runner creates a fresh qaryati_test_<random> database for each of five suites, applies the existing migration there, and drops only its owned database in finally. Supply TEST_ADMIN_DATABASE_URL explicitly for an isolated test PostgreSQL service before integration runs; the runner otherwise falls back to DATABASE_URL, so do not leave the test connection implicit. It never resets the development database. The test role needs CREATEDB and ownership of its disposable databases. TEST_DATABASE_URL is set internally to each newly created database; direct fixture execution rejects other database names. Do not commit connection credentials. An interrupted process may leave its randomly named database for ownership-checked cleanup.

Coverage includes village/name/neighbor APIs, source references, Arabic search/filtering/pagination, conflict and concurrency behavior, safe pilot/enrichment seeding, approved descriptions, the actual grouped ID mapping, full-row preservation and rollback of ID/sequence changes. The recorded completed implementation run passed 48 unit/HTTP, 38 isolated integration and seven foundation tests; see [the dated verification](data/village-governorate-id-order.json). These are not invented test results for this documentation update. Unit/HTTP tests use no database.

For this 2026-10-27 documentation update, typecheck, test:typecheck, 48 unit/HTTP tests, OpenAPI validation, seven performance foundation tests and git diff --check passed. Documentation links and reported counts/current mappings were checked against existing evidence files. Build, integration tests and k6 were not rerun, and no database was accessed. See the [current handoff verification](villages-geography-requirements-checklist.md#handoff-verification-2026-10-27), which distinguishes these checks from the earlier successful build/integration run.

## Optional pilot seed

```powershell
npm.cmd run seed:pilot
```

This command defaults to a READ ONLY dry-run and requires an explicitly set PILOT_DATABASE_URL targeting only 127.0.0.1:5433/qaryati_db. It does not read .env or fall back to DATABASE_URL. The [PCBS-backed pilot](villages-geography-pilot-dataset.md) has already been applied: 11 governorates and 33 selected localities. The original 2/4 dry-run is historical; additions are no longer pending. Running a preview is not a request to repeat the approved application or ID-reordering operations.

Only explicit `npm.cmd run seed:pilot -- --apply` enables writes. One transaction locks the two affected tables, rechecks ambiguous/duplicate/bilingual/area conflicts, inserts only missing identities and verifies the final selected set. Existing IDs and all field values are preserved. New identities receive the reviewed Arabic description by PCBS code; other optional geography fields remain NULL until supported enrichment. On an empty database with initial sequences, governorates and localities are created in the approved order. Existing databases are never renumbered by this seed, and consumed sequence values are not reset to force a mapping.

The separate `seed:geography` command defaults to READ ONLY and requires explicit ENRICHMENT_DATABASE_URL with the same local-only target guard. The approved missing-information batch is applied; the latest preview proposes zero changes. Apply locks Villages, Administrative_Areas, Sources, Village_Names and Village_Relations in one transaction, rechecks conflicts, inserts only missing facts and verifies idempotency before commit. Existing non-null values and timestamps survive; conflicting scalar facts except preserved legacy descriptions block the batch. Names reuse real sources and reject primary-name duplicates, classification/source conflicts and duplicate variants; neighbor pairs are compared in both directions. Identity seeding on an empty database reproduces the reviewed stored English spelling Huwara; PCBS Huwwara remains the sourced variant. It never rewrites existing names. The integration tests verify fresh pilot plus enrichment, concurrent attempts, READ ONLY previews and complete row rollback on late failures. Field evidence and historical review reports remain documented; land_area is never seeded. The [latest application report](data/west-bank-missing-geography-apply.md) recommends metric dunums with a separately agreed, dated locality total-land scope, without adopting an API unit change.

## Integration handoff boundaries

The [existing handoff](villages-geography-integration-handoff.md) remains the operation-by-operation contract for ownership, FK/delete behavior and auth/audit acceptance. Its earlier suggestion that governorate-only semantics were undecided is superseded by the explicit governorate meaning above. Its note that validation still accepts other existing area types describes an unresolved enforcement gap, not an alternative supported meaning. No change to that older document, code or shared schema is included here.

- **Aya and Samah:** integrate real authentication/active-user checks, per-operation permissions, trusted actor context and durable audit behavior for village, name and neighbor mutations. Village POST/PATCH remain unprotected; development gates are not auth. Verify 401/403, authorized success and mutation/audit rollback before reachable shared or production exposure.
- **Alaa:** consume current Village.id and the agreed reads for population/history/heritage/landmarks; verify missing references and FK-restricted deletion. Those feature implementations remain outside this module.
- **Zakia:** consume current IDs and approximate WGS84 reference points for maps/geolocation and agriculture/facility links; own provider credentials, quotas, timeouts, error handling and validation. No external result may silently overwrite documented facts.
- **Team:** decide municipality/local-council representation separately from governorate_id, ownership/lifecycle of Sources, richer provenance if needed, units/distance methods and integrated API/security tests. Existing field support or stored Source rows do not establish these integrations are complete.

## Decisions awaiting team approval

- Production authentication, roles and write authorization; existing village deletion policy.
- Controlled vocabulary and normalization for additional names and languages; database-wide name uniqueness for writers outside this API.
- Representation of towns/cities not registered in Villages.
- Meaning of nearby/relation_type, distance measurement (road vs straight line), evidence requirements and units of elevation/land_area.
- Municipality/local-council relationship design; governorate_id must remain the governorate. Implementing the missing area_type enforcement is a separately scoped code task, not a decision to overload the existing field.
- Final cross-module response conventions and pagination policy for child collections.

Undirected pairs are already enforced by the existing migration and are no longer an unresolved storage decision.
