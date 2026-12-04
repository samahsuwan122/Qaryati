# Isolated Village & Geography performance benchmarks

The read harness runs only against its own loopback API and a newly created random PostgreSQL database. It does not accept an external BASE_URL, use the pilot seed, authenticate a fake user, or send writes through the API. Each run creates one synthetic Admin in the disposable database, stores only a bcrypt hash, logs in through the real `/api/v1/auth/login` endpoint once, and uses that short-lived JWT for every protected preflight and k6 GET. The separate authenticated write harness below uses the same isolated setup and sends only its bounded synthetic village writes to that disposable API/database.

Previously recorded read metrics predate this authenticated harness. Re-establish a baseline with the same current code before comparing latency, because token verification and active-user lookups now run on every protected request.

## Prerequisites

- Node 24, existing lockfile dependencies and generated Prisma Client; the CI also uses Node 24. The current package.json does not declare a Node engines range; Prisma 7 and the OpenAPI tooling are compatible with this selected version.
- Docker with the PostgreSQL 17 image, or a dedicated local PostgreSQL test server whose role can CREATE DATABASE. Never point the runner at a shared/production database server. Loopback checking alone cannot establish server ownership.
- A locally installed [Grafana k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) for an actual benchmark. The runner probes k6 before creating a database and exits nonzero if it is unavailable. It never installs k6 or downloads test scripts.

Prepare the normal build from the repository root (PowerShell examples):

```powershell
npm.cmd ci
npx.cmd --no-install prisma generate --config prisma7.config.ts
npm.cmd run build
npm.cmd run perf:validate
```

Prisma generation uses the existing local config and needs DATABASE_URL to be configured; it does not migrate or seed that database. The performance runner itself never falls back to DATABASE_URL or TEST_ADMIN_DATABASE_URL.

Start the dedicated optional PostgreSQL service. These published credentials are disposable test credentials, not local or production secrets:

```powershell
docker compose -p qaryati-performance -f tests/performance/compose.yaml up --detach --wait
$env:PERF_ADMIN_DATABASE_URL='postgresql://qaryati_perf:qaryati_perf_only@127.0.0.1:55437/postgres'
```

The port is bound to 127.0.0.1, the container has a 1 CPU / 768 MB cap and PostgreSQL data is in a 512 MB tmpfs. No persistent data volume or shared .env is used. Stop it after the experiment:

```powershell
docker compose -p qaryati-performance -f tests/performance/compose.yaml down
Remove-Item Env:PERF_ADMIN_DATABASE_URL -ErrorAction SilentlyContinue
```

Do not run `down` against a teammate's project name. If port 55437 is occupied, stop and resolve the conflict; do not repoint a benchmark at the service occupying it.

## Running and saving results

Validate the harness with four fixture reads and estimated query plans, without load or k6:

```powershell
npm.cmd run perf:smoke
```

This is an environment/data smoke test, not an HTTP latency/throughput baseline. For a real benchmark after installing k6:

```powershell
$env:PERF_VUS='2'
$env:PERF_SECONDS='30'
$env:PERF_RAW='true'  # optional individual samples; omit for summaries only
npm.cmd run perf:read
```

Defaults are 2 virtual users for 30 seconds. The runner enforces 1..5 VUs and 1..60 seconds. Each iteration sends four sequential GETs, then sleeps one second: up to approximately 4 requests/second/user before response time, not a capacity/stress test. k6 has a 5-second request timeout, redirects disabled and a 5-second graceful stop. It is a closed workload: a slower server reduces achieved throughput. Do not interpret that as an open-arrival capacity limit.

The runner connects only to the explicit loopback `postgres` administration database, creates `qaryati_perf_<16 random hex>`, applies the existing migration unchanged, inserts only synthetic fixtures and one synthetic Admin, ANALYZEs the test tables, and starts the compiled application on an OS-assigned `127.0.0.1` port. It sets a random per-run JWT secret and disables dotenv file loading in the child API process. It obtains one bearer token through real login, then verifies the list/search/detail/geography fixture reads with that token before k6. Startup/preflight reads warm some caches and are outside custom benchmark metrics; these are warm-start experiments, not cold-start measurements.

Fixture version 1 contains 4 synthetic governorates, 1,000 synthetic villages, 2,000 additional names and 999 chain relationships. There are no real-world coordinates, distances, historical assertions or sources. The first 20 returned IDs are used for detail/geography requests; primary keys are read from INSERT RETURNING. The search term `Synthetic Village 00` matches 99 fixture villages. Do not mistake this small fixed dataset or its relationship fanout for production distribution.

`read.k6.js` tests:

| Metric label | Endpoint |
| --- | --- |
| list | GET /api/v1/villages?page=1&limit=10 |
| search | GET /api/v1/villages?search=Synthetic%20Village%2000&sort=name_en&order=asc&page=1&limit=10 |
| detail | GET /api/v1/villages/:id |
| geography | GET /api/v1/villages/:id/geography |

