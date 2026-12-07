# Village & Geography performance analysis

Original read-analysis review: 2026-10-25. Authenticated-write comparison added: 2026-12-04. This is not a performance acceptance certificate. [Reproduction instructions and output files](../tests/performance/README.md) and the [authenticated-write report](../tests/performance/AUTHENTICATED-WRITES.md) accompany it.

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

## Interpretation of the original single run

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

1. The three repeated baselines and actual-SQL investigation below are now available. Additional randomized/repeated diagnostics and an approved representative larger dataset remain prerequisites for a stronger optimization decision.
2. If search dominates, propose reviewed pg_trgm GIN indexes on both searched name fields. Check extension availability, Arabic/English selectivity, index size, build cost and write overhead. Compare query plans and real repeated before/after results; smaller datasets may see no benefit. Do not add this shared migration without review.
3. If name sorting/deep pagination dominates, investigate an appropriate name+ID index or an agreed keyset-pagination API. Cursor behavior would be a contract decision, not an automatic drop-in change.
4. If geography grows large, measure actual relation query count, response size, serialization and memory; propose bounded child collections/pagination through an agreed API revision. Preserve current responses until then.
5. Consider count-caching/approximation or snapshot isolation only with agreed correctness and invalidation requirements; they are not part of this benchmark foundation.

No read-query optimization was applied in the read investigation summarized here, and those read measurements are not a read before/after comparison. The write-path optimization and its separate comparison are documented in the authenticated-write section at the end of this report. Do not treat the write results as evidence about read-query performance.

## Course status

The bounded read baseline and three read repetitions have been executed and recorded. The user reports both GitHub Actions checks have passed; that hosted result was not independently re-fetched during this investigation. An authenticated write before/after comparison has since been completed and is recorded below. Larger-data/capacity studies and repeated write comparisons remain outstanding. Development flags, made-up tokens and disabling security are not acceptable substitutes.

## Repeated investigation: protocol and evidence

Three **new** k6 runs were executed sequentially, in addition to the historical baseline above. The real source revision was `291de9eb1cf0686173101a43e9f49cb3b16f2a54`; each run's metadata recorded a clean working tree. A comparison with the original baseline revision found no differences in application source, schema, dependency lockfile, fixture, k6 script or existing read runner. Thus differences below are **not optimization gains**.

The same native k6 2.2.0, Node 24.18.0, PostgreSQL 17.11, host machine, 2 VUs, 30-second configured duration, one-second pauses and fixture version 1 were used. The invocation-only Compose project `qaryati-perf-investigate-20261025-f4c8` was checked before use: 127.0.0.1:55437 -> container 5432, 1 CPU, 768 MB RAM, configured tmpfs. No existing listener/container occupied the port. Explicit PERF_ADMIN_DATABASE_URL used only this dedicated service's administrative postgres database. No local .env connection or development database was used.

Every run created/dropped its own guarded random database with 4 areas, 1,000 villages, 2,000 names and 999 relationships. Names, IDs, topology and counts were equivalent; fixture timestamps naturally differed. Each fresh API had the same four preflight reads. The databases were newly created, but loading and ANALYZE already warmed data pages: these are not disk-cold measurements. Builds, regression tests and the instrumented diagnostic were kept outside the three k6 runs; no explicit OS-cache flush, CPU-affinity control or host-wide quiescence was imposed.

### Actual measurements of each run

HTTP durations are milliseconds; rates use actual k6 wall duration including graceful completion. Four preflight requests per run are excluded. Every run completed 58 iterations, 232 measured requests, 232 successful response checks, zero interrupted iterations and all 12 provisional threshold conditions. Each endpoint received 58 requests with zero HTTP/semantic errors.

| New run | Actual duration (s) | Overall average (ms) | Overall p95 (ms) | Requests/s | Error rate | Requests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| R1 | 30.723083 | 13.8153 | 29.5320 | 7.5513 | 0% | 232 |
| R2 | 30.598752 | 13.2124 | 30.1330 | 7.5820 | 0% | 232 |
| R3 | 30.945761 | 15.9238 | 34.6854 | 7.4970 | 0% | 232 |

