# Village & Geography: implemented API

> تحديث 2026-10-28: استُبدلت الهويات القديمة إكتابا15 وبيت عينون31 وبيت مقدوم32 برامين15 وترقوميا31 وصوريف32 قبل تكامل الفريق، بعد موافقة المستخدم وفحص المراجع والنسخ الاحتياطي. بقيت القرى33 والمحافظات11 والمعرفات1–33؛ المساحات والارتفاعات وأصول الأسماء33/33، والمصادر92 والأسماء الإضافية6 والجوار13. انظر [التعيين الحالي ونتيجة التطبيق](data/west-bank-pilot-replacements-20261028.md). الجداول وتقارير الأحداث الأقدم أدناه أدلة تاريخية لهوياتها الأصلية؛ لا تُنقل حقائقها إلى البدائل لمجرد تساويID.

Handoff documentation updated2026-10-29 after the final fixture/seed consistency fixes. The populated-data snapshot below supersedes earlier coverage counts. See [actual final checks](villages-geography-handoff-verification.md). No schema, migration or runtime API behavior changed in this batch.

This document describes the implementation, using Express 5, TypeScript, PostgreSQL 17 and Prisma 7. Routes call controllers, controllers call services, and services call repositories. Authentication remains owned by users-auth.

> Security and audit statements below record the pre-integration geography state. The current combined behavior supersedes them; see [ADR 0002](adr/0002-village-auth-audit-integration.md).

The module owns village identity, additional names, administrative-area retrieval and registered village-to-village relations. It does not own population, heritage, agriculture, source acquisition, user identity or audit workflows. `docs/architecture.md` remains the shared initial proposal (its database stack is still labeled planned); this document describes the implemented module without asserting completion of other modules.

Routes select operations and perform boundary validation; controllers translate HTTP calls and forward exceptions; services enforce business/reference/scope rules; repositories map DTOs and query Prisma. `server.ts` composes dependencies using `shared/prisma.ts`. No controller queries Prisma, and no new cross-module repository dependency was introduced.

## Completed pilot and data coverage

The selected West Bank pilot has **11 governorates and 33 registered localities**, three per governorate. It has **33 Arabic descriptions, 33 coordinate pairs, 33 local administrations, 33 name-origin texts (32 explanations and one unresolved-origin note), 33 elevations, 33 total-land areas in metric dunums, six additional names (five spelling/transliteration variants and one historical recorded name), 13 neighbor relations and 92 Source records**. IDs remain the actual primary keys **1–33 grouped by governorate**, with unchanged governorate IDs. Qalqilya is 4 Immatin, 5 Jit, 6 Kafr Qaddum. See the [current ID map](village-governorate-id-order.md), [reproducible mapping](../prisma/data/west-bank-village-id-order.json) and [latest naming application](data/west-bank-final-village-names-apply.md) and [preserved land-area evidence](data/west-bank-land-area-apply.md). The earlier [grouping verification](data/village-governorate-id-order.json) remains historical evidence of FK preservation and sequence restart to next ID 34.

The [pilot report](villages-geography-pilot-dataset.md), [living geographic evidence index](data/west-bank-geography-enrichment.md), [live enrichment manifest](../prisma/data/west-bank-geography-enrichment.json) and [description revision](locality-descriptions.md) document the applied content. Original event reports remain historical and retain their event-specific IDs; resolve evidence by PCBS code and current mapping, not an older numeric ID. API examples below remain explicitly synthetic.

