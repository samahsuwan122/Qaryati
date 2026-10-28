# Village & Geography requirements checklist

> تحديث 2026-10-28: استُبدلت الهويات القديمة إكتابا15 وبيت عينون31 وبيت مقدوم32 برامين15 وترقوميا31 وصوريف32 قبل تكامل الفريق، بعد موافقة المستخدم وفحص المراجع والنسخ الاحتياطي. بقيت القرى33 والمحافظات11 والمعرفات1–33؛ المساحات والارتفاعات وأصول الأسماء33/33، والمصادر92 والأسماء الإضافية6 والجوار13. انظر [التعيين الحالي ونتيجة التطبيق](data/west-bank-pilot-replacements-20261028.md). الجداول وتقارير الأحداث الأقدم أدناه أدلة تاريخية لهوياتها الأصلية؛ لا تُنقل حقائقها إلى البدائل لمجرد تساويID.

Handoff documentation updated: 2026-10-29. Scope: `feature/villages-geography`, this module only. See the [latest checks and seed consistency](villages-geography-handoff-verification.md). This is a traceable implementation checklist, not a claim of instructor acceptance. No complete course rubric was supplied; rubric-specific grading and project-wide requirements still need confirmation.

Current status is recorded below and in the [implemented design](villages-geography-design.md) and [owner-specific integration handoff](villages-geography-integration-handoff.md). The earlier [final review](villages-geography-final-review.md) is dated evidence; its open governorate wording is superseded by the decision below. Current documents agree on governorate-only semantics and the remaining permissive-validation gap. Historical QA/foundation records below are dated evidence, not current dataset or test totals. Unauthenticated production village POST/PATCH remains a release blocker.

## Applied pilot data and current ID mapping

The [PCBS-backed selected pilot](villages-geography-pilot-dataset.md) has already been applied to the local development database. Enrichment, the description revision and the separately backed-up ID grouping are complete. The [approved missing-information batch](data/west-bank-missing-geography-apply.md) was backed up and applied on 2026-10-27. The former 2-governorate/4-village dry-run and earlier enrichment coverage are historical.

| Populated data | Completed state | Evidence |
| --- | --- | --- |
| Governorates and localities | 11 governorates, 33 localities, exactly three per governorate | [Pilot report](villages-geography-pilot-dataset.md), [actual grouping verification](data/village-governorate-id-order.json) |
| Actual Village primary keys | 1–33 grouped by governorate; governorate IDs unchanged | [Current mapping and all 33 names](village-governorate-id-order.md), [reproducible mapping](../prisma/data/west-bank-village-id-order.json) |
| Descriptions and coordinates | 33 short Arabic descriptions; 33 WGS84 latitude/longitude pairs | [Live enrichment dataset](../prisma/data/west-bank-geography-enrichment.json), [description evidence](locality-descriptions.md) |
| Elevation | 33 reported locality reference elevations in meters above sea level; no NULLs; approximation/method limits documented | [Latest numeric evidence and limitations](data/west-bank-numeric-completion.md), [historical visual audit](data/west-bank-geography-elevation-audit.json) |
| Local administration | 33 short official authority names from the 2025 directory | [Source mappings, including shared municipalities](data/west-bank-missing-geography-research.json) |
| Name origin and variants | 32 published origins including uncertain/competing accounts; Artas29 preserved; five variants plus Qalqas historical recorded name | [Latest application and policy](data/west-bank-final-village-names-apply.md); inclusion is not historical proof |
| Neighbor relationships | 13 documented relations among 20 registered localities; 13 Haversine reference-point distances in km | [Relation definitions and sources](../prisma/data/west-bank-geography-enrichment.json) |
| Total locality land | 33 reported totals in metric dunums; no pilot NULLs after approved replacements | [Latest approved values, scope and actual application](data/west-bank-final-two-land-areas.md); [earlier all-33 decisions](data/west-bank-land-area-research.md) remain historical |
| Sources | 92 bibliography records; replacement batch preserves all83 preceding rows exactly and adds nine sources | [Latest apply and preservation verification](data/west-bank-final-two-land-areas-apply.json) |