Results are saved under an automatically unique `tests/performance/results/<UTC timestamp>-<suffix>/` directory, which Git ignores:

- `summary.json`: complete k6 handleSummary data, including built-in metrics and threshold outcomes.
- `metrics.json`: each endpoint's average and p95 HTTP duration in milliseconds, observed request count/rate (requests/second), and semantic error fraction. Rates use the full k6 measurement duration, not just the endpoint's active request time.
- `timeseries.json`: individual k6 samples only when PERF_RAW=true.
- `environment.json`: versions, OS/CPU/memory, commit/dirty state, fixture counts, configured load, benchmark-executed flag and cleanup outcome. No connection URL or credentials are saved.
- `query-plans.json`: representative SQL, parameter values, planner estimates and actual test-schema index definitions. These are **not** EXPLAIN ANALYZE timings or a capture of Prisma's exact emitted SQL.
- `server.log`: output of the isolated compiled API, using test credentials/data only. Review before sharing.

An error means non-200, invalid JSON or a wrong response shape; both this semantic error rate and built-in HTTP failure metrics are available. Explicit tagged threshold submetrics retain per-endpoint results in summaries. Provisional guards require a sample on every endpoint, zero semantic errors and p95 below 1,000 ms. The latency guard is an initial local check, not a measured baseline, approved SLO or proof of production readiness. Threshold violations return a failing exit code and retain artifacts.

The child k6 environment is allowlisted: inherited database credentials, tokens, cloud/export options and proxies are not forwarded. The runner explicitly supplies only this invocation's in-memory JWT to k6; it is not written to metadata, summaries, or raw samples. Usage reporting is disabled. Reads cannot redirect to an external service. The runner stops its own API and drops only its own exact random database in finally. Do not rerun against old databases. A hard process kill or machine crash can leave an orphan test database/container; manual cleanup must first identify the exact owned name. There is no broad wildcard cleanup command.

Inspect output in PowerShell without publishing it:

```powershell
$run=Get-ChildItem tests/performance/results -Directory | Sort-Object Name | Select-Object -Last 1
Get-Content (Join-Path $run.FullName 'environment.json')
Get-Content (Join-Path $run.FullName 'metrics.json') # present only after an actual k6 summary
```

For before/after comparisons, keep the same machine/container limits, Node/PostgreSQL/k6 versions, fixture version, load and cache procedure. Run several repetitions, retain their metadata and raw outputs, and change only one proposed optimization. Report absolute results and variability, including failed runs. Do not compare a smoke test or changed dataset size with a load baseline.

## Execution record and analysis

See [the performance analysis](../../docs/villages-geography-performance.md). A k6 run was **not obtained** in the initial implementation environment because neither native k6 nor a local k6 image was available. The dedicated PostgreSQL smoke test and estimated query plans were obtained separately. Missing measurements are not zero or passing latency results.

Authenticated write-load testing is described below and in [AUTHENTICATED-WRITES.md](AUTHENTICATED-WRITES.md). Functional CI is documented [here](../../docs/villages-geography-ci.md); PR CI does not install or run a load generator on shared runners.

## Authenticated write benchmark

After the isolated PostgreSQL service is running, the compiled API is built, and k6 is installed, run:

```powershell
$env:PERF_VUS='2'
$env:PERF_SECONDS='30'
npm.cmd run perf:write
```

The write runner uses the same explicit loopback-only `PERF_ADMIN_DATABASE_URL`, disposable random database, unchanged migration, synthetic fixtures, bcrypt Admin, actual one-time login, loopback API, allowlisted child environments and exact-owned-database cleanup as the read runner. It selects `governorate_id` from the synthetic `Administrative_Areas` it just created. It never accepts a project village or area ID. A successful iteration POSTs one uniquely named synthetic village, validates `201` and `data.id`, then PATCHes that exact ID and validates `200` and the direct response `body.id`. A failed POST does not issue PATCH. No DELETE is sent; API shutdown is followed by removal of the entire owned disposable database.

The default is 2 VUs for 30 seconds, bounded to 1..5 VUs and 1..60 seconds with a five-second request timeout and one-second pause per iteration. Each complete cycle makes one POST and one PATCH, plus the runner's one bounded preflight pair before load. Create and update are reported separately with average and P95 milliseconds, request counts, requests/second, semantic error rate, and k6 HTTP failure rate. The cycle metrics report attempted/completed cycles and cycle error rate; a skipped PATCH after failed creation is not counted as a PATCH request. These are closed-workload results, not an open-arrival capacity test.

