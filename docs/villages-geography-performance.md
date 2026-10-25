# Village & Geography performance analysis

Review date: 2026-10-25. Includes the first executed k6 read baseline below; this is not a performance acceptance certificate. [Reproduction instructions and output files](../tests/performance/README.md) and [pending authenticated-write strategy](../tests/performance/AUTHENTICATED-WRITES.md) accompany it.

## First actual read baseline — 2026-10-25

`npm.cmd run perf:read` completed successfully with native **k6.exe v2.2.0** (commit 00a9a1b7f5), exit code 0. The previous foundation review had only a smoke test because k6 was unavailable then; those earlier smoke results were not a load baseline. The measurements in this section supersede that availability limitation.

### Environment and isolation

- Source commit: `88f7ed34a4513770fdaaf2c98f9f466542ac0e2b`; working tree was clean when measurement started. No application code, query, index or migration changed for this run.
- Windows 10.0.26300, Node v24.18.0, Intel Core i7-10510U, 8 logical CPUs; Docker Desktop server 29.9.2.
- Dedicated Compose configuration: `tests/performance/compose.yaml`, invocation-only project `qaryati-perf-run-20261025-b7e4`, image `postgres:17`, PostgreSQL 17.11. Verified host binding **127.0.0.1:55437 -> container 5432**, 1 CPU and 768 MB RAM; PostgreSQL storage used the configured 512 MB tmpfs.
- Explicit administrative connection: host `127.0.0.1`, port `55437`, database `postgres`, role `qaryati_perf`. This was verified against the newly created container before benchmark database operations. The local .env/DATABASE_URL was not used as the benchmark connection.
- The runner created and used **`qaryati_perf_0990ec07c71aa1e4`** exclusively for synthetic data. Its actual name was confirmed by a read-only catalog query inside that dedicated container while the benchmark ran. The built API used this new database and an OS-assigned loopback HTTP port.
- Fixture version 1: 4 synthetic areas, 1,000 villages, 2,000 names, 999 chain relationships; no real village records, coordinates, distances or sources. Four preflight reads passed before measurement.

Configured load was **2 VUs for 30 seconds**, with four sequential GETs followed by a one-second pause per iteration. k6 recorded **30.525869 seconds**, including graceful completion, **56 completed iterations**, and **0 interrupted iterations**. This is the existing bounded, closed, warm-start workload. Its self-pacing limits observed throughput; it is not a saturation/capacity test.

### Measured results

All paths below start with `/api/v1`. Durations are HTTP response timings in milliseconds. Rates use the full k6 measurement duration. Displayed values are rounded; local JSON artifacts retain full precision. The aggregate p95 comes from all request samples, not an average of endpoint percentiles.

| Endpoint | Average (ms) | p95 (ms) | Requests/second | Error rate | Total requests |
| --- | ---: | ---: | ---: | ---: | ---: |
| GET /villages?page=1&limit=10 | 23.76 | 34.36 | 1.8345 | 0% | 56 |
| GET /villages?search=Synthetic%20Village%2000&sort=name_en&order=asc&page=1&limit=10 | 32.99 | 52.93 | 1.8345 | 0% | 56 |
| GET /villages/:id | 6.88 | 11.18 | 1.8345 | 0% | 56 |
| GET /villages/:id/geography | 22.50 | 41.88 | 1.8345 | 0% | 56 |
| **All measured requests** | **21.53** | **48.18** | **7.3380** | **0%** | **224** |

Both built-in HTTP failure rate and custom semantic error rate were **0**. All **224 response checks passed**, and all **12 provisional threshold conditions passed** (samples present, zero errors and endpoint p95 below 1,000 ms). Maximum observed aggregate HTTP duration was **96.78 ms**. The four Node preflight requests are excluded from these 224 measured requests. Passing these provisional guards is not evidence of meeting an approved production/course SLO.

### Configuration issue and exact run settings

The reported missing PERF_ADMIN_DATABASE_URL message is an intentional safety guard: the runner requires an explicit dedicated administrative URL. It must not be fixed by reading the local .env or falling back to the development database. In the agent's inherited Windows session, k6 was installed at `C:\Program Files\k6\k6.exe` but not yet visible in PATH. A process-local PATH prefix resolved that environment issue; no registry/global PATH, application code or safety check was changed.