Current ranges: Nablus 1–3; Qalqilya 4–6 (4 Immatin, 5 Jit, 6 Kafr Qaddum); Jenin 7–9; Tubas 10–12; Tulkarm 13–15; Salfit 16–18; Ramallah & Al-Bireh 19–21; Jericho & Al-Aghwar 22–24; Jerusalem 25–27; Bethlehem 28–30; Hebron 31–33. These are real primary keys, not display positions. Consumers must obtain IDs from current reads or the current mapping, not earlier report tables.

The final selected dataset contains23 Rural and10 Urban localities according to PCBS2017 after the approved replacements, not every West Bank locality. Urban is a statistical classification, not proof of municipal legal status. Historical reports retain their original selection/classification and event IDs; use PCBS codes and the current mapping to reconcile them.

## Implemented functionality versus optional data

CRUD/read support does not establish every real-world value. After the approved batches, All33 name-origin fields are populated: 32 published explanations and the Qalqas33 recorded-name note, which explicitly leaves its derivation unresolved. The user-approved naming policy includes published traditions and linguistic hypotheses without independent historical verification; uncertainty and competing accounts remain explicit. Artas retains its existing academic explanation verbatim. All 33 local administrations are populated from the official 2025 directory; five additional names are spelling/transliteration variants; Qalqas has one separate historical recorded name (six total). There are 33 individual-locality total-land values in metric dunums and all33 elevations populated after the separately approved replacement of three incomplete identities. Retired values remain archived, not fabricated. See [final two approved areas and measurement limits](data/west-bank-final-two-land-areas.md). Previous exclusion decisions remain historical research; the latest [naming decision](data/west-bank-final-village-names-apply.md) supersedes the independent-verification-only policy. Publication documents a claim without proving its historical truth. NULL is the correct unknown value, not a waiver of a course content requirement.

Coordinates are approximate locality reference points, not surveyed centers, legal boundaries or polygons. Relationships cover registered localities only, including registered urban localities where supported by evidence. All13 passed the [published boundary-evidence review](data/village-relation-boundary-verification-20261029.md); no relationship was deleted or reinterpreted. This supports documented land/locality adjacency, not a current cadastral certificate or a complete nearby-city list. The13 pilot point-to-point distances are calculated and documented in [the distance review](data/village-relation-distances-20261028.md). Cities absent from `Villages` cannot be relation endpoints.

**Administrative contract:** `governorate_id` represents the governorate and must not be supplied or reinterpreted as a municipality ID. All 33 current mappings follow this rule. The current implementation maps it directly to `administrative_area_id` and checks an existing area reference without enforcing `area_type=governorate`; this is a known enforcement gap, not permission to change the field's meaning. A separate municipality/local-council relationship requires a team-level design decision. The populated `local_administration` text is not that relationship. No schema, migration or runtime API change is included in the enrichment batch.

## Fulfilled within this module