| Endpoint | R1 avg / p95 (ms) | R2 avg / p95 (ms) | R3 avg / p95 (ms) |
| --- | ---: | ---: | ---: |
| List, page 1 / limit 10 | 14.4781 / 22.2310 | 14.7564 / 22.7815 | 17.3950 / 42.0728 |
| English search, name_en ascending | 19.2389 / 30.3313 | 19.1465 / 36.7559 | 24.3267 / 38.6432 |
| Detail by ID | 4.5753 / 7.9558 | 4.6031 / 8.2989 | 5.5530 / 11.2200 |
| Geography by ID | 16.9690 / 52.6623 | 14.3436 / 30.9156 | 16.4204 / 32.7015 |

The per-endpoint throughput was 1.8878, 1.8955 and 1.8742 requests/s respectively in R1/R2/R3. Total new measured traffic was **696 requests**, all HTTP 200. The original 224-request baseline is retained separately and is not silently replaced or pooled into this repeat sample.

### Run-to-run variation

These are descriptive statistics over **three run-level values**, using sample standard deviation (n-1). The mean of three p95 values is not the pooled percentile of all request samples, and three runs do not provide a strong significance or production-capacity claim.

| Run-level statistic | Minimum | Maximum | Mean | Sample SD | CV |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overall average (ms) | 13.2124 | 15.9238 | 14.3172 | 1.4237 | 9.94% |
| Overall p95 (ms) | 29.5320 | 34.6854 | 31.4501 | 2.8179 | 8.96% |
| Search average (ms) | 19.1465 | 24.3267 | 20.9040 | 2.9645 | 14.18% |
| Search p95 (ms) | 30.3313 | 38.6432 | 35.2435 | 4.3575 | 12.36% |
| Throughput (requests/s) | 7.4970 | 7.5820 | 7.5434 | 0.0431 | 0.57% |

The original overall average/p95 were 21.53/48.18 ms and search average/p95 were 32.99/52.93 ms. Lower repeated values with unchanged code demonstrate why a single earlier run must not be treated as an optimization control. Search had the largest average in each repetition, but its p95 was not uniformly worst: R1 geography p95 was 52.66 ms. Tail ranking and host scheduling were variable. Fixed sleeps explain the narrow throughput range; approximately 7.5 requests/s is achieved workload throughput, not the server's maximum capacity.

## Actual Prisma query and PostgreSQL execution investigation

The separate `npm.cmd run perf:profile` command created **qaryati_perf_d567fcca315cda93** on the same dedicated service, used the identical fixture, then deleted it. It ran only after the three k6 runs. The real compiled Express -> controller -> service -> repository -> Prisma chain handled every diagnostic HTTP request. Test-process-only wrappers observed pg Client.query and Pool.connect without replacing the actual database or changing SQL/arguments/results; both Promise/callback paths and restoration are covered by offline checks. No production source/logger/adapter was modified.

The diagnostic budget was 131 serial HTTP reads: one first-use request, ten fixed cases with three excluded warm-ups and ten measured calls each. It then replayed each case's two captured SELECT statements five times using **EXPLAIN (ANALYZE, BUFFERS, VERBOSE, SETTINGS, FORMAT JSON)**: 100 executed plans. Only captured single SELECTs were allowed, inside BEGIN READ ONLY with a 5-second statement timeout and 1-second lock timeout. Plan execution took place solely in the owned test database, without adding/changing indexes or application rows.

The default template used by these new databases was checked as UTF8 / en_US.utf8 collation and ctype. This matters for name sorting; it is not a tested Arabic-specific collation policy. Every fixture row has both a current Arabic and English name. Null English names, diacritics, Arabic spelling equivalence and production name distributions were not performance-tested here.

### Actual SQL shape and API semantics

Each measured page request emitted exactly **four serial driver calls**: BEGIN, page SELECT, count SELECT and COMMIT, with one pool acquisition. The actual page projection includes all 13 Village scalar columns, including timestamps later omitted from the response. Captured SQL and complete bound parameters are retained in the evidence snapshot; the following reproduces the observed English page query with whitespace formatting only:

