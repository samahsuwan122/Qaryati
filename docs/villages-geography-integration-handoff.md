# Village & Geography integration handoff

> تحديث 2026-10-28: استُبدلت الهويات القديمة إكتابا15 وبيت عينون31 وبيت مقدوم32 برامين15 وترقوميا31 وصوريف32 قبل تكامل الفريق، بعد موافقة المستخدم وفحص المراجع والنسخ الاحتياطي. بقيت القرى33 والمحافظات11 والمعرفات1–33؛ المساحات والارتفاعات وأصول الأسماء33/33، والمصادر92 والأسماء الإضافية6 والجوار13. انظر [التعيين الحالي ونتيجة التطبيق](data/west-bank-pilot-replacements-20261028.md). الجداول وتقارير الأحداث الأقدم أدناه أدلة تاريخية لهوياتها الأصلية؛ لا تُنقل حقائقها إلى البدائل لمجرد تساويID.

Owner: Samah. Updated 2026-10-29 on `feature/villages-geography`. Companion: [dated final review and evidence matrix](villages-geography-final-review.md), [OpenAPI](api/villages-geography.openapi.yaml), [design](villages-geography-design.md), [checklist](villages-geography-requirements-checklist.md).

> Historical pre-integration handoff. The combined branch behavior and current auth/audit policy are recorded in [ADR 0002](adr/0002-village-auth-audit-integration.md); pending work assignments below describe the earlier standalone module state.

This is an integration contract and work allocation, not a claim that the other owners' modules are implemented. The branch is functionally checked for a controlled integration review. **Unprotected village POST/PATCH blocks production or any reachable shared deployment until Aya's real access control is integrated.** No automatic commit, push, merge or production action is included.

## API contract available to consumers

All paths below start with `/api/v1`. Public read behavior currently requires no authentication.

| Operation | Response / purpose |
| --- | --- |
| GET `/villages` | `{data, pagination:{page,limit,total,totalPages}}`; current Arabic/English substring search, governorate_id filter, id/name_ar/name_en sort, asc/desc, page/limit |
| GET `/villages/{id}` | Village identity and available scalar geography; 404 if valid ID absent |
| GET `/villages/{id}/geography` | Village fields plus administrative_area, names and both directions of neighbors including endpoint identities |
| GET `/governorates` | AdministrativeArea rows with case-insensitive area_type=governorate, Arabic-name/ID ordered |
| GET `/villages/{villageId}/names` | Additional names, source_id and notes; empty array when parent exists without names |
| GET `/villages/{villageId}/neighbors` | Relations in either stored direction, ID ordered, endpoint identities; empty array when parent exists without edges |
| POST `/villages`; PATCH `/villages/{id}` | Existing create/update contract, currently unprotected; must be secured before exposure |
| DELETE `/villages/{id}` | Non-production opt-in test route; existing FK-protected deletion, not a production deletion policy |
| POST `/villages/{villageId}/names`; PATCH/DELETE `.../names/{nameId}` | Development opt-in, loopback-only name mutations; authorization/audit still pending |
| POST `/villages/{villageId}/neighbors`; PATCH/DELETE `.../neighbors/{relationId}` | Development opt-in, loopback-only relation mutations; authorization/audit still pending |

There are six read and nine write operations (15 total). Route definitions live in `src/modules/villages/routes/`; `src/server.ts` composes them. No Source, map, population or auth route is supplied by this module.

Village identifiers are database-generated positive signed-Int32 integers (1..2147483647). Other modules' `village_id` refers to **Village.id**, never a name, list position, area ID or hardcoded pilot ID. Discover IDs from reads or a create response. A name is not globally unique; homonymous villages must not be automatically merged. ID stability does not imply a record can never be deleted under a future approved policy.

| Public field / structure | Shared database representation | Consumer rule |
| --- | --- | --- |
| Village.id | `Villages.id` (`Village` Prisma model) | Stable FK target while record exists |
| governorate_id | `Village.administrative_area_id -> AdministrativeArea.id` | Governorate only; never a municipality ID. Existing writes do not yet enforce area_type; that validation gap requires a separately scoped change |
| location_description | `Village.description` | Descriptive supplied text, not a geocoded/verified address |
| name_ar; optional name_en/name_origin/local_administration | Village scalars | Trimmed input; missing optional Village values omitted, not fabricated or replaced with empty strings |
| latitude / longitude | Decimal(9,6), bounded ±90 / ±180 | Returned numbers, stored rounding to six places; zero is valid; omitted means unknown |
| elevation / land_area | signed Int / Decimal(10,2) | Returned numbers if known; negative elevation and zero area valid; locality elevation in meters, total single-locality land in metric dunums (1000m²), with documented source scope/reference period |
| Name.source_id | `Village_Names.source_id -> Sources.id`, nullable | ID only, not expanded Source metadata or proof of review |
| Neighbor IDs / distance_km | `Village_Relations` endpoints; Decimal(8,2) | Stored orientation preserved; pair unique in either order; distance response string/null, not always a JSON number |