| Requirement | Implementation / API evidence | Verification evidence |
| --- | --- | --- |
| Layered modular backend | `src/modules/villages/{routes,controllers,services,repositories}`; composition in `src/server.ts` | Service tests use injected repositories; HTTP tests exercise real routes |
| Create/read/update villages | POST/GET `/api/v1/villages`, GET/PATCH `/api/v1/villages/:id`; village DTO/repository/services | `tests/villages/village.*.test.ts`, `tests/integration/geography.test.ts` |
| Conditional village deletion with FK protection | DELETE `/villages/:id` under existing non-production test flag; `village-delete.controller.ts`, repository P2003 handling | `tests/villages/village-quality.test.ts` checks disabled production route; integration includes database FK behavior; deletion policy remains provisional |
| Search, filtering, stable sorting and pagination | `village-list.controller.ts`, `village.repository.ts`; current Arabic/English names and governorate_id | Original regression coverage plus Arabic/tied sort/empty page/overflow cases |
| Alternative/historical-name CRUD | `/villages/:villageId/names[/:nameId]`; geography layers | Source validation, scoped updates/deletes, duplicate and concurrent-name integration tests |
| Nearby relationship CRUD | `/villages/:villageId/neighbors[/:relationId]`; original unordered unique index | Self/negative/invalid distance, reverse duplicates, concurrent reverse creation, unrelated village scope, child-only deletion |
| Governorates from actual shared area model | GET `/governorates`, `GeographyRepository.governorates()` | Governorate/district filtering test; no parallel table |
| Complete available geography read | GET `/villages/:id/geography`, nested Prisma query | Names, both relation directions, area, coordinates, elevation, area and descriptive fields tested |
| Input quality and safe DB failures | Village validators, positiveId, geographyInput, geographyErrorHandler | Unknown fields, Int32 overflow, null/empty/malformed/oversized input, real P2002/P2003, safe structured errors |
| Existing source support and documented pilot provenance | VillageName.source_id -> Source; validated references; pilot scalar and relation evidence in documented datasets | Integration tests check reference persistence and ON DELETE SET NULL; enrichment tests match coordinate/elevation evidence by PCBS identity |
| Applied pilot and reproducible non-destructive seed | `prisma/seed-pilot.ts`, `prisma/pilot/west-bank.ts`; READ ONLY default, explicit guarded apply, transactional table lock; approved creation order and descriptions | Pilot applied; current mapping verified; repeat, rollback, preservation and fresh-order tests in `tests/integration/`; seeds never renumber existing data |
| Reproducible isolated database tests | `tests/run-integration.cjs` | New random database + original migration + finally cleanup; no reset of development DB |
| Importable API specification | `docs/api/villages-geography.openapi.yaml`, all 15 operations | `npm.cmd run docs:validate`: YAML syntax/duplicate keys, OpenAPI schema/references and operation IDs |
| Engineering/provenance decisions | `docs/villages-geography-design.md`, `docs/adr/0001-village-geography-integrity-and-provenance.md` | Source/schema/route cross-check; remaining proposals explicitly labeled |
| CI workflow foundation | `.github/workflows/villages-geography-ci.yml`; PR, feature-push, manual and reusable triggers | YAML/permission/context/required-step checks in `npm.cmd run perf:validate`; user reported two green hosted checks, not independently retrieved in final review |
| Bounded reproducible read-load evidence | `tests/performance/read.k6.js`, `read-config.mjs`, `run-read.cjs`, fixture and dedicated PostgreSQL compose | Seven foundation checks; original k6 baseline plus three repeats, actual SQL and EXPLAIN ANALYZE in performance report/retained JSON |

## Partially completed requirements

| Area | Present | Remaining |
| --- | --- | --- |
| Structured provenance | Pilot names/membership, coordinates, descriptions,33 elevations,33 administrations,32 naming explanations plus Qalqas's unresolved-origin note and13 relations have documented sources; all six additional names have real Source FKs | Village scalars/relations have no direct Source FK or reviewer/status model; richer shared claim modeling remains a team decision |
| Administrative relationships | Governorate membership correct for all 33; hierarchical AdministrativeArea and optional administration text supported | Enforce the agreed governorate-only meaning in a separately scoped change; municipality/local-council relationships require team design and reliable data |
| Optional researched content | Name-origin/additional-name/area/admin fields supported by software; unknown values preserved | Verified content is not available for every optional field; published hypotheses may be included with uncertainty under the approved policy; do not invent origins, names or municipality links to make coverage appear complete |
| Production write security | New name/neighbor writes fail closed outside development; conditional village DELETE disabled in production | Village POST/PATCH currently has no auth guard; shared role-based authorization and audit attribution required |
| Integrity across external writers | Database pair/FK/range constraints; parent-lock name duplicate protection in this API | Database-wide normalized name uniqueness and duplicate reconciliation need team approval |
| API error consistency | Structured new errors and DB failures; detailed village body-validation errors | Legacy message-only village path/query/missing/deletion errors preserved for compatibility; shared migration pending |
| Village identity | Current names and administrative references stored; optional pilot identities | No automatic merge by current name; homonyms and conflicts require review |
| Performance | Indexed FKs/pairs, bounded pages, nested geography read; actual repeated k6 read metrics and EXPLAIN ANALYZE | No demonstrated capacity bottleneck or optimization/before-after; authenticated write load, representative scale/SLO and project-wide acceptance remain outstanding |
| CI execution | Reusable workflow with Node 24, locked install, generated client and isolated PostgreSQL checks; user-reported hosted success | Hosted logs/required-check configuration were not independently reviewed; branch protection remains repository-admin work |
| Course alignment | Feature-to-code/test mapping in this checklist | Actual instructor rubric, minimum coverage target and required ADR count have not been provided |

