# Village & Geography requirements checklist

Review date: 2026-10-25. Scope: `feature/villages-geography`, this module only. This is a traceable implementation checklist, not a claim of instructor acceptance. No complete course rubric was supplied; rubric-specific grading and project-wide requirements still need confirmation.

Latest assessment: [final review with COMPLETE/PARTIAL/MISSING/TEAM DEPENDENCY evidence](villages-geography-final-review.md) and [owner-specific integration handoff](villages-geography-integration-handoff.md). Historical QA/foundation records below describe earlier batches; their missing-k6/hosted-run statements do not override the later evidence. Unauthenticated production village POST/PATCH remains a release blocker.

Pilot update (2026-10-26): [PCBS-backed West Bank dataset and safe seed](villages-geography-pilot-dataset.md) supersedes the original four-identity seed. The target is 11 governorates / 33 selected localities; seed:pilot now defaults to READ ONLY dry-run and requires an explicit guarded PILOT_DATABASE_URL. Actual dry-run found 2/4, proposes 9/29, and made no changes. Application remains deferred. Fresh checks: 36 unit/HTTP, 14 integration and seven foundation checks passed; see the dated pilot report for details.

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
| Existing source support | VillageName.source_id -> Source; validated references; source ID returned by name/geography reads | Integration tests check reference persistence and ON DELETE SET NULL |
| Optional non-destructive pilot seed | `prisma/seed-pilot.ts`, `prisma/pilot/west-bank.ts`, PCBS dataset; default READ ONLY and explicit guarded apply, transactional table lock | Repeat/concurrent seed, rollback and conflict tests only in disposable database; actual 2/4 dry-run preserved real rows; apply deferred |
| Reproducible isolated database tests | `tests/run-integration.cjs` | New random database + original migration + finally cleanup; no reset of development DB |
| Importable API specification | `docs/api/villages-geography.openapi.yaml`, all 15 operations | `npm.cmd run docs:validate`: YAML syntax/duplicate keys, OpenAPI schema/references and operation IDs |
| Engineering/provenance decisions | `docs/villages-geography-design.md`, `docs/adr/0001-village-geography-integrity-and-provenance.md` | Source/schema/route cross-check; remaining proposals explicitly labeled |
| CI workflow foundation | `.github/workflows/villages-geography-ci.yml`; PR, feature-push, manual and reusable triggers | YAML/permission/context/required-step checks in `npm.cmd run perf:validate`; user reported two green hosted checks, not independently retrieved in final review |
| Bounded reproducible read-load evidence | `tests/performance/read.k6.js`, `read-config.mjs`, `run-read.cjs`, fixture and dedicated PostgreSQL compose | Seven foundation checks; original k6 baseline plus three repeats, actual SQL and EXPLAIN ANALYZE in performance report/retained JSON |

## Partially completed requirements

| Area | Present | Remaining |
| --- | --- | --- |
| Provenance | Optional FK for additional names; Source metadata model | Direct evidence for coordinates, name origin, area, elevation and relations; shared claim model proposal only |
| Production write security | New name/neighbor writes fail closed outside development; conditional village DELETE disabled in production | Village POST/PATCH currently has no auth guard; shared role-based authorization and audit attribution required |
| Integrity across external writers | Database pair/FK/range constraints; parent-lock name duplicate protection in this API | Database-wide normalized name uniqueness and duplicate reconciliation need team approval |
| API error consistency | Structured new errors and DB failures; detailed village body-validation errors | Legacy message-only village path/query/missing/deletion errors preserved for compatibility; shared migration pending |
| Village identity | Current names and administrative references stored; optional pilot identities | No automatic merge by current name; homonyms and conflicts require review |
| Performance | Indexed FKs/pairs, bounded pages, nested geography read; actual repeated k6 read metrics and EXPLAIN ANALYZE | No demonstrated capacity bottleneck or optimization/before-after; authenticated write load, representative scale/SLO and project-wide acceptance remain outstanding |
| CI execution | Reusable workflow with Node 24, locked install, generated client and isolated PostgreSQL checks; user-reported hosted success | Hosted logs/required-check configuration were not independently reviewed; branch protection remains repository-admin work |
| Course alignment | Feature-to-code/test mapping in this checklist | Actual instructor rubric, minimum coverage target and required ADR count have not been provided |

## Other team members' responsibilities

- **users-auth:** authentication, roles, permission checks, caller/reviewer identity, audit logging and production write integration. Schema presence alone does not prove these are implemented.
- **integrations:** external API clients, validation/reconciliation of imported data and source acquisition. No external integration completion is claimed.
- **population, history-heritage, agriculture and facilities:** their feature logic and endpoint tests. Their source FKs were inspected only to understand the shared provenance model; their modules were not changed.
- **Shared deployment/infrastructure ownership:** application deployment/CD, production configuration, database privileges/backups and operational monitoring. This module now supplies a functional CI workflow and an optional isolated benchmark database container; neither establishes a tested production deployment.

## Open integration dependencies

1. Agree how users-auth middleware will wrap village POST/PATCH and replace the local name/neighbor write gate without changing read contracts.
2. Agree edit/delete permissions, deletion restrictions and shared audit event ownership; do not create a second audit module.
3. Agree Source read/lifecycle ownership and reference retention. ON DELETE SET NULL is current database behavior, not a complete evidence retention policy.
4. Approve provenance schema changes through the shared ERD and migration process before implementation.
5. Decide when to unify response errors and whether a shared OpenAPI document will reference this module specification.
6. Complete the real users-auth/permission/audit contract before implementing the [authenticated write-load scenario](../tests/performance/AUTHENTICATED-WRITES.md). Do not use development flags or fabricated credentials as substitutes.
7. Use the recorded repeated read baselines and agree SLOs, representative datasets and write budgets before treating provisional thresholds as course acceptance criteria. Review any proposed search indexes through the shared migration process.

## Instructor/team decisions still needed

- Authoritative course rubric, evidence format, project-wide ADR requirements and acceptance criteria.
- Geographic measurement units and distance method; relation/name/language vocabularies.
- How to represent towns/cities outside Villages, uncertain claims, conflicting evidence and verification/reviewer status.
- Whether governorate_id must refer exclusively to governorate areas; current API accepts any existing AdministrativeArea.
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

The integration role needs CREATEDB; alternatively supply a local TEST_ADMIN_DATABASE_URL. Do not commit connection strings. The tests assert the runner-created random database name before any database-changing fixture work.

The OpenAPI file is structurally validated locally. Import it as an OpenAPI 3.0 file in Apidog; no live Apidog workspace import or publication was performed. Authentication, external integration, authenticated write load and production Docker deployment are not marked complete. Bounded isolated read-load evidence is now recorded separately.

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
