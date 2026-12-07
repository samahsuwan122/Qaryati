# Village & Geography final review

Review: 2026-10-25. Owner: Samah. Branch: `feature/villages-geography`.

Current-state pointer (2026-10-29): the [PCBS pilot](villages-geography-pilot-dataset.md) and enrichment have been applied:11 governorates,33 localities with current IDs1–33,92 Sources, six additional names and13 reviewed relations. See [latest verification](villages-geography-handoff-verification.md), [design](villages-geography-design.md) and [handoff](villages-geography-integration-handoff.md). The review below and its earlier test totals describe2026-10-25, including the then-unresolved decisions; they remain historical evidence rather than current status.

The implemented Village & Geography behavior passes its current functional checks and is suitable for a controlled team integration review. **It is not production-ready: village POST and PATCH have no authentication or authorization.** Conditional development routes do not replace access control. A merge into a deployed/shared environment must wait for the security work below, or an explicitly agreed environment that cannot expose these writes. This review performs no merge, commit or push.

This assessment covers the repository as inspected, not unprovided course grading criteria or other owners' completed work. Only Village & Geography feature files are implemented under `src/modules` in this checkout; the presence of other database models does not establish their working APIs. See the [integration handoff](villages-geography-integration-handoff.md) for owner-specific tasks.

## Requirements and traceable evidence

COMPLETE means implemented and evidenced within the stated scope, not production acceptance. PARTIAL means a real capability exists with an unresolved portion. MISSING means the specified evidence/capability is absent. TEAM DEPENDENCY identifies work or decisions requiring the responsible owner/team; it is not assigned to Samah by this review.

Paths in the table are repository-relative: **V** = `src/modules/villages/`; **IT** = `tests/integration/geography.test.ts`; **GT** = `tests/villages/geography.test.ts`; **QT** = `tests/villages/village-quality.test.ts`; **OAS** = `docs/api/villages-geography.openapi.yaml`. Endpoint paths below have prefix `/api/v1`. [Design](villages-geography-design.md) describes model/behavior decisions; [OAS](api/villages-geography.openapi.yaml) supplies the corresponding request/response schemas.

Source lookup within V: village identity uses `routes/village.routes.ts`, `dto/village.dto.ts`, `validators/village.validator.ts`, `validators/village-update.validator.ts`, `services/village.service.ts`, `repositories/village.repository.ts`, `controllers/village.controller.ts`, `controllers/village-update.controller.ts` and `controllers/village-delete.controller.ts`; query handling is `controllers/village-list.controller.ts`. The geography layers referenced below are `routes/geography.routes.ts`, `validators/geography.validator.ts`, `controllers/geography.controller.ts`, `services/geography.service.ts` and `repositories/geography.repository.ts`. All models/constraints are in `prisma/schema.prisma` and `prisma/migrations/20261024214005_init_qaryati/migration.sql`.