## Other team members' responsibilities

- **Aya / users-auth:** authentication, roles, permission checks, server-derived caller/reviewer identity, durable audit logging and production write integration with Samah. Required evidence includes 401/403, authorized mutations and audit failure/rollback tests. Schema presence and development flags do not prove this is implemented.
- **Alaa / population, history-heritage and landmarks:** link records to current Village.id, reject missing villages and verify dependent content blocks village deletion. Their feature logic and tests remain Alaa's work; name-origin research remains Samah's responsibility.
- **Zakia / agriculture, facilities and external maps/geolocation:** use current Village.id and documented approximate coordinates; own provider validation, credentials, quotas, errors and fallback. External results must not silently overwrite verified pilot values. Their modules were not changed.
- **Shared deployment/infrastructure ownership:** application deployment/CD, production configuration, database privileges/backups and operational monitoring. This module now supplies a functional CI workflow and an optional isolated benchmark database container; neither establishes a tested production deployment.

## Open integration dependencies

1. Agree how users-auth middleware will wrap village POST/PATCH and replace the local name/neighbor write gate without changing read contracts.
2. Agree edit/delete permissions, deletion restrictions and shared audit event ownership; do not create a second audit module.
3. Agree Source read/lifecycle ownership and reference retention. ON DELETE SET NULL is current database behavior, not a complete evidence retention policy.
4. Decide whether richer provenance or municipality relationships are needed; approve any resulting shared ERD/migration changes before implementation. Preserve the governorate-only meaning of governorate_id.
5. Decide when to unify response errors and whether a shared OpenAPI document will reference this module specification.
6. Complete the real users-auth/permission/audit contract before implementing the [authenticated write-load scenario](../tests/performance/AUTHENTICATED-WRITES.md). Do not use development flags or fabricated credentials as substitutes.
7. Use the recorded repeated read baselines and agree SLOs, representative datasets and write budgets before treating provisional thresholds as course acceptance criteria. Review any proposed search indexes through the shared migration process.

## Instructor/team decisions still needed

- Authoritative course rubric, evidence format, project-wide ADR requirements and acceptance criteria.
- Relation/name/language vocabularies and richer geographic evidence modeling. The pilot's Haversine straight-line km method, WGS84 points, meter elevations and metric-dunum single-locality total-land contract are documented; new providers/measurement scopes require explicit mapping and evidence.
- How to represent towns/cities outside Villages, uncertain claims, conflicting evidence and verification/reviewer status.
- Design of municipality/local-council relationships without overloading governorate_id; that field's governorate meaning is decided, while its current permissive validation still needs enforcement in a separate code change.
- Policies for homonymous villages, Unicode normalization, name uniqueness beyond this API and source deletion.
- Production readiness criteria, load-test targets, deployment verification and auth test ownership.