| Capability | Actual populated data | Remaining unknowns or limits |
| --- | --- | --- |
| Names and governorate identity | 33 bilingual localities, correctly assigned across 11 governorates; PCBS 2017 classification documented | 23 Rural / ten Urban is statistical, not legal municipality status; this is a selected pilot, not all West Bank places |
| Location description and coordinates | 33 short Arabic descriptions and WGS84 decimal-degree latitude/longitude pairs | Points are approximate locality references: 30 OSM locality nodes and three GeoNames populated places, not surveyed centers, boundaries or polygons |
| Elevation and land area | 33 reported locality reference elevations (including approximate reports); 33 individual-locality total-land areas in metric dunums | No elevation or land-area NULLs after the separately approved pilot replacements. Latest approved areas: [Beit Furik and Jammain](data/west-bank-final-two-land-areas.md); earlier [numeric review](data/west-bank-numeric-completion.md) remains historical. Locality elevations are not sampled coordinate elevations. Areas have dated source coverage and unknown measurement years, not guaranteed current cadastral boundaries |
| Name origin and additional names | 32 published naming explanations including uncertain traditions; Artas 29 retains its academic Latin-root explanation; five sourced spelling/transliteration variants | Qalqas33 has the approved recorded-name note with unresolved derivation; خربة قلقس is a separately sourced historical recorded name. Naming interpretations are not historical proof; original reviews are retained |
| Local administration | 33 short official authority names, matched by locality code in the 2025 directory | Text is not a separate municipality FK. Kafa belongs to Tulkarm; Ramin has its village council; Tarqumiya and Surif have municipalities; Qalqas belongs to Hebron |
| Nearby localities | 13 source-backed land/border-neighbor relationships among 20 registered localities | Rummana–Zububa and Ramin–Kafr al Labad included; all13 distances calculated between locality reference points; not a complete nearby-city list or a nearest-distance search; endpoints must already be registered |
| Evidence | 92 bibliographic Source records plus documented field/relation evidence; six additional-name Source FKs | Most scalar geography and relations have no direct Source FK or verification-status column; area coverage and reference periods remain in the documented manifest |

Software support, populated content and shared integration readiness are separate assessments. Unknown optional data stays NULL; it is not a reason to fabricate etymologies, distances, historical names or administrative links. Authenticated production writes and audit attribution remain dependent on Aya's module.

**Pilot distance contract (2026-10-28):** Approximate Haversine straight-line great-circle distance in kilometers between stored WGS84 locality reference points, rounded to two decimals. Not driving distance, terrain distance or border distance. The pilot uses a spherical radius of6371km; decimal precision does not imply surveyed accuracy. The API does not calculate this automatically. See [calculations and backup](data/village-relation-distances-20261028.md) and the [completed boundary-evidence review](data/village-relation-boundary-verification-20261029.md). All13 relations are supported as published land/locality adjacency, including1 and10; this does not certify present-day cadastral boundaries. Ordinary enrichment seeds set distance only on insertion and preserve existing relationship fields.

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

Response includes village and related_village, each containing id, name_ar, name_en, as well as the stored relationship fields and timestamps. distance_km is optional; the API does not calculate it automatically. The13 pilot distances were calculated offline with Haversine from stored reference points. PATCH allows only relation_type, distance_km and notes; endpoints are immutable. distance_km and notes accept null. Both directions are included in each village's neighbor list. There is one relationship per unordered village pair, irrespective of relation_type.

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

Village creation/update retain required Arabic name, positive governorate_id, optional nonblank text, latitude [-90,90] and longitude [-180,180]. elevation is an optional signed 32-bit integer (negative elevations are valid); land_area is optional nonnegative Decimal(10,2), maximum 99999999.99. Both are mapped on POST/PATCH and all village reads. distance_km is Decimal(8,2), 0 through 999999.99. Inputs with more than two decimal places are rejected instead of silently rounded. Numeric village fields do not accept null on writes, matching existing conventions; unknown values remain omitted on reads.

**Land-area contract, approved 2026-10-27:** total single-locality geographical land in **metric dunums**, 1 dunum = 1000 m². The source-defined coverage and reference period must be documented. Includes all land-use classes, not built-up-only area, a structural plan, agricultural holdings alone, combined localities or a municipal service extent. This is not a cadastral certificate or a claim of uniform/current surveyed boundaries. Unknown measurement years remain null in evidence, distinct from publication/GIS/table reference years. Decimal storage resolution 0.01 dunum = 10 m² does not establish survey accuracy. No numeric conversion occurs in the API and no schema/migration change was needed. See the [33-locality scope review](data/west-bank-land-area-research.md); incompatible or unresolved figures remain NULL.