| Requirement | Status | Code / model and endpoint evidence | Test and documentation evidence / boundary |
| --- | --- | --- | --- |
| Layered Village & Geography implementation | COMPLETE | V routes/controllers/services/repositories; composition in `src/server.ts` | `tests/villages/village.service.test.ts`, GT; design. Other modules are not certified here. |
| Create village identity | COMPLETE | V `validators/village.validator.ts`, `services/village.service.ts`, `repositories/village.repository.ts`; `Village`; POST `/villages` | Village validator/service/controller/routes tests; IT existing create/update case; OAS `VillageCreate`. Security is assessed separately. |
| Read identity / missing village | COMPLETE | V village controller/repository; GET `/villages/{id}` | IT and QT; OAS `Village`; valid missing ID 404, malformed/overflow ID 400. |
| Update village identity | COMPLETE | V update validator/middleware/controller, repository; PATCH `/villages/{id}` | IT existing create/update case, QT; OAS `VillagePatch`. Nonempty subset; null clearing is unsupported. |
| Current Arabic / optional English names | COMPLETE | `Village.name_ar/name_en`; village validators/service trimming; create/read/update/list | `village.validator.test.ts`, `village.service.test.ts`, IT Arabic/tied-sort case; OAS. No script detection, automatic translation or linguistic validation is claimed. |
| Origin of the name / local administration / location description | COMPLETE | `name_origin`, `local_administration`, `description`; village DTO mapping; POST/GET/PATCH village | Existing field validators/service tests and IT; design/OAS. Persistence of supplied text is implemented; verified historical content is not inferred. |
| Administrative identity and governorate retrieval | COMPLETE | `AdministrativeArea`; V geography repository; GET `/governorates`; village `governorate_id` mapping | IT governorates-excludes-districts; OAS `AdministrativeArea`. Listing uses case-insensitive `area_type=governorate`. |
| Governorate-only assignment semantics | PARTIAL | Village writes/filter use `administrative_area_id`; FK accepts any existing area, including district | IT invalid-FK check and governorate listing; design/OAS explicitly distinguish listing from assignment. Team must decide restriction before changing behavior. |
| Geographic coordinates, elevation, land area | COMPLETE | `Village` Decimal(9,6), signed Int, Decimal(10,2); village validators and repository; village reads and `/geography` | GT/QT/IT zero, bounds and precision cases; OAS. Negative elevation and zero are valid; latitude/longitude bounded; stored coordinates round to six places. Measurement conventions remain a team decision. |
| Alternative/historical/transliterated name storage and CRUD | COMPLETE | `VillageName`; geography validator/service/repository; GET/POST `/villages/{villageId}/names`, PATCH/DELETE `.../{nameId}` | GT/IT name CRUD, source validation, parent scoping and concurrent duplicate checks; OAS `VillageName`. `language/name_type` are supplied nonblank strings, not fixed enums or a transliteration engine. Writes are development-only. |
| Neighbor relationship storage and CRUD | COMPLETE | `VillageRelation`; geography layers; GET/POST `/villages/{villageId}/neighbors`, PATCH/DELETE `.../{relationId}` | GT/IT self/reverse/concurrent duplicates, child deletion and unrelated-parent checks; OAS `VillageRelation`; existing migration constraints. Either endpoint can address the edge; endpoint IDs cannot be patched. |
| Neighboring towns outside Village records | PARTIAL | Both relationship endpoints must reference `Village.id`; no independent town/city entity | IT missing endpoint/FK cases verify existing scope; checklist/design. Team must agree whether towns can be Village records or require a shared model change. Do not invent town records. |
| Combined geography response | COMPLETE | V `repositories/geography.repository.ts`, method `geography`; GET `/villages/{id}/geography`; area, names, incoming/outgoing neighbors with identities | IT complete-geography case; OAS `Geography`. Related data is included using nested Prisma reads; no claim of a single SQL statement. |
| Search by current Arabic/English name | COMPLETE | V list controller/service, repository `contains` insensitive OR on current names; GET `/villages?search=...` | IT search/Arabic; actual SQL and Arabic/English cases in [performance investigation](villages-geography-performance.md). Alternative-name search is not part of the current contract. |
| Filtering, sorting, pagination | COMPLETE | Same route; area equality, id/name_ar/name_en, asc/desc, ID-ascending name tie breaker, page/limit | IT stable Arabic ties/beyond-last page; QT invalid/repeated/overflow query checks; OAS. Defaults page 1 / limit 10, maximum 100; empty totalPages=0. Count/page transaction is not a repeatable-read snapshot guarantee. |
| Existing source references / absent values | COMPLETE | `VillageName.source_id -> Source.id`; service existence validation; name/geography reads return source ID; FK SetNull | IT source persistence/removal; OAS `VillageName`; design/ADR. Village nullable fields are omitted; nullable name/relation fields are explicit null. Unknown facts are not filled with guessed values. |
| Provenance for base geography/origin/relations and source lifecycle | PARTIAL | Source metadata exists; base Village and VillageRelation have no source FK or verification state | Existing schema plus [ADR 0001](adr/0001-village-geography-integrity-and-provenance.md); no claim-level provenance implementation/test. Source ownership, evidence retention and schema proposal require shared approval. |
| Validation and safe error handling | COMPLETE | V validators/middleware, `controllers/geography.controller.ts`; positive Int32 IDs, strict bodies, bounds, malformed JSON 400 / oversized 413; safe generic 500 | GT/QT/IT; OAS structured `Error` and legacy `LegacyError` reflect actual differences. Unknown query keys remain ignored. No uniform legacy-error migration is claimed. |
| Database integrity and concurrency | COMPLETE | Original migration: FKs Restrict, coordinate/area/distance checks, no-self and unordered-pair unique index; name save locks parent in transaction | IT direct FK/unique, concurrent name/reverse-edge writes; design/ADR. Name duplicate protection is API-local, not a new database-wide normalized unique constraint. |
| Final village deletion policy | PARTIAL | Conditional DELETE `/villages/{id}`; repository handles missing/P2003; no cascading village deletion | IT dependencies409 then204; QT production route absence; OAS. Production permission, retention/archival and audit policy remain shared decisions. No soft-delete exists. |
| Optional pilot seed | COMPLETE | `prisma/seed-pilot.ts`, `seed:pilot`; advisory lock and idempotent transaction | IT runs twice in an owned disposable database and preserves synthetic pre-existing records; design. No seed is executed against development data in this review. |
| Authentication / authorization / actor attribution | TEAM DEPENDENCY | No auth middleware on village POST/PATCH; six geography writes gated only by development/loopback; DELETE test flag | GT/QT show route availability, not identity security; OAS declares no fictional security scheme. Aya integration is a release blocker. |
| Audit events for nine mutations | TEAM DEPENDENCY | Shared `AuditLog` model exists; no writes to it from Village & Geography | No successful actor/audit integration tests exist; handoff operation matrix specifies required work for Aya and Samah. |
| API documentation | COMPLETE | OAS 3.0.3: all 15 module operations, errors, examples, pagination, source IDs, conditional availability | `tests/validate-openapi.cjs`; 15 operations validated this review. [Apidog instructions](#apidog-import) below; actual Apidog import is unverified. |
| Local tests and CI foundation | COMPLETE | `package.json`, `tests/run-integration.cjs`, `.github/workflows/villages-geography-ci.yml` | Fresh results below; `tests/performance/foundation.test.cjs` checks CI structure/permissions. User previously reported two green GitHub checks; hosted logs were not independently retrieved in this review. |
| Reproducible bounded read performance evidence | COMPLETE | `tests/performance/**`; dedicated database, list/search/detail/geography, original baseline plus three equivalent repeats | Existing performance document and [retained JSON](performance/villages-search-investigation-2026-10-25.json); actual k6 and EXPLAIN ANALYZE evidence reviewed, not rerun. Completeness is limited to the tested workload. |
| Authenticated write benchmark | TEAM DEPENDENCY | Strategy in `tests/performance/AUTHENTICATED-WRITES.md`; real auth and approved write budget required | No executed authenticated load test is claimed. Aya/Samah/team must integrate real users, permissions, audit and isolated cleanup first. |
| Project-wide measurable optimization requirement | PARTIAL | Actual search investigation finds costs but no demonstrated capacity/SLO bottleneck at 2 VUs / 1,000 villages | Performance document: no optimization and no before/after claim. Larger representative experiment/SLO and instructor acceptance require team agreement. |
| External maps/geolocation | TEAM DEPENDENCY | Samah provides village/geography reads and coordinates; no external API client here | Zakia owns provider integration, validation and tests; handoff specifies data contract. Not a missing Samah implementation. |
| Population/history/heritage/landmarks, agriculture/facilities | TEAM DEPENDENCY | Shared schema references Village; no certification of feature implementation | Alaa owns first group, Zakia second; handoff identifies FK/deletion checks. Their modules were not changed. |
| Full instructor rubric / global acceptance mapping | MISSING | No complete authoritative course rubric supplied | Existing requirements checklist is implementation evidence, not grading approval; team must obtain rubric and map project-wide ADR/report/coverage/deployment requirements. |

## Functional findings and scoped correction

One confirmed defect was corrected: when enabled, the geography router's router-wide write middleware intercepted unrelated POST/PATCH/DELETE requests under `/api/v1`. Because that router is mounted before village and future teammate routers, a nonloopback request could receive a geography 403 without reaching its intended handler. This was an integration interference bug, not an authentication implementation.

`src/modules/villages/routes/geography.routes.ts` now attaches the same loopback check individually to its six name/neighbor write routes. The development flag and NODE_ENV requirement are unchanged. The HTTP regression in GT first reproduced a sibling POST returning **403 instead of 201**, then passed after the fix. It checks all six remote-peer denials before any service write, all six loopback success responses, and unaffected sibling writes/read routes. Peer substitution exists only in the test; all real test connections use loopback. The formerly broad middleware is not relied on as security for other routes.

No additional demonstrated module-local defect required an API/query/schema change. In particular, current-name search does not promise alias search; village PATCH does not promise null clearing; additional-name duplicate comparison and relation type are not interchangeable with global village identity uniqueness. These are recorded contracts/decisions, not silently changed behavior.

HTTP behavior reviewed: creates 201, reads/patches 200, successful deletes 204 without body; invalid requests 400, missing resources 404, duplicates/FK-restricted operations 409. New geography errors use `{error:{code,message}}`; legacy village path/query/not-found/delete errors use `{message}`. Source validation uses 400 for a nonexistent name source, while village administrative FK failure uses 409. Known Prisma P2002/P2003/P2025 are handled; unexpected internals are logged server-side and hidden in responses. Validation and authorization are different concerns.

No source-backed facts were invented. Source IDs are not expanded into metadata; Source CRUD/resolution belongs to a yet-agreed shared owner. Name source removal sets the reference to null; that is not an immutable evidence-retention policy. Free vocabularies, Unicode normalization, collation, homonyms, geographical units, town representation and cross-writer duplicate policy remain explicit decisions.

## Security review and release blockers

**No write endpoint currently has authenticated, role-based access control or audit attribution.** Availability is as follows (paths relative to `/api/v1`):

| Operations | Current availability | Access control assessment |
| --- | --- | --- |
| POST `/villages`; PATCH `/villages/{id}` | All NODE_ENV values, including production | Unprotected production mutations: serious blocker before deployment or integration into a reachable shared environment. |
| DELETE `/villages/{id}` | NODE_ENV is anything except `production`, plus `ENABLE_VILLAGE_DELETE_TEST=true` | No independent loopback guard/auth. This includes staging or an unset NODE_ENV if flagged. It must not be treated as development-only by name alone. |
| POST names/neighbors; PATCH/DELETE individual names/neighbors | Exactly NODE_ENV=`development` plus `ENABLE_GEOGRAPHY_LOCAL_WRITES=true`; socket peer must be loopback | Disabled in production; local availability guard only. A local reverse proxy could make a remote caller appear loopback; do not publish development write mode. |

The standalone server binds loopback when geography development writes are enabled; otherwise its listen host is unspecified. An embedded/imported Express app may be hosted differently. Neither binding nor a flag authenticates a caller. Aya must provide real authentication, active-user/role checks and per-operation authorization before opening writes. Samah must integrate the shared middleware/service contract, not implement parallel auth. Expected 401/403 and audit success/failure tests remain outstanding; they are not invented in the current OAS. Exact permissions and audit payload requirements for every mutation are in the handoff.

FK/child scoping prevents addressing a name through the wrong village or an edge through an unrelated village. It does not prove the caller has permission to edit any of those villages. Database privileges, rate limits, production secrets, audit durability and deployment configuration also require the shared security/infrastructure review.

## Fresh verification in this review

Environment: Windows PowerShell, Node 24.18.0, PostgreSQL 17. All commands below were actually executed after the router fix.

| Check | Result |
| --- | --- |
| `npm.cmd run typecheck` | PASS |
| `npm.cmd run build` | PASS |
| `npm.cmd run test:typecheck` | PASS, including seed/tests |
| `npm.cmd test` | 32 passed, 0 failed/skipped; previous 31 plus the new guard regression |
| `npm.cmd run test:integration` | 12 passed, 0 failed/skipped (one parent plus 11 subtests) |
| `npm.cmd run docs:validate` | PASS, OpenAPI 3.0.3 / 15 operations / local references / unique IDs |
| `npm.cmd run perf:validate` | 7 passed, 0 failed/skipped; offline safety/summary/SQL-observer/CI checks |
| `git diff --check` | PASS after final edits |

The new regression initially failed on the original guard (expected), then the full tests passed after correction. The initial sandbox could not start tsx (`uv_os_get_passwd` ENOMEM); the tests were rerun using approved execution outside that sandbox. The blocked attempt is not counted as a pass.

Docker was running. The development container at port 5433 was not used. A new invocation-specific Compose project, `qaryati-final-review-20261025`, used `tests/performance/compose.yaml` from its own directory, PostgreSQL bound to **127.0.0.1:55437**, administration database **postgres**, and dedicated synthetic role **qaryati_perf**. Both TEST_ADMIN_DATABASE_URL and DATABASE_URL were explicitly set to this disposable service for the integration process; no local .env database connection was used. The runner created/dropped only its random `qaryati_test_<hex>` database, applying the existing migration without editing it. A post-run catalog check returned **0** remaining `qaryati_test_*` / `qaryati_perf_*` databases. Only this project's container and network were removed.

The original 43 functional tests remain covered; the new regression brings functional total to 44 (32 unit/HTTP + 12 integration). Seven independent foundation tests bring the reported total to 51. Counts include the integration parent as Node reports it, not 12 independent integration scenarios. No coverage percentage or complete security certification is inferred from passing tests.

## Performance evidence assessed, without a new benchmark

No read query changed and there was no technical reason to repeat k6 for this route-scope correction. The [performance report](villages-geography-performance.md) and retained JSON record:

| Recorded run | Requests | Overall avg / p95 ms | Requests/s | Errors | Search avg / p95 ms |
| --- | ---: | --- | ---: | ---: | --- |
| Original baseline | 224 | 21.53 / 48.18 | 7.3380 | 0% | 32.99 / 52.93 |
| Repeat R1 | 232 | 13.8153 / 29.5320 | 7.5513 | 0% | 19.2389 / 30.3313 |
| Repeat R2 | 232 | 13.2124 / 30.1330 | 7.5820 | 0% | 19.1465 / 36.7559 |
| Repeat R3 | 232 | 15.9238 / 34.6854 | 7.4970 | 0% | 24.3267 / 38.6432 |

All use 2 VUs / 30 seconds with synthetic fixture data. Repeated-run search mean CV is 14.18%, search p95 CV 12.36%. The database has 1,000 villages, 2,000 additional names, 999 relations and four administrative areas. This is small, self-paced, memory-resident traffic, not a capacity test or representative production distribution.

Recorded actual Prisma SQL uses current-name ILIKE substring predicates, name+ID sorting, LIMIT/OFFSET and a separate count inside a transaction. Five EXPLAIN ANALYZE samples per SELECT show English page/count execution means **4.2936 / 3.7402 ms** (Seq Scan and top-N sort for page); adding a governorate uses the existing administrative-area bitmap index, **1.2958 / 0.8528 ms**. Arabic broad page 100 / offset 990 measured **11.9576 ms** for page sorting/scanning. These are measured PostgreSQL times, not HTTP time or planner cost units. The retained JSON includes SQL/parameters, actual plan trees and timing samples; no new EXPLAIN was executed this review.

Observed sorting, full scans, transaction round trips, warm-up and connection costs are candidates for larger investigations. They do not demonstrate an SLO/capacity-limiting bottleneck at this load. There is **no justified optimization and no before/after comparison**. Different runs of unchanged code are not an improvement claim. Authenticated-write load and project-wide optimization acceptance remain outstanding dependencies, separate from completed bounded read evidence.

## OpenAPI review and Apidog import

The 15 module operations match registered route definitions, including conditional routes. Requests, nonempty PATCH, nullable fields, optional field omission, pagination, source IDs, stored neighbor orientation, Decimal distance as JSON string/null, mixed legacy/new errors and security limitations were compared with actual validators/DTO/repositories/tests. Coordinates and village land area are JSON numbers; nested relation distance is a Decimal JSON string. Examples are illustrative, not authoritative village facts. The standalone health endpoint is outside this module specification.

### Apidog import

1. Run `npm.cmd run docs:validate`.
2. In the team's Apidog project, use its import option for an OpenAPI/Swagger file and select `docs/api/villages-geography.openapi.yaml` (OpenAPI 3.0.3).
3. Set the environment base URL to the intended isolated/local API, normally `http://127.0.0.1:3000/api/v1`, adjusting the port. Inspect the resulting paths to avoid a duplicated `/api/v1` prefix.
4. Confirm 15 operations, pagination/error schemas and nullable source/distance fields. Obtain actual IDs through GET governorates/villages; example IDs are not provisioned records.
5. Exercise reads first. Use only disposable data for writes; keep current conditional-write limitations visible. Do not add a pretend bearer token or publish development write mode. After Aya's real contract is integrated, update security definitions and import again.

Only local structural validation was executed. No Apidog workspace import, live collection test or publication is claimed.

## Final assessment and remaining decisions

Samah's implemented identity, geography, names, relationships and current-name query behavior have code/model/endpoint/test/documentation evidence. Conditional deletion, broader provenance, administrative semantics and towns retain the limits above. The shared auth/audit implementation is a hard release dependency, not work completed by route flags. The handoff assigns exact actions without changing teammate modules.

Before an eventual integration PR, the team must review shared schema/migration history, resolve mounting and error-contract decisions, rerun checks on the integrated branch, and satisfy security gates for its target environment. This review has not fetched/merged remote branches or demonstrated conflict-free merging. Instructor rubric, project-wide architecture/ERD/ADR/final-report evidence, branch protection and deployment acceptance remain shared. No development records, shared Prisma schema/migrations, external integration or teammate implementation were changed.