## Verification commands

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:typecheck
npm.cmd test
npm.cmd run test:integration
npm.cmd run docs:validate
npm.cmd run perf:validate
git diff --check
```

For integration testing, explicitly supply TEST_ADMIN_DATABASE_URL for an isolated test PostgreSQL service; do not allow the runner's DATABASE_URL fallback to select the development server. The test role needs CREATEDB and owns only its newly created databases. Do not commit connection strings. Fixtures assert the runner-created random database name before any database-changing work.

The OpenAPI file is structurally validated locally. Import it as an OpenAPI 3.0 file in Apidog; no live Apidog workspace import or publication was performed. Authentication, external integration, authenticated write load and production Docker deployment are not marked complete. Bounded isolated read-load evidence is now recorded separately.

## Latest land-area verification (2026-10-27)

The [land-area application report](data/west-bank-land-area-apply.md) records a new full verified backup, 26 area-only village updates, three bibliography inserts, unchanged IDs/other village fields and all other tables, and a zero-change post-apply dry-run. land_area is explicitly total single-locality land in metric dunums, with documented source coverage/reference periods and unknown measurement years retained as null in evidence. It is not built-up area or a cadastral/current-boundary claim. Validation includes 53 unit/HTTP tests, 41 isolated PostgreSQL tests, seven foundation checks and 216 real GET requests. Historical reports below retain their event-specific counts and earlier unit decisions.

## Earlier missing-information verification (2026-10-27, before land areas)

The [backed-up apply report](data/west-bank-missing-geography-apply.md) records 50 passing unit/HTTP tests, 39 passing PostgreSQL integration tests in disposable runner-created databases, seven passing performance foundation checks, and successful typecheck/build/test:typecheck/OpenAPI validation. Live API verification made 216 GET requests with database sessions default READ ONLY. All 33 IDs, governorates, descriptions, coordinates, existing non-null values, original sources and original neighbor rows survived. Post-apply dry-run proposes zero changes. All 33 land_area fields remain NULL; metric dunums and a clearly dated locality total-land scope are recommendations pending team approval, not an adopted API unit change.

## Earlier documentation-only handoff verification (2026-10-27, before this enrichment)

| Check run for this documentation update | Actual result |
| --- | --- |
| `npm.cmd run typecheck` | Passed; no emitted build files |
| `npm.cmd run test:typecheck` | Passed, including Prisma seed and integration-test TypeScript |
| `npm.cmd test` | 48 unit/HTTP tests passed; zero failures/skips |
| `npm.cmd run docs:validate` | OpenAPI 3.0.3 valid, all 15 operations and local references checked |
| `npm.cmd run perf:validate` | Seven foundation tests passed; no k6 benchmark executed |
| Documentation consistency | Relative file links resolve; counts and current IDs match existing manifests and the completed apply report |
| `git diff --check` | Passed |

Only this checklist and the design document changed. No database connection, seed application, schema/migration change, ID change or teammate-module edit was performed. Build and PostgreSQL integration tests were not rerun for documentation-only edits; the completed implementation report records a successful build and 38 isolated integration tests. Those prior results are labeled historical rather than claimed as fresh execution. The earlier handoff's owner assignments, operations and security boundaries remain applicable, with the governorate-field decision clarified here.

## Recorded QA run (2026-10-25)

| Command | Observed result |
| --- | --- |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run build` | Passed |
| `npm.cmd run test:typecheck` | Passed, including the seed script |
| `npm.cmd test` | 31 passed, 0 failed, 0 skipped |
| `npm.cmd run test:integration` | 12 passed (parent test plus 11 subtests), 0 failed, 0 skipped; disposable database cleanup exited successfully |
| `npm.cmd run docs:validate` | Valid OpenAPI 3.0.3, 15 operations, resolved references, unique operation IDs |
| `git diff --check` | Passed; Git may print LF/CRLF conversion notices on Windows |
| `npm.cmd audit --json` | Reported 0 vulnerabilities in the installed dependency tree at review time |

QA fixed silently ignored village-create fields, overflowing village IDs/administrative references and oversized JSON misclassified as 500. The dependency review identified a high-severity body-parser advisory in the original tree. A scoped compatible update changed body-parser 2.3.0 -> 2.4.0 and its required qs 6.16.0 -> 6.16.1; the runtime direct dependency versions stayed unchanged. OpenAPI tooling was added only as development dependencies. This is not a claim of complete application security certification.