For query defaults, supported errors and detailed schemas use the OAS. Name sorting adds ID ascending for ties; PostgreSQL default null ordering applies. Search does not match additional names or promise Arabic orthographic normalization/transliteration. Names/neighbors are currently unpaginated; high fanout requires a reviewed contract change. Unknown village fields cannot be patched; no null clearing exists for Village, while name source/notes and relation notes/distance support null clearing. New structured errors and legacy `{message}` errors coexist intentionally for compatibility.

## Shared database relationships and ownership

`prisma/schema.prisma` and the existing migration are the shared source of truth, not an invitation to regenerate or replace agreed schema history. The current initial migration contains extra checks and the unordered-pair expression unique index beyond the Prisma schema declarations; retain these when integrating.

| Owner | Shared models referencing Village | FK/deletion implications |
| --- | --- | --- |
| Samah | VillageName, VillageRelation (both endpoints); Village -> AdministrativeArea | All Village/area dependencies use Restrict; no silent cascading child deletion |
| Alaa | PopulationRecord, HistoricalEvent, HeritageItem, Landmark | Each village_id references Village.id with Restrict; these records block village deletion |
| Zakia | Agriculture, Facility | Each village_id references Village.id with Restrict; these records block village deletion |
| Aya | User, Role, AuditLog | AuditLog.user_id has a real User FK; generic entity_type/entity_id is not a Village FK and must retain historical attribution under agreed deletion policy |
| Team: owner to be assigned | Source and AdministrativeArea lifecycle | Optional source references use SetNull, including additional names and other content models; source deletion currently removes the reference, not child content |

Child-only name/relation deletion preserves Village records. Deleting a Village with dependent names, relations or teammate content yields 409 in the conditional API. Do not bypass Restrict with manual child deletion or introduce cascade/soft-delete changes without shared policy. Source titles/metadata have a model, but this module does not expose Source CRUD or a resolution service. Data provenance for coordinates/origin/relations and conflict/reviewer status is not implemented in the current schema.

## Exact integration tasks by owner

| Owner | Required work | Acceptance evidence |
| --- | --- | --- |
| Samah | Preserve read/DTO contracts; integrate Aya's agreed middleware/actor/audit service at all mutations; coordinate replacement of development gates; keep child/edge scoping; review final deletion behavior | Existing tests remain green plus real auth/audit integration tests; no second auth implementation |
| Alaa | Use actual Village.id for population, history, heritage and landmarks; define absent-village handling; keep independent content endpoints and approved Source references; demonstrate FK/delete interaction | Cross-module tests: valid village content links correctly, missing village rejected, dependent content prevents village deletion, public Village DTO unaffected |
| Aya | Supply real identity/active-user checks, roles/permissions, authorization per operation, server-derived actor context and durable audit writes; integrate with Samah; define deny/audit-failure behavior | Anonymous401, insufficient-permission403, authorized success, disabled/inactive-user behavior, no mutation/audit-success on denial, correct old/new values and actor for all nine operations |
| Zakia | Consume geography/coordinates for external map/geolocation; own provider client/timeouts/quotas/fallback/validation/secrets; link agriculture/facilities by Village.id; coordinate enrichment through authorized Village service/API | No calls when coordinates unknown; zero preserved; provider errors do not overwrite facts; correct FK/error behavior; no invented coordinates or automatic overwrite without evidence/policy |
| Team / assigned Source owner | Agree Source lookup/lifecycle, evidence retention, record verification and whether a shared claim model is required | Reviewed ERD/ADR and separately reviewed migration only if agreed; source-null behavior documented and tested |
| Whole team | Carry forward the documented WGS84 latitude/longitude, meter elevation, metric-dunum total-land, Haversine km and governorate-only contracts; decide municipality representation, vocabularies, external towns, errors, homonyms/Unicode and archive/delete policy | Written contracts/ADRs and coordinated tests; no unilateral schema or API change |

Samah's HTTP reads are concrete available integration interfaces. A stable cross-module in-process lookup/transaction port has not been agreed; do not assume another module can import controller internals or write Village tables directly. If shared transactions are needed for audit, agree a service/repository boundary with Samah rather than bypassing validation. Alaa and Zakia own their feature logic and tests; those implementations are outside this review.

For Zakia, the pilot uses approximate WGS84 locality reference points (latitude then longitude), elevations in meters and total locality land in metric dunums (1000m²). distance_km is spherical Haversine straight-line distance between those points, rounded to two decimals with radius6371km, not road or boundary distance. Map each provider's CRS/order and confidence explicitly to this contract. Do not infer unknown numeric fields as zero or equate village coordinates with Landmark/Facility coordinates. External enrichment must retain its source and pass the same permission/integrity rules as human edits.