```sql
SELECT "public"."Villages"."id", "public"."Villages"."name_ar",
       "public"."Villages"."name_en", "public"."Villages"."name_origin",
       "public"."Villages"."administrative_area_id", "public"."Villages"."description",
       "public"."Villages"."local_administration", "public"."Villages"."latitude",
       "public"."Villages"."longitude", "public"."Villages"."elevation",
       "public"."Villages"."land_area", "public"."Villages"."created_at",
       "public"."Villages"."updated_at"
FROM "public"."Villages"
WHERE ("public"."Villages"."name_ar" ILIKE ('%' || $1 || '%')
    OR "public"."Villages"."name_en" ILIKE ('%' || $2 || '%'))
ORDER BY "public"."Villages"."name_en" ASC, "public"."Villages"."id" ASC
LIMIT $3 OFFSET $4
```

Bound values were `["Synthetic Village 00", "Synthetic Village 00", "10", "0"]`. The observed count query was:

```sql
SELECT COUNT(*) AS "_count$_all" FROM (
  SELECT "public"."Villages"."id" FROM "public"."Villages"
  WHERE ("public"."Villages"."name_ar" ILIKE ('%' || $1 || '%')
      OR "public"."Villages"."name_en" ILIKE ('%' || $2 || '%'))
  OFFSET $3
) AS "sub"
```

Its values were `["Synthetic Village 00", "Synthetic Village 00", "0"]`; count does not inherit the requested page offset or page limit. Services trim the search term. The repository combines the current Arabic/English contains predicates with OR, adds the optional administrative-area equality with AND, and maps name sorts to name + ID tie breaker. Current-name search does not query Village_Names. English lowercase matched the same 99 records; Arabic substring `قرية اختبار 1` matched 112 records. Additional-name-only text produced no matches as expected from the current contract. No transliteration, diacritic normalization or new search semantics were introduced.

### Measured plans and costs

Execution times below are actual PostgreSQL **Execution Time** averages from five EXPLAIN ANALYZE executions of each captured SELECT, not planner cost units or HTTP latency. The JSON evidence also retains all five planning/execution samples, their ranges and an actual plan tree. Instrumentation itself adds overhead, and the fixed case order makes cross-case timing comparisons exploratory.

| Diagnostic case | Matching rows | Page execution avg (ms) | Count execution avg (ms) | Actual page plan |
| --- | ---: | ---: | ---: | --- |
| English, name_en sort, page 1 | 99 | 4.2936 | 3.7402 | Limit -> top-N Sort -> Seq Scan |
| Same term in lowercase | 99 | 3.7732 | 3.2584 | Limit -> top-N Sort -> Seq Scan |
| English + one governorate | 25 | 1.2958 | 0.8528 | Limit -> top-N Sort -> Bitmap Heap/Index Scan |
| English, page 10 / offset 90 | 99 | 3.5686 | 2.9544 | Limit -> quicksort -> Seq Scan |
| English, ID sort | 99 | 0.1030 | 2.8522 | Limit -> Villages_pkey Index Scan |
| Arabic selective substring | 112 | 3.0644 | 3.6492 | Limit -> top-N Sort -> Seq Scan |
| Arabic broad substring, page 1 | 1,000 | 2.9470 | 1.6012 | Limit -> top-N Sort -> Seq Scan |
| Arabic broad substring, page 100 / offset 990 | 1,000 | 11.9576 | 1.6382 | Limit -> quicksort -> Seq Scan |
| No match | 0 | 2.9128 | 2.9930 | Limit -> Sort -> Seq Scan |
| Additional-name-only term | 0 | 3.4118 | 2.7652 | Limit -> Sort -> Seq Scan |

English page execution ranged 3.489..5.367 ms; count ranged 3.258..4.790 ms. Their mean planning times were 0.7962 and 0.6434 ms respectively, separately reported by PostgreSQL. The English sequential scans each examined 1,000 rows, returned 99 and removed 901; page sorting used top-N heapsort (26 kB), returning 10. The count used Aggregate -> Seq Scan, without sorting.

