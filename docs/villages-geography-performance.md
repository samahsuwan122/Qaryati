# Village & Geography performance analysis

Review date: 2026-10-25. This is the initial read-testing foundation, not a performance acceptance certificate. [Reproduction instructions and output files](../tests/performance/README.md) and [pending authenticated-write strategy](../tests/performance/AUTHENTICATED-WRITES.md) accompany it.

## Actual baseline availability

Native k6 was not available in PATH, and a read-only check found no local grafana/k6 image. No load generator was installed or image downloaded. `perf:read` correctly refused the unavailable tool before creating a benchmark database; its nonzero result is an availability limitation, not a passing benchmark. Therefore no average/p95 HTTP latency, throughput, load error rate or before/after performance improvement was obtained.

| Endpoint | Average | p95 | Requests/second | Load error rate |
| --- | --- | --- | --- | --- |
| GET /villages | Not measured | Not measured | Not measured | Not measured |
| GET /villages?search=... | Not measured | Not measured | Not measured | Not measured |
| GET /villages/:id | Not measured | Not measured | Not measured | Not measured |
| GET /villages/:id/geography | Not measured | Not measured | Not measured | Not measured |

The four fixture preflight reads passed on a dedicated Docker PostgreSQL 17.11 service, Node 24.18.0 on Windows, with 1,000 synthetic villages, 2,000 names, 999 relations and four areas. The temporary database was dropped successfully. This verifies setup and response contents, not latency or capacity. Container limits: 1 CPU, 768 MB RAM, 512 MB PostgreSQL tmpfs. Local artifacts are ignored under tests/performance/results; they contain metadata with benchmarkExecuted=false and cleanupComplete=true, plus estimated query plans. The smoke experiment has no metrics.json/summary.json and cannot be used as a load baseline.

## Query and index review

The actual repositories use:

- Village page: one filtered findMany plus count in a Prisma transaction, with bounded limit/offset. Current-name search is OR across case-insensitive substring matches on name_ar/name_en. Sorting supports ID or name plus ID tie breaker.
- Village detail: findUnique on the primary key.
- Geography: one nested findUnique including area, names and both relation directions with village identities; Prisma can issue multiple batched SQL queries. There is no per-neighbor application loop, but response work grows with relationship/name count.

Existing indexes inspected in the schema/migration and test database: Villages primary key and administrative_area_id; Village_Names primary key, village_id and source_id; Village_Relations primary key, ordered pair unique index, related_village_id and unordered expression unique pair; Administrative_Areas primary key and parent_id. No migration, production index or repository query was modified for this foundation.

Representative SQL was EXPLAINed after ANALYZE **only in the disposable database**. This is estimated planning, without ANALYZE execution timings, and is not an exact trace of Prisma-generated SQL:

| Representative query | Observed planner node types |
| --- | --- |
| First ID-sorted page | Limit -> Index Scan |
| Substring name-search page | Limit -> Sort -> Seq Scan |
| Matching search count | Aggregate -> Seq Scan |
| Village primary-key detail | Index Scan |
| Names for one village, ordered by ID | Sort -> Bitmap Heap Scan -> Bitmap Index Scan |
| Either-direction relations | Bitmap Heap Scan -> BitmapOr -> Bitmap Index Scan branches |

These observed plans establish access choices on this fixture, **not** a measured bottleneck ranking. A sequential scan on 1,000 rows can be an appropriate optimizer choice. Current indexes do not directly accelerate arbitrary `%term%` substring matching, and exact counts can still scan the matches/table. Deep offset pages may visit skipped rows, and unpaginated child collections can enlarge geography responses. Those are code/plan-based risks, not observed production slowdowns.

## Proposed optimization experiments

1. Establish repeated k6 baselines first, with identical fixture/load/environment and saved outputs. Capture actual representative Prisma SQL/query counts on the isolated environment before attributing latency to a particular query.
2. If search dominates, propose reviewed pg_trgm GIN indexes on both searched name fields. Check extension availability, Arabic/English selectivity, index size, build cost and write overhead. Compare query plans and real repeated before/after results; smaller datasets may see no benefit. Do not add this shared migration without review.
3. If name sorting/deep pagination dominates, investigate an appropriate name+ID index or an agreed keyset-pagination API. Cursor behavior would be a contract decision, not an automatic drop-in change.
4. If geography grows large, measure actual relation query count, response size, serialization and memory; propose bounded child collections/pagination through an agreed API revision. Preserve current responses until then.
5. Consider count-caching/approximation or snapshot isolation only with agreed correctness and invalidation requirements; they are not part of this benchmark foundation.

No optimization was applied and no before/after numbers exist. A future comparison must record the same machine/resources, versions, fixture distribution, load, cache state, repeated-run variability, error rates and exact code/index difference. Do not call proposed indexes a demonstrated improvement.

## Course status

Functional CI and a reproducible bounded read-load harness are prepared. An executed k6 read baseline and an authenticated write-load test remain outstanding. Write testing requires the real users-auth mechanism, test identities, permissions, token/session lifecycle and audit coordination. Development flags, made-up tokens and disabling security are not acceptable substitutes.