All13 relationships passed the [published boundary-evidence review](data/village-relation-boundary-verification-20261029.md). This is source-reported land/locality adjacency, not a current cadastral polygon certification. The three approved replacement identities are Ramin15, Tarqumiya31 and Surif32; the other30 and all governorate IDs remain unchanged. The current manifest contains23 Rural and10 Urban classifications, six additional names and92 Sources.

Fresh identity seeding uses Qalqilya as the stored governorate spelling, while retaining PCBS Qalqiliya and its accepted alias in the evidence. Additional-name IDs are generated independently of village IDs: the live database has Qalqas's historical name at5 and Tarqumiyah at6, while a fresh seed may insert them in the opposite order. Match and compare child identity plus its real source FK, not those illustrative child IDs. Existing records and IDs are never changed by ordinary seeds.

## Aya integration: every mutation, permissions and audit events

**Everything in the following table is required/proposed, not existing auth or audit behavior.** Capability/event labels are proposals for Aya/team approval; the schema's Role names alone do not establish an enforced permission model. Public read access is current behavior and should change only through agreed policy.

| Mutation | Proposed capability | Scope to authorize | Proposed successful audit event / required entity data |
| --- | --- | --- | --- |
| POST `/villages` | village:create | Creation in allowed administrative area | village.created; new Village ID and normalized stored values |
| PATCH `/villages/{id}` | village:edit | Target Village and any allowed area reassignment | village.updated; Village ID, old values and committed new values |
| DELETE `/villages/{id}` | village:delete | Target Village plus agreed retention/FK policy | village.deleted; Village ID and prior snapshot, only if deletion commits |
| POST `/villages/{villageId}/names` | village-name:create | Parent Village; accepted existing source reference | village-name.created; name ID, parent ID, new name/language/type/source/notes |
| PATCH `.../names/{nameId}` | village-name:edit | Name belongs to addressed Village and caller may edit parent | village-name.updated; name/parent IDs, before/after fields including null-cleared source |
| DELETE `.../names/{nameId}` | village-name:delete | Same parent/resource check | village-name.deleted; name/parent IDs and prior values |
| POST `/villages/{villageId}/neighbors` | village-relation:create | Both endpoint villages under agreed edge-edit policy | village-relation.created; relation ID, both endpoint IDs, type/distance/notes |
| PATCH `.../neighbors/{relationId}` | village-relation:edit | Addressed Village is an endpoint; authorize edge/both endpoints as agreed | village-relation.updated; relation/both village IDs and before/after mutable fields |
| DELETE `.../neighbors/{relationId}` | village-relation:delete | Same edge scope and agreed deletion policy | village-relation.deleted; relation/both village IDs and prior values |

For every operation, derive actor ID from Aya's verified server context, never a client body or fabricated test identity. Resolve permissions before mutation; source existence or knowledge of a child ID does not grant edit rights. Either endpoint can currently address a relationship, so an edge permission policy must prevent that convenience from becoming a cross-village authorization bypass.

Successful audit records must correspond to committed mutations, include the real user_id, action/entity_type/entity_id, and old/new snapshots suitable for the shared AuditLog schema. Agree exact entity-type vocabulary and stored/public field mapping. Capture child/parent/edge IDs before deletion. Request/correlation IDs require an agreed logging location because AuditLog has no dedicated field. Do not log passwords, bearer tokens, cookies or database connection strings. Denied/failed operations may require separate security events under Aya's policy; they must never be recorded as successful mutations.

Agree atomicity and failure semantics before implementation: for example, a shared transaction for mutation+audit, or a reviewed durable outbox design. Current repositories do not implement an audit transaction contract. Do not mutate successfully and silently lose the audit, create audit rows for rolled-back changes, introduce an unreviewed audit schema, or weaken existing integrity checks. Include tests for audit failure/rollback and concurrent changes as well as happy paths.

Village POST/PATCH are available in production today. Village DELETE is non-production opt-in (not strictly development, no independent peer guard). Name/neighbor writes require exact development + flag + loopback; none authenticates users. The corrected geography peer guard applies only to geography mutations, and must never be relied upon to secure village or teammate writes. Do not expose the development write configuration through a reverse proxy. Production enablement must be coordinated with actual auth, not achieved by pretending NODE_ENV=development.

## Merge and shared-file risks

No merge has been executed, and remote branch divergence/conflicts were not assessed by fetching teammates' branches. Before a future integration PR:

1. Review `prisma/schema.prisma`, migration history and generated-client expectations together. Do not edit/recreate the agreed initial migration, duplicate tables or discard the unordered relation index. Review any future migrations through the team process.
2. Coordinate `src/server.ts` router order, shared Prisma lifecycle, error-handler ordering and `express.json` settings. Keep the geography guard scoped to its six mutations. Verify sibling routes remain reachable and cannot accidentally inherit another module's guards.
3. Review `package.json` / lockfile, Node 24 tooling, CommonJS build and Prisma 7 configuration. Generate the client with `npx --no-install prisma generate --config prisma7.config.ts` after a locked install. Build output/generated client and local .env stay uncommitted.
4. Coordinate shared OAS composition without changing module operation IDs/paths or losing existing error/nullable distinctions. Incorporate Aya's real security scheme only after actual integration.
5. Preserve the CI PostgreSQL service isolation and minimal `contents: read` permissions. Do not replace safe CI URLs with team development/production credentials. Add teammate tests rather than removing this gate. A repository administrator must configure required checks/branch protection.
6. Agree security/deletion blockers and target environment before merge/release. A green functional workflow is not permission to expose unprotected POST/PATCH. Reviewers must verify the integrated branch, not assume this standalone result covers new changes.

The user previously reported two passed GitHub Actions checks. This review validates the workflow and underlying commands locally; it did not independently inspect hosted logs, default-branch workflow availability, branch protection or a deployed environment.

## Verification after eventual integration

Use a dedicated disposable PostgreSQL service and synthetic fixtures, never the development DB. The integration runner loads dotenv and requires TEST_ADMIN_DATABASE_URL; it deliberately does not fall back to DATABASE_URL. The performance runner is also isolated and never reads .env/DATABASE_URL.

For a local verification session, from `tests/performance` start a uniquely named project using the existing compose file. Its configuration binds only `127.0.0.1:55437`, admin database `postgres`, dedicated role `qaryati_perf` and the public test-only password `qaryati_perf_only`; no persistent volume. Confirm the port is free and the target/service identity before running database operations. Do not reuse an existing occupied service by assumption.

```powershell
# From tests/performance; choose a project name owned by this verification.
docker compose -p qaryati-integration-review -f compose.yaml up --detach --wait
# Return to repository root; these are deliberately test-only credentials.
$env:TEST_ADMIN_DATABASE_URL = 'postgresql://qaryati_perf:qaryati_perf_only@127.0.0.1:55437/postgres'
$env:DATABASE_URL = $env:TEST_ADMIN_DATABASE_URL
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:typecheck
npm.cmd test
npm.cmd run test:integration
npm.cmd run docs:validate
npm.cmd run perf:validate
git diff --check
# From tests/performance, after verifying test cleanup:
docker compose -p qaryati-integration-review -f compose.yaml down
```

Keep commands in a disposable shell or restore prior environment variables afterward. Inspect each command's exit code; do not continue treating a failed check as success. The runner creates a random `qaryati_test_<hex>`, applies the original migration and drops only that owned database in finally. If a run is interrupted, identify ownership before cleanup; never reset a shared database or broadly delete containers/volumes. This review's own project/resources have already been removed.

Current suite inventory:65 unit/HTTP tests,53 PostgreSQL integration tests (47 cases plus six parent tests), seven performance foundation checks and15 OpenAPI operations. See the [latest handoff verification](villages-geography-handoff-verification.md) for the actual execution results. Integrated auth will require additional tests and reviewed updates to production write expectations. Verify existing400/404/409, optional-field mapping, source SetNull, edge reversal/concurrency, child-only deletes and unrelated router behavior. Then add real401/403, per-role/active-user checks, cross-module FK blockers and actor/audit atomicity tests. Use actual auth in the isolated environment; do not bypass security for testing.

The CI workflow runs on PRs and feature pushes, plus manual/reusable triggers; Node 24, npm ci, client generation, checks above and an isolated PostgreSQL 17 service. See [CI reuse details](villages-geography-ci.md). It does not deploy, run public load tests or establish project-wide coverage.

## Performance and course handoff

Read evidence is completed only for the bounded synthetic workload: original baseline plus three 2-VU/30-second repeats and actual captured Prisma SQL / EXPLAIN ANALYZE. See [metrics, plans and limitations](villages-geography-performance.md) and [retained evidence](performance/villages-search-investigation-2026-10-25.json). No proven capacity-limiting bottleneck, no optimization, and no before/after improvement are claimed. No k6 run was repeated during this final review because read implementation did not change.

The [authenticated write-load strategy](../tests/performance/AUTHENTICATED-WRITES.md) remains **not executed**. Aya must provide real auth/permissions/audit; Samah and team must approve isolated fixtures, authorized operations, write budget and cleanup. Shared SLOs, representative larger datasets, optimization acceptance, architecture/ERD/ADR completeness, final report, required checks and actual course rubric remain team responsibilities. Do not mark those complete solely because this module's tests or CI passed.