The filtered case actually used Villages_administrative_area_id_idx: Bitmap Index Scan returned 250 candidate rows, the heap scan kept 25 matching the substring and removed 225. This demonstrates the existing FK index is useful for selective area filtering; it does not accelerate arbitrary contains matching itself.

The Arabic selective scan returned 112 and removed 888. For the broad Arabic query, page 1 used top-N heapsort (27 kB); page 100 sorted all 1,000 rows using quicksort (157 kB), then skipped 990. That is measurable extra work in the **diagnostic deep-page case**, which is absent from the k6 page-1 workload. English page-10 timing being lower than its page-1 timing is not proof of an improvement: fixed ordering, warm-up and scheduler variation prevent that conclusion.

Across all 100 plans, root Shared Read Blocks and Temp Written Blocks were zero; pages were buffer hits and sorts did not spill. This was a warm, small, memory-resident fixture. No dedicated substring/trigram or name-sort index exists. Exact plans still support testing reviewed index ideas at larger scale, but neither a scan node nor a measurable deep-sort cost proves a capacity-limiting problem at this load.

### Separating layers without pretending to have a CPU breakdown

| Observation | Actual measurement | Interpretation limit |
| --- | --- | --- |
| Warm instrumented English HTTP read | 24.1154 ms mean including client JSON parsing; p95 38.1209 ms | Different experiment and timer boundaries from k6; do not substitute this for a k6 result. |
| Driver calls for the same ten warm reads | Mean sum 13.8323 ms: BEGIN 1.9741, page 5.4336, count 4.7330, COMMIT 1.6916 | Includes Docker/TCP/protocol/driver work, not server execution alone. |
| Warm pool acquisition | 0.1154 ms mean for English; all ten cases' means 0.0528..0.1154 ms | Serial diagnostic reuse; does not establish queueing behavior under larger load. |
| First-use request | 269.1408 ms including parsing; first pool acquisition 18.0926 ms | Cold application/lazy initialization/new connection; database pages had already been loaded/ANALYZEd. |
| Application module import | 196.6858 ms, measured before serving HTTP | Separate startup cost, not included in the first HTTP request's timer. |
| Five fresh pg connections | Connect 18.6410..29.6517 ms; first SELECT 1 2.3524..3.2105 ms | Same local test service; new-connection cost differs from reused-pool cost. |
| Twenty persistent-connection SELECT 1 calls | Mean 2.0911 ms, p95 2.4763 ms | Transport/protocol/client/control-query floor, not pure network latency. |

k6's overall mean HTTP waiting times were 13.5511, 13.0634 and 15.6481 ms for R1/R2/R3; mean HTTP connecting times were 0.0294, 0.0389 and 0 ms. Client-side HTTP connection establishment was not the main measured duration, but waiting includes application and database work. HTTP connecting time is **not** PostgreSQL connection time.

The difference between driver-sum and instrumented HTTP duration includes HTTP transport, validation, Prisma execution/mapping, scheduling, JSON serialization/parsing and the observer; it is not an isolated CPU measurement. Likewise, subtracting EXPLAIN times from a separate k6 run would not yield application CPU. No CPU flamegraph, load-time pool-queue trace, disk-cold series or saturation measurement was captured. The data demonstrates multiple costs, not a proven single dominant root cause.

The first-use diagnostic also includes the first Node fetch/Undici client path as well as lazy server/Prisma paths. Its 269.1408 ms must not be attributed entirely to API-server startup, SQL or connection establishment. No extra warm-up measurements were silently inserted into the three unmodified k6 runs.

## Decision: no application optimization justified in this batch

Search has reproducibly higher **average** latency than detail, and deep Arabic pagination has a measured sorting cost. However, there is no demonstrated search capacity/SLO bottleneck under this 2-VU, 1,000-row, self-paced workload. All 696 repeated requests succeeded and thresholds passed. Tail behavior varied, the database remained memory resident, and meaningful transport/transaction/application costs accompany millisecond SQL execution.