Existing village-specific controllers retain their legacy message responses where applicable to preserve compatibility. The new geography endpoints and central database error handler use the structured error object above.

The positive signed Int32 bound now also applies to existing village GET/PATCH IDs and village write governorate_id values. Village POST rejects unknown body keys just as PATCH does, including a mistaken source_id: silently dropping such a field would suggest provenance was saved. JSON over Express's default 100 KB limit returns structured 413/PAYLOAD_TOO_LARGE rather than an unexpected 500.

Unicode and Arabic text are preserved after trimming surrounding whitespace. No script restriction, transliteration, diacritic stripping, Arabic-letter folding or Unicode normalization is imposed. Zero coordinates and negative elevation remain valid. Coordinates are stored at six decimal places by PostgreSQL; additional fractional digits are rounded by the database. Case-insensitive additional-name comparison uses the database collation, which is not a complete linguistic matching policy. Current village names are not unique in the shared schema: homonymous villages are not automatically merged or rejected. Duplicate identity reconciliation requires human review rather than a new blanket constraint.

Unknown village-list query keys retain their existing ignored behavior. Repeated supported keys that become arrays are rejected by scalar validation. Positive integer query values cannot have leading zeroes. Blank search is treated as no search. Name sorts retain an ascending ID tie breaker in both directions; PostgreSQL default null ordering applies to English names. A page beyond the last page returns an empty array while preserving actual total and totalPages.

## Provenance and data-quality policy

| Geographic data | Current evidence support | Limitation |
| --- | --- | --- |
| Additional/historical/alternative names | Optional VillageName.source_id -> Sources.id, validated and returned by CRUD/list/geography | One reference per record; may be null. Presence does not assert verification. Source objects are not expanded. |
| Current Arabic/English names and name origin | PCBS identity evidence;32 published origin explanations with field-level citations in the manifest/research archive; Artas academic references retained; no source FK on Village | Qalqas33 has the approved recorded-name note with unresolved derivation; B/C represent uncertain/competing accounts, not established facts. Five variants are not historical names; Qalqas has one distinct historical recorded name with its own citation. |
| Area membership, description and local administration | PCBS membership, institutional location evidence and CEC 2025 authority mappings documented per locality | Administrative FK alone is not provenance; scalar administration text has no source FK or municipality relation. |
| Latitude, longitude, elevation and land area | 33 point matches, 33 reported locality elevations and 33 metric-dunum totals have source locators and limitations | No direct source FK/status/unit column; points are approximate, elevations are locality reports and land scopes/years are explicit in the manifest. No pilot land-area NULLs remain; retired unresolved values remain archived. |
| Relations, relation_type and distance_km | All 13 pilot relations retain source URLs, locators and attribution in the seed manifest and research documentation; stored notes contain short Arabic summaries | No direct source FK or measurement-method field; adjacency is source-reported and all13 pilot distances are calculated point-to-point, not border or driving distances. |
| Landmark/facility coordinates in the shared schema | Landmark and Facility have source_id | These features belong to other modules and are not managed by this API. |

Source stores title, optional publisher/source_url/publication_date/accessed_at/notes and timestamps. Runtime name APIs validate existing Source IDs and expose no Source CRUD. Numeric completion previously brought the count to80. The previous [two-area application](data/west-bank-final-two-land-areas.md) preserved all80 preceding Source rows exactly and added three references, totaling83. The approved2026-10-28 replacement preserved those83 rows and inserted nine references, totaling92. Six additional-name records reference real Sources: five variants and Qalqas historical recorded name. The [source audit](data/sources-audit-20261028.md) subsequently cleaned91 source presentations and retained source58 pending URL verification. A later [notes-only update](data/source-short-notes-20261028.md) shortened all92 notes to4–6 Arabic words while source58 was still unverified. The [subsequent Source58 review](data/source58-verification-20261028.md) read the same publisher article1056 through its www route and corrected that source's title, URL and note. This verifies published content via an indexed browser page, not live HTTP availability or historical certainty; the Roman-leader account remains attributed separately to existing ARIJ source21. Full original notes, source metadata and retired PCBS identities are preserved in the audit archives and the seed's researchNotes/citations, separately from concise display notes. Existing source metadata is never silently rewritten by the seed, and audited notes do not receive regenerated research appendices. Earlier naming citation append operations remain documented in their original event reports. Only explicit complete publication dates are stored; accessed_at is preserved. Other shared models with source_id include population records, historical events, heritage items, agriculture, landmarks and facilities; their endpoints were not changed.