Village creation relies on PostgreSQL's `Villages_administrative_area_id_fkey` for area existence; the separate `administrativeAreaExists` lookup was removed. A violation of that specifically named constraint is translated to the prior HTTP 400 error. The stage timing report therefore omits `administrativeAreaExists`; it does not report a zero-duration value. API and k6 exit and stream-close confirmations are recorded separately in `environment.json`.

Write results are saved in their own unique `tests/performance/results/<UTC timestamp>-<suffix>/` directory. `metrics.json`, `summary.json`, and `environment.json` are emitted. `write-diagnostics.json` contains only an allowlisted failure operation (`create`, `update`, or null). Environment metadata may include the synthetic governorate ID and run profile, but never passwords, JWTs, connection URLs, or credentials. `server.log` is retained for diagnosis; review it before sharing. A hard process kill can leave an orphan database, so any manual cleanup must first verify the exact random database name and its ownership; never use wildcard cleanup.

### Recorded write before/after comparison

The completed local comparison is documented in [the performance analysis](../../docs/villages-geography-performance.md) and [the authenticated-write report](AUTHENTICATED-WRITES.md). It compares `results/2026-12-04T11-10-55-615Z-0c5a8d/` (before) with `results/2026-12-04T11-46-24-356Z-07d24c/` (after). Both artifacts record 2 VUs for 30 seconds, 58 Create and 58 Update requests, and zero semantic or HTTP failures. Create average/P95 changed from 29.070/48.266 ms to 28.153/40.222 ms; Update changed from 14.678/26.423 ms to 14.494/20.354 ms. Throughput changed from 1.914 to 1.916 requests/second per operation. Both runs record `workingTreeDirty=true`; this comparison is local evidence, not a clean-commit reproducibility claim or a production-capacity result. The artifacts record `cleanupComplete=true`, but do not independently identify and prove deletion of the exact benchmark database.

## Repeated runs and actual SQL diagnostics

The analysis document now also records three equivalent repeated runs and an actual-SQL investigation. Keep the existing load and fixture unchanged, run sequentially (not alongside profiling, builds or regression suites), and stop on a failed run:

```powershell
$env:PERF_VUS='2'
$env:PERF_SECONDS='30'
$env:PERF_RAW='true'
for ($benchmarkRound=1; $benchmarkRound -le 3; $benchmarkRound++) {
  npm.cmd run perf:read
  if ($LASTEXITCODE -ne 0) { throw "Benchmark round $benchmarkRound failed." }
}
# After all load runs finish, separately:
npm.cmd run perf:profile
```

Use the same explicit PERF_ADMIN_DATABASE_URL and dedicated Compose service described above. The profile command creates/drops its **own** random database, imports the real compiled application only after overriding DATABASE_URL, and preserves the existing API/security behavior. It observes actual pg Client.query and Pool.connect calls in this test process only; no SQL, query arguments/results, production logger or adapter implementation is changed. The offline foundation suite checks both Promise/callback pass-through behavior and restoration.

The diagnostic experiment is intentionally separate from k6: one first-use HTTP call, ten fixed search cases, three excluded warm-up calls per case, and ten measured serial HTTP calls per case (131 total). Cases cover English/lowercase, Arabic, administrative filtering, ID/name sorts, offset pages, empty matches and the fact that additional names are not searched by the current-name API. Request timers include client JSON parsing and instrumentation; they are not interchangeable with the k6 HTTP-duration metric. Fixed case order is a potential cache/JIT/time confound and is not a controlled language-performance comparison.

It records SQL and bound parameters actually emitted by Prisma, then replays each case's captured page/count SELECT with EXPLAIN (ANALYZE, BUFFERS, VERBOSE, SETTINGS, FORMAT JSON), five times per SELECT (100 plans). EXPLAIN is restricted to single SELECT statements inside a READ ONLY transaction, with a 5-second statement timeout and 1-second lock timeout. These are real PostgreSQL execution measurements, unlike the original representative estimated plans. EXPLAIN adds instrumentation overhead, excludes network delivery and does not decompose application CPU. There are no index changes or writes to village data after fixture setup.

Twenty SELECT 1 calls on a persistent connection and five fresh-client connection/SELECT 1 controls illustrate transport/connection overhead separately. Pool acquisition includes connection setup on first use; reused-client timings are distinct. No connection-pool saturation claim under k6 load follows from this serial diagnostic.

Full output is saved as `results/profile-<UTC timestamp>/search-profile.json`, including the owned database name, captured queries, timings, all plan JSONs and cleanup outcome. This file contains only synthetic fixture parameters and no connection credentials. A compact reviewed evidence snapshot for the recorded investigation is committed under `docs/performance/`; raw local artifacts remain ignored. Read the analysis for exact results, variability and limitations before proposing any optimization.

Metric semantics follow the official [k6 metrics reference](https://grafana.com/docs/k6/latest/using-k6/metrics/) and [custom-summary documentation](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/).