For the read workload, no module query rewrite, field-projection change, cache, new extension, index or shared migration was applied. Removing the transaction, combining count/page with raw SQL, changing sort order or adding indexes would introduce correctness/concurrency/write-cost tradeoffs without a measured acceptance problem here. The original and repeated read results are observations of unchanged read behavior; they are not a read optimization comparison. A separate write-path comparison is recorded below.

Next steps require an agreed SLO, randomized/repeated diagnostic case order and a representative larger dataset/selectivity/fanout; capture actual SQL timings and pool/CPU signals under an approved bounded workload. Only then consider a reviewed pg_trgm/name-order index or behavior-preserving query experiment. Changes to shared schema/indexes require team coordination. The write comparison below is a bounded local result, not a production-capacity finding.

## Reproduction, retained evidence and verification

Use the dedicated Compose setup and commands in [the benchmark README](../tests/performance/README.md). Repeat perf:read sequentially three times with PERF_VUS=2, PERF_SECONDS=30 and PERF_RAW=true, then run perf:profile separately. The profile creates another guarded random database; it does not connect to a database from an earlier completed run.

Local raw evidence directories (Git-ignored):

- R1: `tests/performance/results/2026-10-25T20-24-02-664Z-cb81de/`
- R2: `tests/performance/results/2026-10-25T20-24-38-411Z-c1058e/`
- R3: `tests/performance/results/2026-10-25T20-25-11-991Z-7c3dae/`
- Diagnostic: `tests/performance/results/profile-2026-10-25T20-27-02-096Z/search-profile.json`

The reviewed [JSON evidence snapshot](performance/villages-search-investigation-2026-10-25.json) retains per-run metrics, metadata, threshold outcomes, run-level variation, SHA-256 hashes of raw source artifacts, captured SQL/parameters, controls, and the first actual plan tree plus all five planning/execution samples per SELECT. The ignored diagnostic artifact retains all 100 full plans. Raw request counts and p95 values were cross-checked against k6 summaries. Synthetic parameters and database identities are retained; no credentials or local environment secrets are included.

All three run metadata files record cleanupComplete=true and k6ExitCode=0. The diagnostic records status=passed and cleanupComplete=true. After regression tests completed, a read-only catalog check found zero remaining qaryati_perf_* or qaryati_test_* databases on this dedicated container. Only its invocation-specific Compose container/network were then removed. No development data, teammate modules, existing migrations or application source were changed.

Verification passed: application typecheck, build, test/seed typecheck, 31 unit/HTTP tests, 12 isolated PostgreSQL integration tests, OpenAPI validation, seven performance-foundation checks, diagnostic JavaScript syntax checks and git diff --check. There were no failed/skipped regression tests. No commit, push or merge was performed.

Interpretation follows PostgreSQL's [EXPLAIN reference](https://www.postgresql.org/docs/17/sql-explain.html) and [plan-reading guidance](https://www.postgresql.org/docs/17/using-explain.html): ANALYZE executes statements and adds measurement overhead; cost units differ from time, and normal EXPLAIN execution timing does not measure client/network delivery.

## Authenticated village write benchmark: before and after — 2026-12-04

This comparison uses the exact local artifacts:

- Before: [`2026-12-04T11-10-55-615Z-0c5a8d`](../tests/performance/results/2026-12-04T11-10-55-615Z-0c5a8d/)
- After: [`2026-12-04T11-46-24-356Z-07d24c`](../tests/performance/results/2026-12-04T11-46-24-356Z-07d24c/)

### Environment and methodology

Both `environment.json` files record Windows 10 build 26300, Node v24.18.0, k6 2.2.0, an Intel Core i7-10510U host with 8 logical CPUs, 2 VUs and 30 configured seconds. The authenticated harness uses a dedicated loopback PostgreSQL test service, creates a random disposable benchmark database, loads the existing schema and synthetic fixtures, creates a synthetic Admin, and authenticates once through the real login route. Each measured iteration creates one uniquely named village and updates that same village. No project-database IDs are used. The environment artifacts intentionally omit connection strings and do not independently record the PostgreSQL container identity or exact benchmark database name; the isolation guarantee is therefore based on the harness configuration, not independently reconstructed from these artifacts.