Policy for data entry and review:

- **Unknown values:** omit unknown optional village attributes. Never use zero, an empty string, a guessed coordinate or a fabricated origin as an unknown-value placeholder. Zero is a real value. Nullable name source_id/notes and relation distance_km/notes can be cleared with null. Village PATCH cannot currently clear columns with null; that API extension needs an agreed contract.
- **Missing evidence:** preserve NULL for unverified optional facts, including origins with no published explanation. The approved naming policy admits documented traditions/hypotheses with explicit uncertainty, not invented etymologies; see [decision and evidence](data/west-bank-name-origin-apply.md). Do not create a fictitious Source. Where a scalar/relation has no source FK, retain source URLs, field locators, units/method and uncertainty in the documented dataset/evidence index; distinguish this documented provenance from a structured database association. Absence of a source FK does not erase the pilot's documented evidence, and notes alone are not a structured association.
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

The test runner creates a fresh qaryati_test_<random> database for each of eight suites, applies the existing migration there, and drops only its owned database in finally. Supply TEST_ADMIN_DATABASE_URL explicitly for a dedicated isolated PostgreSQL test service; the runner never falls back to DATABASE_URL. The test role needs CREATEDB and ownership of its disposable databases. TEST_DATABASE_URL and the child process DATABASE_URL are set internally to each newly created database; direct fixture execution rejects other database names. Do not commit connection credentials. An interrupted process may leave its randomly named database for ownership-checked cleanup.

Coverage includes village/name/neighbor APIs, source references, Arabic search/filtering/pagination, conflict and concurrency behavior, safe pilot/enrichment seeding, approved descriptions, the actual grouped ID mapping, full-row preservation and rollback of ID/sequence changes. The recorded completed implementation run passed 48 unit/HTTP, 38 isolated integration and seven foundation tests; see [the dated verification](data/village-governorate-id-order.json). These are not invented test results for this documentation update. Unit/HTTP tests use no database.