From the repository root, after starting and verifying the dedicated Compose service:

```powershell
$env:Path='C:\Program Files\k6;' + $env:Path
$env:PERF_ADMIN_DATABASE_URL='postgresql://qaryati_perf:qaryati_perf_only@127.0.0.1:55437/postgres'
$env:PERF_VUS='2'
$env:PERF_SECONDS='30'
$env:PERF_RAW='true'
npm.cmd run perf:read
```

The URL contains only the existing published, disposable Compose test credentials. Environment settings apply to that process/session, not to other already-open IDE terminals. Every repeat run must use its own new runner-created database. Do not connect to the deleted database named in this execution record.

### Evidence and cleanup

Local evidence is retained, Git-ignored, in `tests/performance/results/2026-10-25T19-36-37-706Z-e6e502/`: `summary.json`, `metrics.json`, `timeseries.json`, `environment.json`, `query-plans.json` and `server.log`. Harness timestamps are `2026-10-25T19:36:37.712Z` to `2026-10-25T19:37:11.941Z` (UTC); they include setup/cleanup and are distinct from the k6 measurement duration. Metadata records benchmarkExecuted=true, k6ExitCode=0 and cleanupComplete=true. These ignored artifacts are local evidence, not automatically distributed with a clone of the repository.

After the runner completed, a read-only catalog query confirmed **zero databases named `qaryati_perf_0990ec07c71aa1e4`** remained. Only the invocation's `qaryati-perf-run-20261025-b7e4` container and network were then removed using Compose down. No development database or pre-existing container was reused, modified or removed; measurement artifacts were retained. Build and all five performance-foundation checks passed before the benchmark.

## Interpretation and measurable bottleneck limits

Search was the slowest observed endpoint in this run: average **32.99 ms**, p95 **52.93 ms**, compared with detail at **6.88 ms** average and **11.18 ms** p95. The representative search page/count plans below use sequential scans, making search the first candidate for deeper profiling. This does **not** prove those scans dominate actual end-to-end time: no per-query execution timings, CPU saturation or connection-pool wait measurements were captured.

No capacity-limiting bottleneck was demonstrated at this load. There were no measured request errors and all provisional thresholds passed. A single 30-second run with 56 samples per endpoint on a small synthetic dataset cannot establish a stable performance ranking, production capacity or improvement. Repeat the identical workload and capture actual Prisma SQL timings before considering a reviewed optimization.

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

1. Repeat the first k6 baseline above with identical fixture/load/environment and saved outputs. Capture actual representative Prisma SQL/query counts on the isolated environment before attributing latency to a particular query.
2. If search dominates, propose reviewed pg_trgm GIN indexes on both searched name fields. Check extension availability, Arabic/English selectivity, index size, build cost and write overhead. Compare query plans and real repeated before/after results; smaller datasets may see no benefit. Do not add this shared migration without review.
3. If name sorting/deep pagination dominates, investigate an appropriate name+ID index or an agreed keyset-pagination API. Cursor behavior would be a contract decision, not an automatic drop-in change.
4. If geography grows large, measure actual relation query count, response size, serialization and memory; propose bounded child collections/pagination through an agreed API revision. Preserve current responses until then.
5. Consider count-caching/approximation or snapshot isolation only with agreed correctness and invalidation requirements; they are not part of this benchmark foundation.

No optimization was applied and no before/after comparison exists. The measurements above are a single initial baseline, not an improvement result. A future comparison must record the same machine/resources, versions, fixture distribution, load, cache state, repeated-run variability, error rates and exact code/index difference. Do not call proposed indexes a demonstrated improvement.

## Course status

The first bounded k6 read baseline has now been executed and recorded. The user reports both GitHub Actions checks have passed; that hosted result was not independently re-fetched during this benchmark task. Repeated read experiments and an authenticated write-load test remain outstanding. Write testing requires the real users-auth mechanism, test identities, permissions, token/session lifecycle and audit coordination. Development flags, made-up tokens and disabling security are not acceptable substitutes.