The run is closed-workload and self-paced, with the configured per-iteration pause. Both runs completed 58 Create requests, 58 Update requests and 58 full cycles. Internal stage timers report 59 samples because the bounded create preflight adds one sample outside the 58 k6 POST requests. The stages are not additive: `transaction` contains the village insert and audit-log insert, while `serviceCreate` wraps the service operation and transaction.

### Before/after measurements

Latency improvements use `(before - after) / before`; throughput change uses `(after - before) / before`. Times are milliseconds; throughput is requests per second for each operation.

| Operation | Metric | Before | After | Change |
| --- | --- | ---: | ---: | ---: |
| Create | Average | 29.070 | 28.153 | 3.15% lower |
| Create | P95 | 48.266 | 40.222 | 16.67% lower |
| Create | Throughput | 1.914 | 1.916 | 0.13% higher |
| Update | Average | 14.678 | 14.494 | 1.25% lower |
| Update | P95 | 26.423 | 20.354 | 22.97% lower |
| Update | Throughput | 1.914 | 1.916 | 0.13% higher |

Both runs record zero semantic errors, zero HTTP failures and 58 completed cycles. The compact `metrics.json` values agree with the corresponding k6 `summary.json` operation counts, durations, checks and failure rates.

### Optimization and stage analysis

The optimization removed the separate administrative-area existence query from the **create** path. The **update** path retains its existence check. PostgreSQL still enforces the village foreign key; only the named `Villages_administrative_area_id_fkey` violation maps to the previous HTTP 400 `HTTP_ERROR` response and `Administrative area does not exist.` message. Other foreign-key errors, including audit-log failures, are not reclassified. Village creation and its audit-log write remain inside one transaction.

The internal stage measurements from each `stage-timings.json` are:

| Stage | Before average / P95 (ms) | After average / P95 (ms) |
| --- | ---: | ---: |
| `administrativeAreaExists` | 4.024 / 6.627 | Removed; not measured |
| `tx.village.create` | 3.890 / 7.731 | 4.065 / 8.133 |
| `createAuditLog` | 3.346 / 7.146 | 3.499 / 8.345 |
| `transaction` | 12.473 / 24.401 | 13.042 / 25.160 |
| `serviceCreate` | 16.518 / 30.750 | 13.060 / 25.182 |

`serviceCreate` decreased by 20.93% on average and 18.11% at P95, consistent with eliminating the separately measured lookup. The external Create HTTP average decreased by 3.15%, and its P95 decreased by 16.67%. The after run's transaction, village insert and audit insert measurements were slightly higher than before. This prevents attributing every change to the removed lookup: there is only one run per condition, and both worktrees were dirty. No nested stage durations have been summed. `transaction` and `serviceCreate` are the largest and nearly equal measured internal spans after the change; these measurements do not isolate which SQL operation or transaction overhead dominates them.

### Errors, cleanup, and limits

The after environment records `benchmarkExecuted=true`, k6 exit code 0, successful API exit (`apiExitCode=0`, `apiExitSignal=null`), graceful shutdown and acknowledgement, confirmed API and k6 exit/close flags, stage summary received and saved, and `cleanupComplete=true`. The before artifacts also record successful benchmark execution, zero exit codes and `cleanupComplete=true`; they do not contain the complete newer API/k6 exited/closed flag set. Neither run's artifacts independently prove deletion of the exact benchmark database by name. The server-log scan found no matches for the checked secret/error patterns, but that scan cannot establish absence of every possible sensitive value.

Interpret these as a local synthetic before/after observation only:

- Both runs recorded `workingTreeDirty=true`; code-state attribution is not fully reproducible from a clean commit snapshot.
- `cleanupComplete=true` is recorded, but artifacts do not independently prove deletion of the exact benchmark database.
- The workload used only 2 VUs for 30 seconds; it does not establish production-scale capacity.
- The log scan covered selected secret/error patterns, not every possible sensitive value.
- A single run per condition does not quantify run-to-run variability or prove that the measured latency changes were caused solely by this optimization.

The run-specific tables and reproduction notes are also maintained in [AUTHENTICATED-WRITES.md](../tests/performance/AUTHENTICATED-WRITES.md).