For this 2026-10-27 documentation update, typecheck, test:typecheck, 48 unit/HTTP tests, OpenAPI validation, seven performance foundation tests and git diff --check passed. Documentation links and reported counts/current mappings were checked against existing evidence files. Build, integration tests and k6 were not rerun, and no database was accessed. See the [current handoff verification](villages-geography-requirements-checklist.md#handoff-verification-2026-10-27), which distinguishes these checks from the earlier successful build/integration run.

## Optional pilot seed

```powershell
npm.cmd run seed:pilot
```

This command defaults to a READ ONLY dry-run and requires an explicitly set PILOT_DATABASE_URL targeting only 127.0.0.1:5433/qaryati_db. It does not read .env or fall back to DATABASE_URL. The [PCBS-backed pilot](villages-geography-pilot-dataset.md) has already been applied: 11 governorates and 33 selected localities. The original 2/4 dry-run is historical; additions are no longer pending. Running a preview is not a request to repeat the approved application or ID-reordering operations.

Only explicit `npm.cmd run seed:pilot -- --apply` enables writes. One transaction locks the two affected tables, rechecks ambiguous/duplicate/bilingual/area conflicts, inserts only missing identities and verifies the final selected set. Existing IDs and all field values are preserved. New identities receive the reviewed Arabic description by PCBS code; other optional geography fields remain NULL until supported enrichment. On an empty database with initial sequences, governorates and localities are created in the approved order. Existing databases are never renumbered by this seed, and consumed sequence values are not reset to force a mapping.

The separate `seed:geography` command defaults to READ ONLY and requires explicit ENRICHMENT_DATABASE_URL with the same local-only target guard. The approved enrichment is applied; the latest preview proposes zero changes. Apply locks Villages, Administrative_Areas, Sources, Village_Names and Village_Relations in one transaction, rechecks conflicts, inserts only missing facts and verifies idempotency before commit. Existing non-null values and timestamps survive; conflicting scalar facts except preserved legacy descriptions block the batch. Names reuse real sources and reject primary-name duplicates, classification/source conflicts and duplicate variants; neighbor pairs are compared in both directions. All33 land-area facts, elevations and origin texts include the approved Ramin15/Tarqumiya31/Surif32 replacements; their retired identities remain archived. See [replacement application](data/west-bank-pilot-replacements-20261028.md).

On empty installations, pilot seeding reproduces the stored English spellings Huwara and governorate Qalqilya, while retaining PCBS Huwwara/Qalqiliya as evidence and accepted aliases. Existing names are never rewritten. Additional-name IDs are generated from insertion history, so live IDs5/6 need not identify the same child rows on a fresh database. Compare additional names by parent village, spelling, language/type and source identity. Fresh initialization and repeated seeds preserve all six identities and FK links; ordinary seeds never renumber child records.

The replacement fixture replays the separately documented Source58 title/URL/notes correction on a deep copy of its old bibliography. Its historical original URL remains in the immutable retired-identity and Source58 review archives. Production source URL matching is unchanged: no blanket equivalence of www and non-www hosts is assumed. The full integration suite verifies92 sources after fresh initialization and after the replacement fixture, plus idempotency, concurrent attempts, READ ONLY previews and complete rollback on late failures.

## Integration handoff boundaries

The [current handoff](villages-geography-integration-handoff.md) agrees on governorate-only semantics, units, current identities and the completed neighbor review. Its note that writes still accept other existing area types describes an unresolved enforcement gap, not an alternative supported meaning. Municipality relationships still require a team design; no shared schema changed.

- **Aya and Samah:** integrate real authentication/active-user checks, per-operation permissions, trusted actor context and durable audit behavior for village, name and neighbor mutations. Village POST/PATCH remain unprotected; development gates are not auth. Verify 401/403, authorized success and mutation/audit rollback before reachable shared or production exposure.
- **Alaa:** consume current Village.id and the agreed reads for population/history/heritage/landmarks; verify missing references and FK-restricted deletion. Those feature implementations remain outside this module.
- **Zakia:** consume current IDs and approximate WGS84 reference points for maps/geolocation and agriculture/facility links; own provider credentials, quotas, timeouts, error handling and validation. No external result may silently overwrite documented facts.
- **Team:** decide municipality/local-council representation separately from governorate_id, ownership/lifecycle of Sources, richer provenance if needed and integrated API/security tests. Carry forward the documented WGS84/meter/metric-dunum/Haversine contracts; map future providers explicitly. Existing fields or stored Source rows do not establish these integrations are complete.

## Decisions awaiting team approval

- Production authentication, roles and write authorization; existing village deletion policy.
- Controlled vocabulary and normalization for additional names and languages; database-wide name uniqueness for writers outside this API.
- Representation of towns/cities not registered in Villages.
- Broader relation_type vocabulary and richer evidence modeling. Pilot neighbor means source-reported land/locality adjacency and its distance is Haversine straight-line km. Future road-distance/provider fields require a separate explicit contract. land_area uses total single-locality metric dunums with source scope; no pilot numeric NULLs remain.
- Municipality/local-council relationship design; governorate_id must remain the governorate. Implementing the missing area_type enforcement is a separately scoped code task, not a decision to overload the existing field.
- Final cross-module response conventions and pagination policy for child collections.

Undirected pairs are already enforced by the existing migration and are no longer an unresolved storage decision.