Execution environment: Windows PowerShell, Node 24.18.0, PostgreSQL integration tests against a new randomly named database. The sandbox prevented the initial tooling download/audit request, so network tooling and tsx tests used approved execution outside that sandbox. A temporary blocked download was stopped and retried; no skipped or failed execution was counted as a passing test.

The feature branch was preserved. No development records, existing migrations, generated client, environment files, other feature modules, commits or remote branches were changed by this batch.

## CI and performance foundation follow-up (2026-10-25)

Historical record from before k6 installation; see the later performance investigation and final review for current results.

The earlier QA record above describes the preceding batch. This follow-up adds [CI documentation](villages-geography-ci.md), [performance instructions](../tests/performance/README.md) and [analysis with unmeasured metrics explicitly marked](villages-geography-performance.md). It changes no API behavior or Prisma migration.

The k6 script covers list, search, detail and geography reads, with per-endpoint average/p95 latency, request rate and semantic error rate, plus saved raw/summary artifacts when k6 actually runs. It restricts the target to a runner-created loopback server and creates/drops only a newly named database. The runner does not read local .env or fall back to DATABASE_URL. Its five offline checks cover unsafe targets/load, database ownership, secret/output environment filtering, summaries, ES module syntax and CI structure.

A dedicated PostgreSQL 17 container was used to validate synthetic fixture setup, four preflight reads, estimated query plans and cleanup. k6 was absent (including no local k6 image); perf:read correctly exited nonzero before starting a benchmark. This missing-tool execution was not counted as a passing load test. There are no measured benchmark averages, percentiles, throughput/error rates or before/after performance gains.

The original 43 tests remain the functional regression gate. The five new offline foundation checks are separate under perf:validate. A real hosted Actions result, an executed k6 baseline and the authenticated write-load requirement remain pending. No production service is targeted and no production index was changed.

Final local verification for this follow-up: typecheck, build, test:typecheck, docs:validate and git diff --check passed; npm test passed all 31 unit/HTTP tests and test:integration passed all 12 PostgreSQL tests with zero failures/skips. The integration run used the separate temporary PostgreSQL container rather than the development server. perf:validate passed all five foundation checks. perf:smoke passed four preflight reads and database cleanup. perf:read exited nonzero because k6 was unavailable, so there is no successful load-test result. The invocation-specific PostgreSQL container/network were removed after verification. No commit or push was performed.

## Final review follow-up (2026-10-25)

The [performance report](villages-geography-performance.md) now records the real original baseline, three 2-VU/30-second repeats (696 repeated requests, 0% errors), captured Prisma SQL and 100 actual EXPLAIN ANALYZE plans. No capacity-limiting bottleneck or justified optimization was demonstrated. Authenticated write testing is still dependent on Aya's real auth/audit integration. No k6 benchmark was repeated during final review.

One confirmed module-local router defect was fixed: the development geography loopback guard intercepted unrelated write routes under /api/v1. It is now attached only to the six geography mutations, preserving the same development/loopback requirements. A regression reproduced the sibling-route 403 before the correction and verifies remote denial/local success for all six operations afterward. This guard does not secure existing village POST/PATCH.

Fresh verification: typecheck, build, test:typecheck and docs:validate passed; 32 unit/HTTP tests, 12 isolated PostgreSQL tests and seven performance foundation tests passed with zero failures/skips. The integration runner used a new database on the dedicated 127.0.0.1:55437 service, not development port 5433; post-run catalog count was zero and only the invocation-specific container/network were removed. Final git diff --check passed. The 43 original functional tests are preserved, with one new regression (44 functional tests; 51 including foundation checks).

Security, partial features, course-rubric gaps and exact Aya/Alaa/Zakia/shared tasks are classified in the final review and handoff. No development data, shared Prisma schema/migrations, teammate module, commit, push or merge was changed.
